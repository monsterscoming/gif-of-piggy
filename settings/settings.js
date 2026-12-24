import {
  loadSettings,
  saveSettings,
  DEFAULT_SETTINGS,
  PRESET_NAMES,
  sanitizeFilenamePart,
  sanitizeCustomPreset,
  describeCustomPreset,
} from "../lib/settings.js";
import { initI18n, t, watchLanguage } from "../lib/i18n.js";

await initI18n();

const $ = (id) => document.getElementById(id);
const saveState = $("saveState");
const languageSelect = $("languageSelect");
const defaultPreset = $("defaultPreset");
const defaultPresetCustom = $("defaultPresetCustom");
const customLongEdge = $("customLongEdge");
const customFps = $("customFps");
const customColors = $("customColors");
const namePrefix = $("namePrefix");
const sizeWarnMB = $("sizeWarnMB");
const kbdScreenshot = $("kbdScreenshot");
const kbdRecord = $("kbdRecord");
const openShortcutsBtn = $("openShortcutsBtn");
const shortcutStatus = $("shortcutStatus");
const statsGrid = $("statsGrid");
const clearStatsBtn = $("clearStatsBtn");
const statsStatus = $("statsStatus");

let saveStateTimer = null;
function flashSave(text, isError) {
  saveState.textContent = text || t("settings.saved");
  saveState.classList.toggle("error", !!isError);
  saveState.classList.add("show");
  clearTimeout(saveStateTimer);
  saveStateTimer = setTimeout(() => saveState.classList.remove("show"), 1400);
}

function formatBytes(n) {
  if (!n) return "—";
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

// ---------- 设置项：读 ----------
function fillCustomPreset(cfg) {
  const c = sanitizeCustomPreset(cfg);
  customLongEdge.value = c.longEdge;
  customFps.value = c.fps;
  customColors.value = String(c.colors);
  defaultPresetCustom.textContent = t("settings.defaultPresetCustom", { desc: describeCustomPreset(c) });
}

async function loadForm() {
  const s = await loadSettings();
  if (languageSelect) languageSelect.value = s.language || "auto";
  defaultPreset.value = PRESET_NAMES.includes(s.defaultPreset)
    ? s.defaultPreset
    : DEFAULT_SETTINGS.defaultPreset;
  fillCustomPreset(s.customPreset);
  namePrefix.value = s.namePrefix || DEFAULT_SETTINGS.namePrefix;
  const mb = Number(s.sizeWarnMB);
  sizeWarnMB.value = isFinite(mb) && mb >= 1 ? Math.round(mb) : DEFAULT_SETTINGS.sizeWarnMB;
}

// ---------- 设置项：写（change 时保存，避免输入中途被改写） ----------
async function persist(patch, okText) {
  try {
    await saveSettings(patch);
    flashSave(okText || t("settings.saved"));
  } catch (err) {
    flashSave(t("settings.saveFailed", { err }), true);
  }
}

if (languageSelect) {
  languageSelect.addEventListener("change", () => {
    persist({ language: languageSelect.value });
  });
}

defaultPreset.addEventListener("change", () => {
  persist({ defaultPreset: defaultPreset.value });
});

// 自定义档位参数：任一项 change 时校验夹取 + 回写 + 保存
async function persistCustomPreset() {
  const cfg = sanitizeCustomPreset({
    longEdge: customLongEdge.value,
    fps: customFps.value,
    colors: customColors.value,
  });
  customLongEdge.value = cfg.longEdge;
  customFps.value = cfg.fps;
  customColors.value = String(cfg.colors);
  defaultPresetCustom.textContent = t("settings.defaultPresetCustom", { desc: describeCustomPreset(cfg) });
  await persist({ customPreset: cfg });
}

customLongEdge.addEventListener("change", persistCustomPreset);
customFps.addEventListener("change", persistCustomPreset);
customColors.addEventListener("change", persistCustomPreset);

namePrefix.addEventListener("change", () => {
  const clean = sanitizeFilenamePart(namePrefix.value, DEFAULT_SETTINGS.namePrefix);
  namePrefix.value = clean;
  persist({ namePrefix: clean });
});

sizeWarnMB.addEventListener("change", () => {
  const raw = Number(sizeWarnMB.value);
  const v = Math.min(100, Math.max(1, Math.round(isFinite(raw) && raw > 0 ? raw : DEFAULT_SETTINGS.sizeWarnMB)));
  sizeWarnMB.value = v;
  persist({ sizeWarnMB: v });
});

// ---------- 快捷键（只读展示 + 跳转扩展快捷键页） ----------
async function renderShortcuts() {
  try {
    const cmds = await chrome.commands.getAll();
    const map = Object.fromEntries(cmds.map((c) => [c.name, c.shortcut]));
    const setKbd = (el, shortcut) => {
      el.textContent = shortcut || t("common.unbound");
      el.classList.toggle("unbound", !shortcut);
    };
    setKbd(kbdScreenshot, map["capture-long-screenshot"]);
    setKbd(kbdRecord, map["toggle-recording"]);
  } catch (err) {
    shortcutStatus.textContent = t("settings.readShortcutsFailed");
  }
}

openShortcutsBtn.addEventListener("click", async () => {
  const url = "edge://extensions/shortcuts";
  try {
    await chrome.tabs.create({ url });
  } catch (err) {
    // 部分环境不允许扩展直接打开浏览器内置页，给出可手动粘贴的地址
    shortcutStatus.textContent = t("settings.manualOpen", { url });
  }
});

// ---------- 本地统计（只读 + 清空） ----------
async function renderStats() {
  let s = {};
  try {
    const res = await chrome.storage.local.get("stats");
    s = res.stats || {};
  } catch (err) {
    s = {};
  }
  const ok = s.recordsOk || 0;
  const items = [
    { k: t("stats.screenshot"), v: t("stats.ok", { n: s.screenshotsOk || 0 }), s: t("stats.fail", { n: s.screenshotsFail || 0 }) },
    { k: t("stats.recording"), v: t("stats.ok", { n: ok }), s: t("stats.fail", { n: s.recordsFail || 0 }) },
    { k: t("stats.avgGif"), v: ok ? formatBytes((s.gifBytes || 0) / ok) : "—" },
    { k: t("stats.avgWebm"), v: ok ? formatBytes((s.webmBytes || 0) / ok) : "—" },
  ];
  statsGrid.innerHTML = "";
  items.forEach((it) => {
    const div = document.createElement("div");
    div.className = "stat";
    const k = document.createElement("div");
    k.className = "k";
    k.textContent = it.k;
    const v = document.createElement("div");
    v.className = "v";
    v.textContent = it.v;
    if (it.s) {
      const small = document.createElement("small");
      small.textContent = " · " + it.s;
      v.appendChild(small);
    }
    div.append(k, v);
    statsGrid.appendChild(div);
  });
}

clearStatsBtn.addEventListener("click", async () => {
  if (!confirm(t("settings.confirmClearStats"))) return;
  try {
    await chrome.storage.local.remove("stats");
    statsStatus.textContent = t("settings.statsCleared");
    renderStats();
  } catch (err) {
    statsStatus.textContent = t("settings.clearFailed", { err });
  }
});

// ---------- 打赏收款码：图片缺失时隐藏对应项，两张都缺失则隐藏整个区块 ----------
function setupDonateCodes() {
  const codes = $("donateCodes");
  const card = $("donateCard");
  if (!codes) return;
  const items = [...codes.querySelectorAll(".donate-item")];
  const hideItem = (img) => {
    const fig = img.closest(".donate-item");
    if (fig) fig.style.display = "none";
    if (card && items.every((it) => it.style.display === "none")) card.style.display = "none";
  };
  items.forEach((fig) => {
    const img = fig.querySelector("img");
    if (!img) return;
    if (img.complete && img.naturalWidth === 0) hideItem(img);
    else img.addEventListener("error", () => hideItem(img), { once: true });
  });
}

// 设置页自己切换语言时：静态文案由 watchLanguage 重新翻译，这里刷新动态文案
watchLanguage(() => {
  loadForm();
  renderShortcuts();
  renderStats();
});

setupDonateCodes();
loadForm();
renderShortcuts();
renderStats();
