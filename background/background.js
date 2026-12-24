import { captureLongScreenshotInPage } from "../content/content-screenshot.js";
import {
  loadSettings,
  sanitizeFilenamePart,
  resolvePresetConfig,
  PRESET_NAMES,
} from "../lib/settings.js";
import { t } from "../lib/i18n.js";

const UNSUPPORTED_URL_PREFIXES = [
  "chrome://",
  "edge://",
  "about:",
  "chrome-extension://",
  "extension://",
  "https://chrome.google.com/webstore",
  "https://microsoftedge.microsoft.com/addons",
];

function isCapturableUrl(url) {
  if (!url) return false;
  if (!/^https?:\/\//.test(url)) return false;
  return !UNSUPPORTED_URL_PREFIXES.some((p) => url.startsWith(p));
}

// ---- captureVisibleTab 节流（配额约每秒 2 次，这里保守取 550ms 间隔） ----
let lastCaptureAt = 0;
async function throttledCaptureVisibleTab(windowId) {
  const MIN_INTERVAL = 550;
  const elapsed = Date.now() - lastCaptureAt;
  if (elapsed < MIN_INTERVAL) {
    await new Promise((resolve) => setTimeout(resolve, MIN_INTERVAL - elapsed));
  }
  const dataUrl = await chrome.tabs.captureVisibleTab(windowId, { format: "png" });
  lastCaptureAt = Date.now();
  return dataUrl;
}

// ---- offscreen document 生命周期 ----
async function ensureOffscreenDocument() {
  const existing = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] });
  if (existing.length > 0) return;
  await chrome.offscreen.createDocument({
    url: "offscreen/offscreen.html",
    reasons: ["BLOBS", "USER_MEDIA"],
    justification: "GIF of Piggy 需要离屏文档完成长截图拼接（canvas/blob）与录屏编码（tabCapture 流处理）",
  });
}

async function sendToOffscreen(message) {
  return chrome.runtime.sendMessage({ target: "offscreen", ...message });
}

// 用户设置的文件名前缀（设置页「命名与体积」），为空/非法时回退 GIFOfPiggy
async function getNamingPrefix() {
  try {
    const s = await loadSettings();
    return sanitizeFilenamePart(s.namePrefix, "GIFOfPiggy") || "GIFOfPiggy";
  } catch (err) {
    return "GIFOfPiggy";
  }
}

// ---- 本地统计（设置页只读展示，可清空；失败不影响主流程） ----
const STATS_KEY = "stats";
function emptyStats() {
  return { screenshotsOk: 0, screenshotsFail: 0, recordsOk: 0, recordsFail: 0, gifBytes: 0, webmBytes: 0 };
}
async function getStats() {
  try {
    const { stats } = await chrome.storage.local.get(STATS_KEY);
    return { ...emptyStats(), ...(stats || {}) };
  } catch (err) {
    return emptyStats();
  }
}
async function bumpStats(patch) {
  try {
    const s = await getStats();
    for (const k of Object.keys(patch)) s[k] = (s[k] || 0) + patch[k];
    await chrome.storage.local.set({ [STATS_KEY]: s });
  } catch (err) {
    // 忽略：统计失败不影响截图/录制主流程
  }
}

function timestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(
    d.getHours()
  )}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}

// ---- 待编辑截图暂存（供 editor.html 打开后拉取）----
// 用内存变量 + session storage 双保险：内存变量供同一 service worker 生命周期内快速读取，
// session storage 防止 service worker 在编辑器打开前被回收导致数据丢失。
let pendingScreenshot = null;
async function setPendingScreenshot(payload) {
  pendingScreenshot = payload;
  try {
    await chrome.storage.session.set({ pendingScreenshot: payload });
  } catch (err) {
    // 单张长截图的 dataURL 理论上可能超出 session storage 单项限制，
    // 失败时仍可依赖内存变量（同一 worker 生命周期内有效），不影响主流程。
  }
}
async function getPendingScreenshot() {
  if (pendingScreenshot) return pendingScreenshot;
  const { pendingScreenshot: stored } = await chrome.storage.session.get("pendingScreenshot");
  return stored || null;
}

// ---- 待编辑录制结果暂存（供 gif-editor.html 打开后拉取）----
// 同样采用内存变量 + session storage 双保险；录制结果（GIF+WebM dataURL）体积较大，
// 超出 session storage 配额时写入会抛错，此时仍依赖内存变量（service worker 存活期内有效）。
let pendingRecording = null;
async function setPendingRecording(payload) {
  pendingRecording = payload;
  try {
    await chrome.storage.session.set({ pendingRecording: payload });
  } catch (err) {
    // 忽略：内存变量兜底
  }
}
async function getPendingRecording() {
  if (pendingRecording) return pendingRecording;
  const { pendingRecording: stored } = await chrome.storage.session.get("pendingRecording");
  return stored || null;
}

// ---- 长截图主流程（FR-01/FR-02：纯滚动拼接，零 debugger） ----
async function runLongScreenshot(tab) {
  if (!isCapturableUrl(tab.url)) {
    throw new Error(t("bg.errPageNotAllowedScreenshot"));
  }

  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: captureLongScreenshotInPage,
  });

  if (!result || !result.frames || result.frames.length === 0) {
    throw new Error(t("bg.errNoFramesCaptured"));
  }

  await ensureOffscreenDocument();
  const stitchResp = await sendToOffscreen({
    type: "STITCH_SCREENSHOT",
    frames: result.frames,
    meta: result.meta,
  });
  if (!stitchResp || !stitchResp.ok) {
    throw new Error((stitchResp && stitchResp.error) || t("bg.errStitchFailed"));
  }

  const titlePart = sanitizeFilenamePart(result.meta.title, "page");
  const ts = timestamp();
  const prefix = await getNamingPrefix();

  // 单图：打开编辑器，由用户标注后再下载（本轮新增能力）
  if (stitchResp.images.length === 1) {
    const img = stitchResp.images[0];
    const filename = `${prefix}_${t("bg.filenameScreenshot")}_${titlePart}_${ts}.png`;
    await setPendingScreenshot({ dataUrl: img.dataUrl, filename });
    await chrome.tabs.create({ url: chrome.runtime.getURL("editor/editor.html") });
    return { ok: true, count: 1, opened: "editor" };
  }

  // 超长页分段：编辑多张关联图片超出本轮范围，维持直接下载
  for (const img of stitchResp.images) {
    const suffix = `_${img.index}-${img.total}`;
    const filename = `${prefix}_${t("bg.filenameScreenshot")}_${titlePart}_${ts}${suffix}.png`;
    await chrome.downloads.download({ url: img.dataUrl, filename, saveAs: false });
  }
  return { ok: true, count: stitchResp.images.length, opened: "download" };
}

// 带统计的长截图入口（成功/失败都计数）
async function trackedLongScreenshot(tab) {
  try {
    const r = await runLongScreenshot(tab);
    if (r && r.ok) await bumpStats({ screenshotsOk: 1 });
    return r;
  } catch (err) {
    await bumpStats({ screenshotsFail: 1 });
    throw err;
  }
}

// ---- 录制状态：存 session storage，抵御 service worker 重启丢状态 ----
async function getRecordingState() {
  const { recordingState } = await chrome.storage.session.get("recordingState");
  return recordingState || null;
}
async function setRecordingState(state) {
  await chrome.storage.session.set({ recordingState: state });
}

const MAX_RECORD_MS = 30000;
let autoStopTimer = null;

async function startRecording(tab, preset) {
  if (!isCapturableUrl(tab.url)) {
    throw new Error(t("bg.errPageNotAllowedRecord"));
  }
  const existing = await getRecordingState();
  if (existing) {
    throw new Error(t("bg.errAlreadyRecording"));
  }

  // 档位：small / standard / high 用内置参数，custom 用设置页里的自定义参数
  const presetName = PRESET_NAMES.includes(preset) ? preset : "standard";
  const settings = await loadSettings();
  const presetCfg = resolvePresetConfig(settings, presetName);

  const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
  await ensureOffscreenDocument();

  const resp = await sendToOffscreen({
    type: "START_RECORDING",
    payload: { streamId, preset: presetName, presetCfg },
  });
  if (!resp || !resp.ok) {
    throw new Error((resp && resp.error) || t("bg.errStartRecordingFailed"));
  }

  await setRecordingState({
    tabId: tab.id,
    preset: presetName,
    startedAt: Date.now(),
    pageTitle: tab.title || "page",
  });

  if (autoStopTimer) clearTimeout(autoStopTimer);
  autoStopTimer = setTimeout(() => {
    trackedStopRecording().catch(() => {});
  }, MAX_RECORD_MS);

  chrome.action.setBadgeBackgroundColor({ color: "#ef4444" });
  chrome.action.setBadgeText({ text: "REC" });

  return { ok: true };
}

async function stopRecordingAndEdit() {
  if (autoStopTimer) {
    clearTimeout(autoStopTimer);
    autoStopTimer = null;
  }
  const state = await getRecordingState();
  if (!state) throw new Error(t("bg.errNoActiveRecording"));

  const resp = await sendToOffscreen({ type: "STOP_RECORDING" });
  await setRecordingState(null);
  chrome.action.setBadgeText({ text: "" });
  if (!resp || !resp.ok) {
    throw new Error((resp && resp.error) || t("bg.errStopRecordingFailed"));
  }

  const titlePart = sanitizeFilenamePart(state.pageTitle, "page");
  const ts = timestamp();
  const prefix = await getNamingPrefix();
  const filenameBase = `${prefix}_${t("bg.filenameRecording")}_${titlePart}_${ts}`;

  // 录制结束 → 暂存结果并打开 GIF 编辑器（剪帧 / 标注 / 调尺寸帧率 / 选格式后导出）
  await setPendingRecording({
    gifDataUrl: resp.gifDataUrl,
    webmDataUrl: resp.webmDataUrl,
    gifSize: resp.gifSize,
    webmSize: resp.webmSize,
    durationMs: resp.durationMs,
    frameCount: resp.frameCount,
    filenameBase,
  });
  await chrome.tabs.create({ url: chrome.runtime.getURL("editor/gif-editor.html") });

  return {
    ok: true,
    opened: "gif-editor",
    gifSize: resp.gifSize,
    webmSize: resp.webmSize,
    durationMs: resp.durationMs,
    frameCount: resp.frameCount,
  };
}

// 带统计的停止录制入口（成功计一次并累加体积，失败计失败）
async function trackedStopRecording() {
  try {
    const r = await stopRecordingAndEdit();
    if (r && r.ok) {
      await bumpStats({ recordsOk: 1, gifBytes: r.gifSize || 0, webmBytes: r.webmSize || 0 });
    }
    return r;
  } catch (err) {
    await bumpStats({ recordsFail: 1 });
    throw err;
  }
}

// ---- 消息路由 ----
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.target === "offscreen") return false; // 发给 offscreen 的消息不在这里处理

  if (msg.type === "CAPTURE_FRAME") {
    (async () => {
      try {
        const tab = sender.tab;
        const dataUrl = await throttledCaptureVisibleTab(tab.windowId);
        sendResponse({ dataUrl });
      } catch (err) {
        sendResponse({ dataUrl: null, error: String(err) });
      }
    })();
    return true;
  }

  if (msg.type === "LONG_SCREENSHOT_START") {
    (async () => {
      try {
        await loadSettings(); // 同步界面语言偏好（错误文案与文件名用）
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const result = await trackedLongScreenshot(tab);
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: String((err && err.message) || err) });
      }
    })();
    return true;
  }

  if (msg.type === "START_RECORDING_REQUEST") {
    (async () => {
      try {
        await loadSettings(); // 同步界面语言偏好（错误文案与文件名用）
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        const result = await startRecording(tab, msg.preset || "standard");
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: String((err && err.message) || err) });
      }
    })();
    return true;
  }

  if (msg.type === "STOP_RECORDING_REQUEST") {
    (async () => {
      try {
        await loadSettings(); // 同步界面语言偏好（错误文案与文件名用）
        const result = await trackedStopRecording();
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: String((err && err.message) || err) });
      }
    })();
    return true;
  }

  if (msg.type === "GET_PENDING_SCREENSHOT") {
    (async () => {
      const data = await getPendingScreenshot();
      sendResponse(data || { dataUrl: null });
    })();
    return true;
  }

  if (msg.type === "GET_PENDING_RECORDING") {
    (async () => {
      const data = await getPendingRecording();
      sendResponse(data || { gifDataUrl: null });
    })();
    return true;
  }

  if (msg.type === "GET_STATUS") {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const recording = await getRecordingState();
      sendResponse({
        capturable: isCapturableUrl(tab && tab.url),
        recording,
        maxRecordMs: MAX_RECORD_MS,
      });
    })();
    return true;
  }

  return false;
});

chrome.commands.onCommand.addListener(async (command) => {
  await loadSettings(); // 同步界面语言偏好（错误文案与文件名用）
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  if (command === "capture-long-screenshot") {
    trackedLongScreenshot(tab).catch(() => {});
  } else if (command === "toggle-recording") {
    const state = await getRecordingState();
    if (state) {
      trackedStopRecording().catch(() => {});
    } else {
      // 快捷键启动录制时使用设置页里的「默认档位」（含自定义档位）
      const s = await loadSettings();
      const preset = PRESET_NAMES.includes(s.defaultPreset) ? s.defaultPreset : "standard";
      startRecording(tab, preset).catch(() => {});
    }
  }
});
