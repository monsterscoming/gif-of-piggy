// GIF of Piggy 轻量双语模块（zh / en）。
// 语言偏好保存在 settings.language：auto（跟随浏览器 UI 语言）| zh | en。
// 用法：
//   await initI18n();          // 读取偏好、设置当前语言、翻译整页静态文案
//   t("key", { name: value })  // 动态文案
//   watchLanguage(cb)          // 设置页切换语言时，其它已打开的页面实时重译并回调
//   applyPreference(pref)      // 背景脚本 / loadSettings 同步当前语言用

export const LANGUAGE_PREFS = ["auto", "zh", "en"];
export const SUPPORTED_LANGS = ["zh", "en"];

const MESSAGES = {
  zh: {
    // ---- 通用 / 档位 ----
    "preset.small": "小体积 720/8fps",
    "preset.standard": "标准 1280/10fps",
    "preset.high": "高质量 原尺寸/15fps",
    "preset.custom": "自定义",
    "preset.customWith": "自定义 {desc}",
    "preset.originalEdge": "原尺寸",
    "preset.colorUnit": "色",
    "common.unbound": "未绑定",
    "common.unknownError": "未知错误",
    "colors.64": "64 色",
    "colors.128": "128 色",
    "colors.256": "256 色",

    // ---- popup ----
    "popup.settings": "设置",
    "popup.unsupported": "当前页面不可用（浏览器内置页等）",
    "popup.longScreenshot": "长截图",
    "popup.recordGif": "录制 GIF",
    "popup.preset": "档位",
    "popup.recording": "录制中",
    "popup.timerStopping": "（即将停止）",
    "popup.recordTip": "停止后进入编辑 · 最长 30 秒",
    "popup.stopAndEdit": "停止并编辑",
    "popup.openSettingsFailed": "打开设置失败：{err}",
    "popup.capturing": "截图中…",
    "popup.editorOpened": "已打开编辑器",
    "popup.splitExported": "已分 {count} 段导出",
    "popup.failed": "失败：{err}",
    "popup.starting": "启动中…",
    "popup.startFailed": "启动失败：{err}",
    "popup.encoding": "编码中…",
    "popup.gifEditorOpened": "已打开 GIF 编辑器",
    "popup.exported": "已导出",
    "popup.stopFailed": "停止失败：{err}",

    // ---- 设置页 ----
    "settings.title": "GIF of Piggy 设置",
    "settings.sub": "只保存在本机，不上传",
    "settings.general": "常规",
    "settings.language": "界面语言",
    "settings.langAuto": "跟随浏览器",
    "settings.langHint": "切换后立即生效",
    "settings.recording": "录制",
    "settings.defaultPreset": "默认档位",
    "settings.defaultPresetHint": "popup 选择与快捷键录制都沿用",
    "settings.defaultPresetCustom": "自定义（{desc}）",
    "settings.customLongEdge": "自定义长边",
    "settings.customLongEdgeHint": "最长边上限，0 = 原始尺寸",
    "settings.customFps": "自定义帧率",
    "settings.customFpsHint": "2–30",
    "settings.customColors": "自定义颜色数",
    "settings.customColorsHint": "选「自定义」档位时生效",
    "settings.naming": "命名与体积",
    "settings.namePrefix": "文件名前缀",
    "settings.namePrefixHint": "如 GIFOfPiggy_录制_标题_时间.gif",
    "settings.sizeWarn": "体积预警",
    "settings.sizeWarnHint": "GIF 编辑器预计超过该值时标红提醒",
    "settings.shortcuts": "快捷键",
    "settings.shortcutScreenshot": "长截图",
    "settings.shortcutRecord": "录制开始 / 停止",
    "settings.openShortcuts": "打开快捷键设置页",
    "settings.stats": "本地统计",
    "settings.clearStats": "清空统计",
    "settings.saved": "已保存",
    "settings.saveFailed": "保存失败：{err}",
    "settings.readShortcutsFailed": "读取快捷键失败",
    "settings.manualOpen": "请手动打开：{url}",
    "settings.confirmClearStats": "清空本地统计？",
    "settings.statsCleared": "已清空",
    "settings.clearFailed": "清空失败：{err}",
    "stats.screenshot": "长截图",
    "stats.recording": "录制",
    "stats.avgGif": "平均 GIF",
    "stats.avgWebm": "平均 WebM",
    "stats.ok": "{n} 成功",
    "stats.fail": "{n} 失败",
    "settings.donate": "打赏作者",
    "settings.donateDesc": "本扩展完全免费，没有任何付费功能。如果觉得有用，欢迎随缘打赏。",
    "settings.donateWechat": "微信",
    "settings.donateAlipay": "支付宝",
    "settings.donateWechatAlt": "微信收款码",
    "settings.donateAlipayAlt": "支付宝收款码",
    "settings.donateNote": "打赏完全自愿，不影响任何功能。",

    // ---- 标注工具（两个编辑器共用） ----
    "tool.select": "选择",
    "tool.selectTitle": "选择：点击已有标注可选中，拖动移动，拖角点/端点缩放，Delete 删除",
    "tool.pen": "画笔",
    "tool.penTitle": "画笔",
    "tool.rect": "矩形",
    "tool.rectTitle": "矩形框",
    "tool.arrow": "箭头",
    "tool.arrowTitle": "箭头",
    "tool.text": "文字",
    "tool.textTitle": "文字：点击画布输入，Enter 确认",
    "tool.mosaic": "马赛克",
    "tool.mosaicTitle": "马赛克：拖拽选区遮挡敏感信息",
    "tool.crop": "裁剪",
    "tool.cropTitle": "裁剪：拖动边框选定要保留的画面范围",

    // ---- 裁剪框（两个编辑器共用） ----
    "crop.hint": "拖动边角调整裁剪范围，或按住框内拖动整体移动",
    "crop.free": "自由",
    "crop.cancel": "取消",
    "crop.confirm": "确认裁剪",

    // ---- 截图编辑器 ----
    "editor.pageTitle": "GIF of Piggy · 截图标注",
    "editor.brand": "截图标注",
    "editor.toolsAria": "工具",
    "editor.zoomAria": "缩放",
    "editor.color": "颜色",
    "editor.colorTitle": "颜色",
    "editor.width": "线宽",
    "editor.widthTitle": "线宽",
    "editor.undo": "撤销",
    "editor.undoTitle": "撤销 (Ctrl+Z)",
    "editor.redo": "重做",
    "editor.redoTitle": "重做 (Ctrl+Y)",
    "editor.clear": "清空",
    "editor.clearTitle": "清空标注，恢复原图",
    "editor.zoomOutTitle": "缩小 (Ctrl+滚轮 / Ctrl+-)",
    "editor.zoomLabelTitle": "当前缩放比例",
    "editor.zoomInTitle": "放大 (Ctrl+滚轮 / Ctrl+=)",
    "editor.zoomFit": "适应",
    "editor.zoomFitTitle": "整张图放进窗口",
    "editor.zoomActualTitle": "原始像素 100%",
    "editor.filenameTitle": "下载文件名（不含 .png）",
    "editor.filenamePlaceholder": "文件名",
    "editor.copy": "复制",
    "editor.copyTitle": "复制到剪贴板",
    "editor.download": "下载",
    "editor.downloadTitle": "下载 PNG",
    "editor.loading": "正在加载截图…",
    "editor.statusHint": "拖拽绘制 · 文字 Enter 确认 · Ctrl+滚轮缩放",
    "editor.loadFailed": "加载失败：{err}",
    "editor.noPending": "没有待编辑的截图",
    "editor.imageLoadFailed": "图片加载失败",
    "editor.confirmClear": "清空全部标注？",
    "editor.downloaded": "已下载：{name}",
    "editor.downloadFailed": "下载失败：{err}",
    "editor.copied": "已复制",
    "editor.copyFailed": "复制失败：{err}",
    "editor.cropApplied": "已裁剪为 {w}×{h}",

    // ---- GIF 编辑器：静态 ----
    "gifEditor.pageTitle": "GIF of Piggy · GIF 编辑器",
    "gifEditor.brand": "GIF 编辑器",
    "gifEditor.toolsAria": "标注工具",
    "gifEditor.scopeTitle": "勾选：标注作用于全部帧；不勾选：只作用于当前帧",
    "gifEditor.allFrames": "全部帧",
    "gifEditor.cropTitle": "裁剪：拖动边框选定要保留的画面范围，对全部帧统一生效",
    "gifEditor.undoTitle": "撤销标注 (Ctrl+Z)",
    "gifEditor.redoTitle": "重做标注 (Ctrl+Y)",
    "gifEditor.clearTitle": "清空全部标注",
    "gifEditor.zoomAria": "预览缩放",
    "gifEditor.zoomOutTitle": "缩小预览 (Ctrl+滚轮 / Ctrl+-)",
    "gifEditor.zoomLabelTitle": "预览缩放比例（只缩放预览画面）",
    "gifEditor.zoomInTitle": "放大预览 (Ctrl+滚轮 / Ctrl+=)",
    "gifEditor.zoomFitTitle": "整帧放进预览区",
    "gifEditor.zoomActualTitle": "原始像素 1:1",
    "gifEditor.loading": "解析 GIF…",
    "gifEditor.exportHeading": "导出",
    "gifEditor.qualityHeading": "画质设置",
    "gifEditor.outputHeading": "输出设置",
    "gifEditor.format": "格式",
    "gifEditor.sizePreset": "尺寸挡位",
    "gifEditor.sizeOriginal": "原始尺寸",
    "gifEditor.sizeW1280": "宽 1280",
    "gifEditor.sizeW960": "宽 960",
    "gifEditor.sizeW720": "宽 720",
    "gifEditor.sizeW480": "宽 480",
    "gifEditor.widthTitle": "宽度（像素）",
    "gifEditor.heightTitle": "高度（像素）",
    "gifEditor.lockAspectTitle": "锁定宽高比",
    "gifEditor.lock": "锁定",
    "gifEditor.fps": "帧率",
    "gifEditor.fpsKeep": "保持原帧",
    "gifEditor.colors": "颜色数",
    "gifEditor.loop": "循环",
    "gifEditor.loopForever": "无限循环",
    "gifEditor.loopOnce": "播放一次",
    "gifEditor.fileName": "文件名",
    "gifEditor.fileNamePlaceholder": "不含扩展名",
    "gifEditor.predictIdle": "预计大小：—",
    "gifEditor.idleHint": "剪帧 / 标注 / 改尺寸后导出",
    "gifEditor.exportBtn": "导出",
    "gifEditor.exportBtnTitle": "按当前设置导出",
    "gifEditor.exportFrame": "保存当前帧",
    "gifEditor.exportFrameTitle": "把当前帧（含标注）另存为 PNG",
    "gifEditor.rawWebm": "下载原始 WebM",
    "gifEditor.rawWebmTitle": "直接下载 MediaRecorder 录制的原始 WebM，不重新编码",
    "gifEditor.play": "播放",
    "gifEditor.pause": "暂停",
    "gifEditor.playTitle": "按帧时长循环预览",
    "gifEditor.frameLabel": "帧 {cur}/{total}",
    "gifEditor.frameZero": "帧 0/0",
    "gifEditor.deleteFrames": "删除选中",
    "gifEditor.deleteFramesTitle": "删除选中的帧（Delete）",
    "gifEditor.trimFrames": "仅留选中",
    "gifEditor.trimFramesTitle": "只保留选中的帧",
    "gifEditor.resetFrames": "恢复全部",
    "gifEditor.resetFramesTitle": "恢复原始全部帧（标注保留）",
    "gifEditor.timelineTip": "点击选中 · Shift 连选 · Ctrl 多选",

    // ---- GIF 编辑器：动态 ----
    "gifEditor.errNoDecoder": "浏览器不支持 GIF 解析（需 Chromium 94+）",
    "gifEditor.loadFailed": "加载失败：{err}",
    "gifEditor.noPending": "没有待编辑的录制，请重新录制",
    "gifEditor.dataParseFailed": "GIF 数据解析失败：{err}",
    "gifEditor.noFrames": "未解析到任何帧",
    "gifEditor.decodingProgress": "解析 {done}/{total}…",
    "gifEditor.decodeFailed": "GIF 解码失败：{err}",
    "gifEditor.loaded": "已载入 {n} 帧 · {dur}s",
    "gifEditor.opDeleted": "已删除该标注",
    "gifEditor.noOps": "没有标注",
    "gifEditor.opsCleared": "已清空标注",
    "gifEditor.frameTitle": "第 {i} 帧 · 时长 {d}s（原第 {o} 帧）",
    "gifEditor.needSelectDelete": "先选中要删除的帧",
    "gifEditor.keepOne": "至少保留 1 帧",
    "gifEditor.framesDeleted": "已删除 {n} 帧，剩 {left} 帧",
    "gifEditor.needSelectKeep": "先选中要保留的帧",
    "gifEditor.allSelected": "已选中全部帧",
    "gifEditor.framesTrimmed": "已裁剪为 {n} 帧",
    "gifEditor.framesRestored": "已恢复 {n} 帧",
    "gifEditor.cropApplied": "已裁剪为 {w}×{h}",
    "gifEditor.outputOriginal": "原始 {w}×{h} · {n} 帧 · {dur}s",
    "gifEditor.outputTimeline": "时间轴 {n} 帧 · {dur}s",
    "gifEditor.outputExport": "导出 {format} · {w}×{h} · {fps}{colors}",
    "gifEditor.outputExportColors": " · {n} 色",
    "gifEditor.predictCalculating": "预计大小：计算中…",
    "gifEditor.estimateRoughNote": "原始体积 × 面积比 × 时长比粗估",
    "gifEditor.estimateSampleNote": "采样 {p}/{n} 帧编码估算",
    "gifEditor.predictValue": "预计大小：≈ {size}{big}",
    "gifEditor.predictBig": "（偏大，建议降档）",
    "gifEditor.exporting": "导出中…",
    "gifEditor.noExportFrames": "没有可导出的帧",
    "gifEditor.exportGifProgress": "导出 GIF {done}/{total}…",
    "gifEditor.exported": "已导出 {w}×{h} · {size} → {name}",
    "gifEditor.exportWebmProgress": "导出 WebM {done}/{total}（实时约 {s}s）…",
    "gifEditor.exportFailed": "导出失败：{err}",
    "gifEditor.frameFilename": "{base}_帧{index}.png",
    "gifEditor.saved": "已保存 {name}",
    "gifEditor.saveFailed": "保存失败：{err}",
    "gifEditor.noRawWebm": "没有原始 WebM",
    "gifEditor.rawFilename": "{base}_原始.webm",
    "gifEditor.downloaded": "已下载 {name}",
    "gifEditor.downloadFailed": "下载失败：{err}",

    // ---- background 错误与文件名 ----
    "bg.errPageNotAllowedScreenshot": "此页面不允许扩展访问，无法长截图",
    "bg.errNoFramesCaptured": "未能采集到任何画面，请刷新页面后重试",
    "bg.errStitchFailed": "拼接失败",
    "bg.errPageNotAllowedRecord": "此页面不允许扩展访问，无法录制",
    "bg.errAlreadyRecording": "已有录制在进行中",
    "bg.errStartRecordingFailed": "启动录制失败",
    "bg.errNoActiveRecording": "当前没有进行中的录制",
    "bg.errStopRecordingFailed": "停止录制失败",
    "bg.filenameScreenshot": "长截图",
    "bg.filenameRecording": "录制",
  },

  en: {
    // ---- common / presets ----
    "preset.small": "Small · 720/8fps",
    "preset.standard": "Standard · 1280/10fps",
    "preset.high": "High · native/15fps",
    "preset.custom": "Custom",
    "preset.customWith": "Custom {desc}",
    "preset.originalEdge": "native",
    "preset.colorUnit": " colors",
    "common.unbound": "Unbound",
    "common.unknownError": "Unknown error",
    "colors.64": "64 colors",
    "colors.128": "128 colors",
    "colors.256": "256 colors",

    // ---- popup ----
    "popup.settings": "Settings",
    "popup.unsupported": "Not available on this page (browser internal pages, etc.)",
    "popup.longScreenshot": "Long screenshot",
    "popup.recordGif": "Record GIF",
    "popup.preset": "Preset",
    "popup.recording": "Recording",
    "popup.timerStopping": " (stopping soon)",
    "popup.recordTip": "Opens the editor when stopped · up to 30s",
    "popup.stopAndEdit": "Stop & edit",
    "popup.openSettingsFailed": "Failed to open settings: {err}",
    "popup.capturing": "Capturing…",
    "popup.editorOpened": "Editor opened",
    "popup.splitExported": "Exported in {count} parts",
    "popup.failed": "Failed: {err}",
    "popup.starting": "Starting…",
    "popup.startFailed": "Failed to start: {err}",
    "popup.encoding": "Encoding…",
    "popup.gifEditorOpened": "GIF editor opened",
    "popup.exported": "Exported",
    "popup.stopFailed": "Failed to stop: {err}",

    // ---- settings page ----
    "settings.title": "GIF of Piggy Settings",
    "settings.sub": "Stored on this device only — never uploaded",
    "settings.general": "General",
    "settings.language": "Language",
    "settings.langAuto": "Follow browser",
    "settings.langHint": "Applies immediately",
    "settings.recording": "Recording",
    "settings.defaultPreset": "Default preset",
    "settings.defaultPresetHint": "Used by the popup selector and shortcut recordings",
    "settings.defaultPresetCustom": "Custom ({desc})",
    "settings.customLongEdge": "Custom long edge",
    "settings.customLongEdgeHint": "Max long edge; 0 = original size",
    "settings.customFps": "Custom frame rate",
    "settings.customFpsHint": "2–30",
    "settings.customColors": "Custom color count",
    "settings.customColorsHint": "Applies to the Custom preset",
    "settings.naming": "File name & size",
    "settings.namePrefix": "File name prefix",
    "settings.namePrefixHint": "e.g. GIFOfPiggy_recording_title_time.gif",
    "settings.sizeWarn": "Size warning",
    "settings.sizeWarnHint": "Shown in red in the GIF editor when the estimate exceeds this",
    "settings.shortcuts": "Shortcuts",
    "settings.shortcutScreenshot": "Long screenshot",
    "settings.shortcutRecord": "Start / stop recording",
    "settings.openShortcuts": "Open shortcut settings",
    "settings.stats": "Local stats",
    "settings.clearStats": "Clear stats",
    "settings.saved": "Saved",
    "settings.saveFailed": "Save failed: {err}",
    "settings.readShortcutsFailed": "Failed to read shortcuts",
    "settings.manualOpen": "Open this page manually: {url}",
    "settings.confirmClearStats": "Clear local stats?",
    "settings.statsCleared": "Cleared",
    "settings.clearFailed": "Clear failed: {err}",
    "stats.screenshot": "Screenshots",
    "stats.recording": "Recordings",
    "stats.avgGif": "Avg GIF",
    "stats.avgWebm": "Avg WebM",
    "stats.ok": "{n} ok",
    "stats.fail": "{n} failed",
    "settings.donate": "Support the developer",
    "settings.donateDesc": "This extension is completely free with no paid features. If you find it useful, a voluntary tip is warmly appreciated.",
    "settings.donateWechat": "WeChat",
    "settings.donateAlipay": "Alipay",
    "settings.donateWechatAlt": "WeChat payment QR code",
    "settings.donateAlipayAlt": "Alipay payment QR code",
    "settings.donateNote": "Tipping is entirely voluntary and unlocks nothing.",

    // ---- annotation tools ----
    "tool.select": "Select",
    "tool.selectTitle": "Select: click an annotation to select it, drag to move, drag corners/endpoints to resize, Delete to remove",
    "tool.pen": "Pen",
    "tool.penTitle": "Pen",
    "tool.rect": "Rect",
    "tool.rectTitle": "Rectangle",
    "tool.arrow": "Arrow",
    "tool.arrowTitle": "Arrow",
    "tool.text": "Text",
    "tool.textTitle": "Text: click the canvas to type, press Enter to confirm",
    "tool.mosaic": "Mosaic",
    "tool.mosaicTitle": "Mosaic: drag to hide sensitive information",
    "tool.crop": "Crop",
    "tool.cropTitle": "Crop: drag the frame to select the area to keep",

    // ---- crop box (shared by both editors) ----
    "crop.hint": "Drag a corner to resize · drag inside the box to move it",
    "crop.free": "Free",
    "crop.cancel": "Cancel",
    "crop.confirm": "Apply crop",

    // ---- screenshot editor ----
    "editor.pageTitle": "GIF of Piggy · Screenshot editor",
    "editor.brand": "Screenshot editor",
    "editor.toolsAria": "Tools",
    "editor.zoomAria": "Zoom",
    "editor.color": "Color",
    "editor.colorTitle": "Color",
    "editor.width": "Width",
    "editor.widthTitle": "Line width",
    "editor.undo": "Undo",
    "editor.undoTitle": "Undo (Ctrl+Z)",
    "editor.redo": "Redo",
    "editor.redoTitle": "Redo (Ctrl+Y)",
    "editor.clear": "Clear",
    "editor.clearTitle": "Clear all annotations and restore the original image",
    "editor.zoomOutTitle": "Zoom out (Ctrl+wheel / Ctrl+-)",
    "editor.zoomLabelTitle": "Current zoom",
    "editor.zoomInTitle": "Zoom in (Ctrl+wheel / Ctrl+=)",
    "editor.zoomFit": "Fit",
    "editor.zoomFitTitle": "Fit the whole image in the window",
    "editor.zoomActualTitle": "Actual pixels (100%)",
    "editor.filenameTitle": "Download file name (without .png)",
    "editor.filenamePlaceholder": "File name",
    "editor.copy": "Copy",
    "editor.copyTitle": "Copy to clipboard",
    "editor.download": "Download",
    "editor.downloadTitle": "Download PNG",
    "editor.loading": "Loading screenshot…",
    "editor.statusHint": "Drag to draw · Enter to confirm text · Ctrl+wheel to zoom",
    "editor.loadFailed": "Failed to load: {err}",
    "editor.noPending": "No screenshot to edit",
    "editor.imageLoadFailed": "Failed to load the image",
    "editor.confirmClear": "Clear all annotations?",
    "editor.downloaded": "Downloaded: {name}",
    "editor.downloadFailed": "Download failed: {err}",
    "editor.copied": "Copied",
    "editor.copyFailed": "Copy failed: {err}",
    "editor.cropApplied": "Cropped to {w}×{h}",

    // ---- GIF editor: static ----
    "gifEditor.pageTitle": "GIF of Piggy · GIF editor",
    "gifEditor.brand": "GIF editor",
    "gifEditor.toolsAria": "Annotation tools",
    "gifEditor.scopeTitle": "Checked: annotate all frames; unchecked: current frame only",
    "gifEditor.allFrames": "All frames",
    "gifEditor.cropTitle": "Crop: drag the frame to select the area to keep, applied to all frames",
    "gifEditor.undoTitle": "Undo annotation (Ctrl+Z)",
    "gifEditor.redoTitle": "Redo annotation (Ctrl+Y)",
    "gifEditor.clearTitle": "Clear all annotations",
    "gifEditor.zoomAria": "Preview zoom",
    "gifEditor.zoomOutTitle": "Zoom out preview (Ctrl+wheel / Ctrl+-)",
    "gifEditor.zoomLabelTitle": "Preview zoom (scales the preview only)",
    "gifEditor.zoomInTitle": "Zoom in preview (Ctrl+wheel / Ctrl+=)",
    "gifEditor.zoomFitTitle": "Fit the frame in the preview area",
    "gifEditor.zoomActualTitle": "Actual pixels (1:1)",
    "gifEditor.loading": "Decoding GIF…",
    "gifEditor.exportHeading": "Export",
    "gifEditor.qualityHeading": "Quality",
    "gifEditor.outputHeading": "Output",
    "gifEditor.format": "Format",
    "gifEditor.sizePreset": "Size preset",
    "gifEditor.sizeOriginal": "Original size",
    "gifEditor.sizeW1280": "Width 1280",
    "gifEditor.sizeW960": "Width 960",
    "gifEditor.sizeW720": "Width 720",
    "gifEditor.sizeW480": "Width 480",
    "gifEditor.widthTitle": "Width (px)",
    "gifEditor.heightTitle": "Height (px)",
    "gifEditor.lockAspectTitle": "Lock aspect ratio",
    "gifEditor.lock": "Lock",
    "gifEditor.fps": "Frame rate",
    "gifEditor.fpsKeep": "Keep original",
    "gifEditor.colors": "Colors",
    "gifEditor.loop": "Loop",
    "gifEditor.loopForever": "Loop forever",
    "gifEditor.loopOnce": "Play once",
    "gifEditor.fileName": "File name",
    "gifEditor.fileNamePlaceholder": "without extension",
    "gifEditor.predictIdle": "Estimated size: —",
    "gifEditor.idleHint": "Trim frames, annotate, resize, then export",
    "gifEditor.exportBtn": "Export",
    "gifEditor.exportBtnTitle": "Export with current settings",
    "gifEditor.exportFrame": "Save frame",
    "gifEditor.exportFrameTitle": "Save the current frame (with annotations) as PNG",
    "gifEditor.rawWebm": "Download raw WebM",
    "gifEditor.rawWebmTitle": "Download the original MediaRecorder WebM without re-encoding",
    "gifEditor.play": "Play",
    "gifEditor.pause": "Pause",
    "gifEditor.playTitle": "Loop preview using frame durations",
    "gifEditor.frameLabel": "Frame {cur}/{total}",
    "gifEditor.frameZero": "Frame 0/0",
    "gifEditor.deleteFrames": "Delete selected",
    "gifEditor.deleteFramesTitle": "Delete selected frames (Delete)",
    "gifEditor.trimFrames": "Keep selected",
    "gifEditor.trimFramesTitle": "Keep only the selected frames",
    "gifEditor.resetFrames": "Restore all",
    "gifEditor.resetFramesTitle": "Restore all original frames (annotations kept)",
    "gifEditor.timelineTip": "Click to select · Shift for range · Ctrl for multi-select",

    // ---- GIF editor: dynamic ----
    "gifEditor.errNoDecoder": "This browser cannot decode GIF (Chromium 94+ required)",
    "gifEditor.loadFailed": "Failed to load: {err}",
    "gifEditor.noPending": "No recording to edit — please record again",
    "gifEditor.dataParseFailed": "Failed to parse GIF data: {err}",
    "gifEditor.noFrames": "No frames were decoded",
    "gifEditor.decodingProgress": "Decoding {done}/{total}…",
    "gifEditor.decodeFailed": "GIF decoding failed: {err}",
    "gifEditor.loaded": "Loaded {n} frames · {dur}s",
    "gifEditor.opDeleted": "Annotation deleted",
    "gifEditor.noOps": "No annotations",
    "gifEditor.opsCleared": "Annotations cleared",
    "gifEditor.frameTitle": "Frame {i} · {d}s (source frame {o})",
    "gifEditor.needSelectDelete": "Select the frames to delete first",
    "gifEditor.keepOne": "At least one frame must remain",
    "gifEditor.framesDeleted": "Deleted {n} frames, {left} remaining",
    "gifEditor.needSelectKeep": "Select the frames to keep first",
    "gifEditor.allSelected": "All frames are selected",
    "gifEditor.framesTrimmed": "Trimmed to {n} frames",
    "gifEditor.framesRestored": "Restored {n} frames",
    "gifEditor.cropApplied": "Cropped to {w}×{h}",
    "gifEditor.outputOriginal": "Source {w}×{h} · {n} frames · {dur}s",
    "gifEditor.outputTimeline": "Timeline {n} frames · {dur}s",
    "gifEditor.outputExport": "Export {format} · {w}×{h} · {fps}{colors}",
    "gifEditor.outputExportColors": " · {n} colors",
    "gifEditor.predictCalculating": "Estimated size: calculating…",
    "gifEditor.estimateRoughNote": "Rough estimate: original size × area ratio × duration ratio",
    "gifEditor.estimateSampleNote": "Estimated by encoding {p}/{n} sampled frames",
    "gifEditor.predictValue": "Estimated size: ≈ {size}{big}",
    "gifEditor.predictBig": " (too large — lower the settings)",
    "gifEditor.exporting": "Exporting…",
    "gifEditor.noExportFrames": "No frames to export",
    "gifEditor.exportGifProgress": "Exporting GIF {done}/{total}…",
    "gifEditor.exported": "Exported {w}×{h} · {size} → {name}",
    "gifEditor.exportWebmProgress": "Exporting WebM {done}/{total} (about {s}s real time)…",
    "gifEditor.exportFailed": "Export failed: {err}",
    "gifEditor.frameFilename": "{base}_frame{index}.png",
    "gifEditor.saved": "Saved {name}",
    "gifEditor.saveFailed": "Save failed: {err}",
    "gifEditor.noRawWebm": "No original WebM available",
    "gifEditor.rawFilename": "{base}_original.webm",
    "gifEditor.downloaded": "Downloaded {name}",
    "gifEditor.downloadFailed": "Download failed: {err}",

    // ---- background messages & file names ----
    "bg.errPageNotAllowedScreenshot": "This page is not accessible to the extension, so a long screenshot cannot be taken",
    "bg.errNoFramesCaptured": "No frames were captured — refresh the page and try again",
    "bg.errStitchFailed": "Stitching failed",
    "bg.errPageNotAllowedRecord": "This page is not accessible to the extension, so it cannot be recorded",
    "bg.errAlreadyRecording": "A recording is already in progress",
    "bg.errStartRecordingFailed": "Failed to start recording",
    "bg.errNoActiveRecording": "There is no recording in progress",
    "bg.errStopRecordingFailed": "Failed to stop recording",
    "bg.filenameScreenshot": "screenshot",
    "bg.filenameRecording": "recording",
  },
};

let currentLang = null;

export function normalizeLanguagePref(pref) {
  return LANGUAGE_PREFS.includes(pref) ? pref : "auto";
}

export function detectBrowserLanguage() {
  try {
    const ui = (chrome.i18n && chrome.i18n.getUILanguage && chrome.i18n.getUILanguage()) || navigator.language || "zh";
    return /^zh/i.test(ui) ? "zh" : "en";
  } catch (err) {
    return "zh";
  }
}

// 仅设置当前语言（不读存储、不碰 DOM），供 loadSettings / 背景脚本同步用
export function applyPreference(pref) {
  const p = normalizeLanguagePref(pref);
  currentLang = p === "auto" ? detectBrowserLanguage() : p;
  return currentLang;
}

export function getLang() {
  return currentLang || detectBrowserLanguage();
}

export function t(key, vars) {
  const lang = getLang();
  let s = (MESSAGES[lang] && MESSAGES[lang][key]);
  if (s == null) s = MESSAGES.zh[key];
  if (s == null) return key;
  if (vars) {
    for (const k of Object.keys(vars)) {
      s = s.replaceAll("{" + k + "}", String(vars[k]));
    }
  }
  return s;
}

// 翻译 DOM 中的静态文案：文本、title、placeholder、aria-label、alt
export function applyI18n(root) {
  const scope = root || document;
  scope.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.getAttribute("data-i18n"));
  });
  scope.querySelectorAll("[data-i18n-title]").forEach((el) => {
    el.title = t(el.getAttribute("data-i18n-title"));
  });
  scope.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
    el.placeholder = t(el.getAttribute("data-i18n-placeholder"));
  });
  scope.querySelectorAll("[data-i18n-aria-label]").forEach((el) => {
    el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria-label")));
  });
  scope.querySelectorAll("[data-i18n-alt]").forEach((el) => {
    el.alt = t(el.getAttribute("data-i18n-alt"));
  });
  try {
    document.documentElement.lang = getLang() === "zh" ? "zh-CN" : "en";
  } catch (err) {
    /* 非页面环境（如 service worker）忽略 */
  }
}

// 读取 settings.language → 设置当前语言 → 翻译整页静态文案
export async function initI18n() {
  let pref = "auto";
  try {
    const res = await chrome.storage.local.get("settings");
    pref = normalizeLanguagePref(res && res.settings && res.settings.language);
  } catch (err) {
    pref = "auto";
  }
  applyPreference(pref);
  if (typeof document !== "undefined") applyI18n(document);
  return currentLang;
}

// 监听设置页切换语言：实时重译静态文案并回调（页面用来刷新动态文案）
export function watchLanguage(onChange) {
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !changes.settings) return;
      const oldPref = normalizeLanguagePref(changes.settings.oldValue && changes.settings.oldValue.language);
      const nextPref = normalizeLanguagePref(changes.settings.newValue && changes.settings.newValue.language);
      if (oldPref === nextPref) return; // 只是改其它设置项，语言偏好没变就不重绘
      applyPreference(nextPref);
      if (typeof document !== "undefined") applyI18n(document);
      if (onChange) onChange(getLang());
    });
  } catch (err) {
    /* 忽略 */
  }
}
