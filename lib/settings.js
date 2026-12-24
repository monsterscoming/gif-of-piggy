// GIF of Piggy 本地设置工具（所有设置只存 chrome.storage.local，不同步云端、不上传）
import { t, applyPreference, normalizeLanguagePref } from "./i18n.js";

export const COLOR_OPTIONS = [64, 128, 256];

// 内置三档（与 offscreen 录制逻辑对应：longEdge=0 表示保持原始尺寸）
export const BUILTIN_PRESETS = {
  small: { longEdge: 720, fps: 8, colors: 64 },
  standard: { longEdge: 1280, fps: 10, colors: 128 },
  high: { longEdge: 0, fps: 15, colors: 256 },
};

export const PRESET_NAMES = ["small", "standard", "high", "custom"];

// 「自定义」档位的默认参数
export const DEFAULT_CUSTOM_PRESET = { longEdge: 1600, fps: 12, colors: 128 };

export const DEFAULT_SETTINGS = {
  defaultPreset: "standard", // 默认录制档位：small | standard | high | custom
  customPreset: { ...DEFAULT_CUSTOM_PRESET }, // 自定义档位：长边限制(px，0=不限) / 帧率 / 颜色数
  namePrefix: "GIFOfPiggy", // 产物文件名前缀
  sizeWarnMB: 8, // GIF 编辑器体积预警阈值（MB）
  language: "auto", // 界面语言：auto（跟随浏览器）| zh | en
};

// 校验并夹取自定义档位参数
export function sanitizeCustomPreset(cfg) {
  const c = cfg && typeof cfg === "object" ? cfg : {};
  const le = Number(c.longEdge);
  const fps = Number(c.fps);
  const colors = Number(c.colors);
  return {
    longEdge: isFinite(le) && le >= 0 ? (le === 0 ? 0 : Math.min(4096, Math.max(240, Math.round(le)))) : DEFAULT_CUSTOM_PRESET.longEdge,
    fps: isFinite(fps) && fps >= 2 ? Math.min(30, Math.round(fps)) : DEFAULT_CUSTOM_PRESET.fps,
    colors: COLOR_OPTIONS.includes(colors) ? colors : DEFAULT_CUSTOM_PRESET.colors,
  };
}

// 根据档位名拿到最终录制参数（small/standard/high 用内置，custom 用用户设置）
export function resolvePresetConfig(settings, preset) {
  if (preset === "custom") {
    return sanitizeCustomPreset(settings && settings.customPreset);
  }
  return BUILTIN_PRESETS[preset] || { ...BUILTIN_PRESETS.standard };
}

// 自定义档位的一句话描述，如 "1600/12fps/128色"（en: "1600/12fps/128 colors"）
export function describeCustomPreset(cfg) {
  const c = sanitizeCustomPreset(cfg);
  const edge = c.longEdge > 0 ? String(c.longEdge) : t("preset.originalEdge");
  return `${edge}/${c.fps}fps/${c.colors}${t("preset.colorUnit")}`;
}

export async function loadSettings() {
  try {
    const { settings } = await chrome.storage.local.get("settings");
    const s = { ...DEFAULT_SETTINGS, ...(settings || {}) };
    s.defaultPreset = PRESET_NAMES.includes(s.defaultPreset) ? s.defaultPreset : DEFAULT_SETTINGS.defaultPreset;
    s.customPreset = sanitizeCustomPreset(s.customPreset);
    s.language = normalizeLanguagePref(s.language);
    applyPreference(s.language);
    return s;
  } catch (err) {
    return { ...DEFAULT_SETTINGS, customPreset: { ...DEFAULT_CUSTOM_PRESET } };
  }
}

export async function saveSettings(patch) {
  const cur = await loadSettings();
  const next = { ...cur, ...patch };
  applyPreference(next.language);
  await chrome.storage.local.set({ settings: next });
  return next;
}

// 文件名安全化：替换非法字符、合并空白、限制长度；清空后回退 fallback
export function sanitizeFilenamePart(s, fallback = "") {
  const cleaned = String(s == null ? "" : s)
    .replace(/[\\/:*?"<>|\r\n\t]+/g, "_")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned || fallback;
}
