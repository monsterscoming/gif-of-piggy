import {
  loadSettings,
  saveSettings,
  PRESET_NAMES,
  describeCustomPreset,
} from "../lib/settings.js";
import { initI18n, t } from "../lib/i18n.js";

await initI18n();

const idleView = document.getElementById("idleView");
const recordingView = document.getElementById("recordingView");
const unsupportedTip = document.getElementById("unsupportedTip");
const screenshotBtn = document.getElementById("screenshotBtn");
const recordBtn = document.getElementById("recordBtn");
const stopBtn = document.getElementById("stopBtn");
const presetSelect = document.getElementById("presetSelect");
const statusMsg = document.getElementById("statusMsg");
const recordTimer = document.getElementById("recordTimer");
const settingsBtn = document.getElementById("settingsBtn");
const kbdScreenshot = document.getElementById("kbdScreenshot");
const kbdRecord = document.getElementById("kbdRecord");

let timerInterval = null;
let maxRecordMs = 30000;

function setStatus(text, isError) {
  statusMsg.textContent = text || "";
  statusMsg.classList.toggle("error", !!isError);
}

function formatMs(ms) {
  const totalSec = Math.floor(ms / 1000);
  const m = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function showRecordingView(startedAt) {
  idleView.classList.add("hidden");
  recordingView.classList.remove("hidden");
  updateTimer(startedAt);
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = setInterval(() => updateTimer(startedAt), 1000);
}

function showIdleView() {
  recordingView.classList.add("hidden");
  idleView.classList.remove("hidden");
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function updateTimer(startedAt) {
  const elapsed = Date.now() - startedAt;
  recordTimer.textContent = `${formatMs(elapsed)} / ${formatMs(maxRecordMs)}`;
  if (elapsed >= maxRecordMs) {
    recordTimer.textContent = `${formatMs(maxRecordMs)} / ${formatMs(maxRecordMs)}${t("popup.timerStopping")}`;
  }
}

// 把实际生效的快捷键显示在按钮右侧（用户可能在扩展快捷键页改过）
async function refreshShortcuts() {
  try {
    const cmds = await chrome.commands.getAll();
    const map = Object.fromEntries(cmds.map((c) => [c.name, c.shortcut]));
    kbdScreenshot.textContent = map["capture-long-screenshot"] || t("common.unbound");
    kbdRecord.textContent = map["toggle-recording"] || t("common.unbound");
  } catch (err) {
    // 拿不到就不显示
  }
}

async function refreshSettings() {
  try {
    const s = await loadSettings();
    // 「自定义」档位选项文字随设置页里的参数变化，如 自定义 1600/12fps/128色
    const customOpt = document.getElementById("customPresetOption");
    if (customOpt) customOpt.textContent = t("preset.customWith", { desc: describeCustomPreset(s.customPreset) });
    if (PRESET_NAMES.includes(s.defaultPreset)) {
      presetSelect.value = s.defaultPreset;
    }
  } catch (err) {
    // 用默认值
  }
}

presetSelect.addEventListener("change", () => {
  // 在 popup 改档位即保存为默认档位，下次打开/快捷键录制都沿用
  saveSettings({ defaultPreset: presetSelect.value }).catch(() => {});
});

settingsBtn.addEventListener("click", () => {
  try {
    chrome.runtime.openOptionsPage();
    window.close();
  } catch (err) {
    setStatus(t("popup.openSettingsFailed", { err }), true);
  }
});

async function refreshStatus() {
  const status = await chrome.runtime.sendMessage({ type: "GET_STATUS" });
  if (!status) return;
  maxRecordMs = status.maxRecordMs || 30000;

  if (!status.capturable) {
    unsupportedTip.classList.remove("hidden");
    screenshotBtn.disabled = true;
    recordBtn.disabled = true;
  } else {
    unsupportedTip.classList.add("hidden");
    screenshotBtn.disabled = false;
    recordBtn.disabled = false;
  }

  if (status.recording) {
    showRecordingView(status.recording.startedAt);
  } else {
    showIdleView();
  }
}

screenshotBtn.addEventListener("click", async () => {
  screenshotBtn.disabled = true;
  recordBtn.disabled = true;
  setStatus(t("popup.capturing"));
  try {
    const result = await chrome.runtime.sendMessage({ type: "LONG_SCREENSHOT_START" });
    if (result && result.ok) {
      setStatus(result.opened === "editor" ? t("popup.editorOpened") : t("popup.splitExported", { count: result.count }));
    } else {
      setStatus(t("popup.failed", { err: (result && result.error) || t("common.unknownError") }), true);
    }
  } catch (err) {
    setStatus(t("popup.failed", { err }), true);
  } finally {
    screenshotBtn.disabled = false;
    recordBtn.disabled = false;
  }
});

recordBtn.addEventListener("click", async () => {
  recordBtn.disabled = true;
  screenshotBtn.disabled = true;
  setStatus(t("popup.starting"));
  try {
    const result = await chrome.runtime.sendMessage({
      type: "START_RECORDING_REQUEST",
      preset: presetSelect.value,
    });
    if (result && result.ok) {
      setStatus("");
      showRecordingView(Date.now());
    } else {
      setStatus(t("popup.startFailed", { err: (result && result.error) || t("common.unknownError") }), true);
      recordBtn.disabled = false;
      screenshotBtn.disabled = false;
    }
  } catch (err) {
    setStatus(t("popup.startFailed", { err }), true);
    recordBtn.disabled = false;
    screenshotBtn.disabled = false;
  }
});

stopBtn.addEventListener("click", async () => {
  stopBtn.disabled = true;
  stopBtn.textContent = t("popup.encoding");
  try {
    const result = await chrome.runtime.sendMessage({ type: "STOP_RECORDING_REQUEST" });
    showIdleView();
    screenshotBtn.disabled = false;
    recordBtn.disabled = false;
    if (result && result.ok) {
      setStatus(result.opened === "gif-editor" ? t("popup.gifEditorOpened") : t("popup.exported"));
    } else {
      setStatus(t("popup.stopFailed", { err: (result && result.error) || t("common.unknownError") }), true);
    }
  } catch (err) {
    setStatus(t("popup.stopFailed", { err }), true);
  } finally {
    stopBtn.disabled = false;
    stopBtn.textContent = t("popup.stopAndEdit");
  }
});

refreshShortcuts();
refreshSettings();
refreshStatus();
