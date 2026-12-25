// GIF of Piggy · GIF 编辑器
// 流程：录制产出的 GIF 字节流 → WebCodecs ImageDecoder 原生解码帧 → 时间轴（删帧 / 剪帧 / 播放预览）
//      → 标注操作（画笔 / 矩形 / 箭头 / 文字 / 马赛克，可选作用于全部帧或仅当前帧）
//      → 调整输出尺寸 / 帧率 / 颜色数 / 循环 → 用 gifenc 重新编码 GIF，或用 canvas+MediaRecorder 重新录制 WebM。
// 内存策略：不缓存解码后的 RGBA 大帧，只在需要时 decode 单帧、画完立即 close()，避免长录制撑爆内存。

import { GIFEncoder, quantize, applyPalette } from "../lib/gifenc.esm.js";
import { loadSettings, sanitizeFilenamePart } from "../lib/settings.js";
import { initI18n, t, watchLanguage } from "../lib/i18n.js";
import { createCropController } from "../lib/crop-tool.js";

await initI18n();

// ---------- DOM ----------
const $ = (id) => document.getElementById(id);

const previewArea = $("previewArea");
const previewSizer = $("previewSizer");
const previewWrap = $("previewWrap");
const previewCanvas = $("previewCanvas");
const overlayCanvas = $("overlayCanvas");
const textInput = $("textInput");
const loadingTip = $("loadingTip");

const colorPicker = $("colorPicker");
const widthSlider = $("widthSlider");
const widthValue = $("widthValue");
const applyAllFrames = $("applyAllFrames");
const undoBtn = $("undoBtn");
const redoBtn = $("redoBtn");
const clearOpsBtn = $("clearOpsBtn");

const formatSelect = $("formatSelect");
const sizePreset = $("sizePreset");
const widthInput = $("widthInput");
const heightInput = $("heightInput");
const lockAspect = $("lockAspect");
const fpsSelect = $("fpsSelect");
const colorSelect = $("colorSelect");
const loopSelect = $("loopSelect");
const colorsField = $("colorsField");
const loopField = $("loopField");
const outputInfo = $("outputInfo");
const progressFill = $("progressFill");
const sizePredict = $("sizePredict");
const fileNameInput = $("fileNameInput");
const panelStatus = $("panelStatus");
const zoomOutBtn = $("zoomOutBtn");
const zoomInBtn = $("zoomInBtn");
const zoomFitBtn = $("zoomFitBtn");
const zoomActualBtn = $("zoomActualBtn");
const zoomLabel = $("zoomLabel");
const exportBtn = $("exportBtn");
const exportFrameBtn = $("exportFrameBtn");
const rawWebmBtn = $("rawWebmBtn");

const cropBarEl = $("cropBar");

const playBtn = $("playBtn");
const timeLabel = $("timeLabel");
const frameLabel = $("frameLabel");
const deleteFramesBtn = $("deleteFramesBtn");
const trimFramesBtn = $("trimFramesBtn");
const resetFramesBtn = $("resetFramesBtn");
const framesStrip = $("framesStrip");

const previewCtx = previewCanvas.getContext("2d", { willReadFrequently: true });
const overlayCtx = overlayCanvas.getContext("2d");

// ---------- 状态 ----------
let pending = null; // { gifDataUrl, webmDataUrl, gifSize, webmSize, durationMs, frameCount, filenameBase }
let decoder = null;
let frameW = 0; // 当前工作帧尺寸（裁剪后会变小，含义等同于 frames vs allFrames 的"当前工作集"）
let frameH = 0;
let origFrameW = 0; // 解码器实际输出的原始帧尺寸，恒定不变，仅用于定位解码后的整帧画面
let origFrameH = 0;
let cropOffsetX = 0; // 当前工作帧左上角相对"原始解码帧"左上角的偏移（裁剪累计量）
let cropOffsetY = 0;

let allFrames = []; // 原始帧 [{ id, origIndex, delay(ms), thumb(dataURL) }]
let frames = []; // 当前时间轴帧 [{ id, origIndex, delay, thumb }]
let currentIdx = 0;
let selected = new Set(); // 选中的帧位置索引
let selectionAnchor = -1;

let ops = []; // 标注操作
let undoStack = []; // ops 快照
let redoStack = [];
const MAX_OPS_UNDO = 50;

// 选中已有标注 → 移动 / 缩放（"选择"工具，data-tool="none"）
let selectedOpIndex = -1; // 选中的标注在 ops 数组里的下标，-1 表示未选中
let dragMode = null; // null | "move" | "resize"
let dragHandle = null; // resize 时具体拖的是哪个手柄
let dragAnchor = null; // 拖拽起点（帧像素坐标）
let dragOpIndex = -1;
let dragOrigOp = null; // 拖拽开始时该标注的只读快照，所有增量都基于它计算，避免累积误差
let dragWorkingOp = null; // 拖拽过程中的实时结果（尚未提交进 ops）
let dragMoved = false; // 是否发生了实际位移，用于区分"单纯点击选中"与"真的拖动过"

let currentTool = "none";
let previewScale = 1; // 当前预览显示比例（GIF 原图像素 → 屏幕像素）
let zoomMode = "fit"; // "fit"=适应窗口；"manual"=用户手动缩放
const MIN_PREVIEW_ZOOM = 0.05;
const MAX_PREVIEW_ZOOM = 8;
let renderToken = 0;
let playing = false;
let playTimer = null;
let exporting = false;
let estimateTimer = null;
let estimateToken = 0;
let sizeWarnMB = 8; // 体积预警阈值（MB），来自设置页

// ---------- 小工具 ----------
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function formatBytes(n) {
  if (!n && n !== 0) return "-";
  if (n < 1024 * 1024) return `${Math.round(n / 1024)}KB`;
  return `${(n / 1024 / 1024).toFixed(2)}MB`;
}

function dataUrlToBytes(dataUrl) {
  const idx = dataUrl.indexOf(",");
  const bin = atob(dataUrl.slice(idx + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function totalDuration(list) {
  return list.reduce((s, f) => s + (f.delay || 0), 0);
}

function setPanelStatus(text, kind) {
  panelStatus.textContent = text;
  panelStatus.className = "panel-status" + (kind ? ` ${kind}` : "");
}

function setProgress(done, total) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  progressFill.style.width = `${Math.min(100, pct)}%`;
}

function filenameBase() {
  return (pending && pending.filenameBase) || `GIFOfPiggy_${t("bg.filenameRecording")}`;
}

// 导出文件名（输入框可编辑，不含扩展名）；非法字符替换，清空则回退默认名
function outName() {
  const name = sanitizeFilenamePart(fileNameInput.value, filenameBase());
  fileNameInput.value = name;
  return name;
}

// ---------- 裁剪（对全部帧统一生效，手机相册式拖拽边框） ----------
// 设计：frameW/frameH 始终代表"当前工作帧尺寸"（和 frames vs allFrames 的"当前工作集"是同一思路），
// 裁剪只是把它改小；真正解码出来的原始帧（origFrameW/origFrameH）尺寸不变，只在三处"画原始帧"的
// 地方用 cropOffsetX/Y 定位。已有标注的坐标在确认裁剪时整体平移一次，此后无需做任何特殊处理——
// 对标注的增删查改、撤销重做、导出合成来说，裁剪后的帧和"天生就这么大"的帧没有任何区别。
function shiftOp(op, dx, dy) {
  if (!dx && !dy) return op;
  switch (op.type) {
    case "pen":
      return { ...op, points: (op.points || []).map((p) => ({ x: p.x + dx, y: p.y + dy })) };
    case "rect":
    case "mosaic":
    case "text":
      return { ...op, x: op.x + dx, y: op.y + dy };
    case "arrow":
      return { ...op, x1: op.x1 + dx, y1: op.y1 + dy, x2: op.x2 + dx, y2: op.y2 + dy };
    default:
      return op;
  }
}

const cropCtl = createCropController({
  host: previewWrap,
  barHost: cropBarEl,
  getZoom: () => previewScale,
  t,
  onConfirm: (rect) => applyCrop(rect),
  onCancel: () => {},
});

function openCrop() {
  if (!decoder || !frames.length || exporting) return;
  stopPlayback();
  commitPendingText();
  if (selectedOpIndex >= 0) {
    selectedOpIndex = -1;
    overlayCtx.clearRect(0, 0, frameW, frameH);
    syncToolbarToSelectedOp();
  }
  cropCtl.open(frameW, frameH);
}

function applyCrop(rect) {
  if (rect.x === 0 && rect.y === 0 && rect.w === frameW && rect.h === frameH) return; // 没有实际变化
  pushOpsSnapshot();
  ops = ops.map((op) => shiftOp(op, -rect.x, -rect.y));
  cropOffsetX += rect.x;
  cropOffsetY += rect.y;
  frameW = rect.w;
  frameH = rect.h;
  previewCanvas.width = frameW;
  previewCanvas.height = frameH;
  overlayCanvas.width = frameW;
  overlayCanvas.height = frameH;

  refreshSizePresetLabels();
  if (sizePreset.value === "original") applySizePreset("original");
  zoomMode = "fit";
  layoutPreview();
  renderPreview();
  scheduleEstimate();
  setPanelStatus(t("gifEditor.cropApplied", { w: frameW, h: frameH }), "ok");
}

// ---------- 工具栏交互 ----------
document.querySelectorAll(".tool-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    if (btn.dataset.tool === "crop") {
      openCrop();
      return;
    }
    if (cropCtl.isOpen()) return; // 裁剪模式下必须先确认或取消，避免叠加状态
    document.querySelectorAll(".tool-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentTool = btn.dataset.tool;
    commitPendingText();
    if (selectedOpIndex >= 0) {
      selectedOpIndex = -1;
      overlayCtx.clearRect(0, 0, frameW, frameH);
      syncToolbarToSelectedOp();
    }
    overlayCanvas.style.cursor = currentTool === "none" ? "default" : "crosshair";
  });
});

// 颜色/线宽滑块：选中了标注时直接实时改那个标注的属性（而不是只影响"下一个新标注"）；
// 拖动过程复用和移动/缩放同一套"摘掉该标注单独画在 overlay 上"的实时预览机制（dragMode="edit"），
// 避免每一次 input 事件都重新 decode 整帧；松开后（change 事件）才真正提交一次撤销快照。
widthSlider.addEventListener("input", () => {
  widthValue.textContent = widthSlider.value;
  if (selectedOpIndex >= 0 && ops[selectedOpIndex] && !exporting && opSupportsLineWidth(ops[selectedOpIndex])) {
    beginPropertyEdit(selectedOpIndex);
    if (dragWorkingOp) {
      dragWorkingOp.lineWidth = Number(widthSlider.value);
      dragMoved = true;
      drawDraggingOverlay();
    }
  }
});
widthSlider.addEventListener("change", () => {
  if (dragMode === "edit") finishOpDrag();
});

colorPicker.addEventListener("input", () => {
  if (selectedOpIndex >= 0 && ops[selectedOpIndex] && !exporting && opSupportsColor(ops[selectedOpIndex])) {
    beginPropertyEdit(selectedOpIndex);
    if (dragWorkingOp) {
      dragWorkingOp.color = colorPicker.value;
      dragMoved = true;
      drawDraggingOverlay();
    }
  }
});
colorPicker.addEventListener("change", () => {
  if (dragMode === "edit") finishOpDrag();
});

applyAllFrames.addEventListener("change", () => {
  if (selectedOpIndex < 0 || !ops[selectedOpIndex] || exporting || dragMode) return;
  pushOpsSnapshot();
  ops[selectedOpIndex].frameId = currentFrameId();
  renderPreview();
  scheduleEstimate();
});

overlayCanvas.style.cursor = "default";

// ---------- 加载录制结果 ----------
async function init() {
  if (typeof ImageDecoder === "undefined") {
    showFatal(t("gifEditor.errNoDecoder"));
    return;
  }

  let resp;
  try {
    resp = await chrome.runtime.sendMessage({ type: "GET_PENDING_RECORDING" });
  } catch (err) {
    showFatal(t("gifEditor.loadFailed", { err }));
    return;
  }
  if (!resp || !resp.gifDataUrl) {
    showFatal(t("gifEditor.noPending"));
    return;
  }
  pending = resp;
  fileNameInput.value = filenameBase();

  // 体积预警阈值来自设置页（异步读取，读到后重算一次预测）
  loadSettings()
    .then((s) => {
      const mb = Number(s.sizeWarnMB);
      if (isFinite(mb) && mb >= 1) sizeWarnMB = mb;
      scheduleEstimate();
    })
    .catch(() => {});

  let gifBytes;
  try {
    gifBytes = dataUrlToBytes(resp.gifDataUrl);
  } catch (err) {
    showFatal(t("gifEditor.dataParseFailed", { err }));
    return;
  }

  try {
    decoder = new ImageDecoder({ data: gifBytes, type: "image/gif" });
    await decoder.tracks.ready;
    // 给解码器一点时间把全部帧索引准备好；加超时兜底，避免个别版本 completed 不 resolve
    await Promise.race([decoder.completed, sleep(1500)]);
    const track = decoder.tracks.selectedTrack;
    const total = track ? track.frameCount : 0;
    if (!total || total <= 0) {
      showFatal(t("gifEditor.noFrames"));
      return;
    }

    loadingTip.textContent = t("gifEditor.decodingProgress", { done: 0, total });
    await new Promise((r) => requestAnimationFrame(r));

    const thumbCanvas = document.createElement("canvas");
    const thumbCtx = thumbCanvas.getContext("2d");
    const thumbH = 54;

    allFrames = [];
    for (let i = 0; i < total; i++) {
      const { image } = await decoder.decode({ frameIndex: i });
      if (i === 0) {
        frameW = origFrameW = image.displayWidth;
        frameH = origFrameH = image.displayHeight;
        cropOffsetX = 0;
        cropOffsetY = 0;
        thumbCanvas.width = Math.max(1, Math.round((thumbH * frameW) / frameH));
        thumbCanvas.height = thumbH;
      }
      const durUs = image.duration && image.duration > 0 ? image.duration : 100000;
      thumbCtx.clearRect(0, 0, thumbCanvas.width, thumbCanvas.height);
      thumbCtx.drawImage(image, 0, 0, thumbCanvas.width, thumbCanvas.height);
      const thumb = thumbCanvas.toDataURL("image/jpeg", 0.72);
      image.close();

      allFrames.push({
        id: `f${i}`,
        origIndex: i,
        delay: Math.max(20, Math.round(durUs / 1000)),
        thumb,
      });

      if (i % 10 === 0) {
        loadingTip.textContent = t("gifEditor.decodingProgress", { done: i + 1, total });
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  } catch (err) {
    showFatal(t("gifEditor.decodeFailed", { err: (err && err.message) || err }));
    return;
  }

  loadingTip.style.display = "none";

  previewCanvas.width = frameW;
  previewCanvas.height = frameH;
  overlayCanvas.width = frameW;
  overlayCanvas.height = frameH;

  frames = allFrames.map((f) => ({ ...f }));
  currentIdx = 0;
  selected = new Set([0]);
  selectionAnchor = 0;

  widthInput.value = frameW;
  heightInput.value = frameH;
  sizePreset.value = "original";
  refreshSizePresetLabels();

  zoomMode = "fit";
  layoutPreview();
  buildStrip();
  updateOutputInfo();
  syncFormatFields();
  updateUndoButtons();
  await renderPreview();

  setPanelStatus(t("gifEditor.loaded", { n: frames.length, dur: (totalDuration(frames) / 1000).toFixed(2) }));
  scheduleEstimate();
}

function showFatal(text) {
  loadingTip.style.display = "";
  loadingTip.textContent = text;
  setPanelStatus(text, "error");
  exportBtn.disabled = true;
  exportFrameBtn.disabled = true;
  rawWebmBtn.disabled = true;
}

// ---------- 预览缩放（只缩放画布层，工具栏 / 右侧设置栏 / 底部时间轴固定不动） ----------
// 原理同截图编辑器：previewWrap 始终保持 GIF 原图像素尺寸，只用 CSS transform 缩放；
// previewSizer 的宽高 = 原图 × previewScale，用来撑开 previewArea 的内部滚动范围并实现居中。
function getFitPreviewZoom() {
  if (!frameW || !frameH) return 1;
  const availW = Math.max(80, previewArea.clientWidth - 32);
  const availH = Math.max(80, previewArea.clientHeight - 32);
  let s = Math.min(availW / frameW, availH / frameH);
  if (!isFinite(s) || s <= 0) s = 1;
  return Math.min(s, 1); // 适应窗口时不把小于预览区的 GIF 放大，保持清晰
}

function applyPreviewZoom(next) {
  previewScale = Math.min(MAX_PREVIEW_ZOOM, Math.max(MIN_PREVIEW_ZOOM, next));
  previewWrap.style.transform = `scale(${previewScale})`;
  previewSizer.style.width = `${frameW * previewScale}px`;
  previewSizer.style.height = `${frameH * previewScale}px`;
  zoomLabel.textContent = `${Math.round(previewScale * 100)}%`;
  cropCtl.notifyZoomChanged();
}

function layoutPreview() {
  if (!frameW || !frameH) return;
  if (zoomMode === "fit") {
    applyPreviewZoom(getFitPreviewZoom());
  } else {
    // 手动缩放：窗口尺寸变化时只重算滚动占位，不重置用户设定的缩放比例
    applyPreviewZoom(previewScale);
  }
}

// 以某个屏幕坐标为锚点缩放（默认预览区中心），缩放后锚点位置保持不动
function zoomPreviewAround(next, clientX, clientY) {
  if (!frameW || !frameH) return;
  const prev = previewScale;
  const areaRect = previewArea.getBoundingClientRect();
  if (typeof clientX !== "number") {
    clientX = areaRect.left + areaRect.width / 2;
    clientY = areaRect.top + areaRect.height / 2;
  }
  const sizerRect = previewSizer.getBoundingClientRect();
  const fx = Math.min(1, Math.max(0, (clientX - sizerRect.left) / (frameW * prev)));
  const fy = Math.min(1, Math.max(0, (clientY - sizerRect.top) / (frameH * prev)));

  zoomMode = "manual";
  applyPreviewZoom(next);

  const nr = previewSizer.getBoundingClientRect();
  previewArea.scrollLeft += nr.left + fx * frameW * previewScale - clientX;
  previewArea.scrollTop += nr.top + fy * frameH * previewScale - clientY;
}

zoomInBtn.addEventListener("click", () => zoomPreviewAround(previewScale * 1.25));
zoomOutBtn.addEventListener("click", () => zoomPreviewAround(previewScale / 1.25));
zoomFitBtn.addEventListener("click", () => {
  zoomMode = "fit";
  layoutPreview();
});
zoomActualBtn.addEventListener("click", () => zoomPreviewAround(1));

// Ctrl + 滚轮：在预览区缩放画面；在页面其它位置一律拦截，避免触发浏览器整页缩放（那会把工具栏和设置栏一起放大）
window.addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    if (!frameW || !previewArea.contains(e.target)) return;
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    zoomPreviewAround(previewScale * factor, e.clientX, e.clientY);
  },
  { passive: false }
);

if (typeof ResizeObserver !== "undefined") {
  new ResizeObserver(() => layoutPreview()).observe(previewArea);
} else {
  window.addEventListener("resize", layoutPreview);
}

// ---------- 帧渲染 ----------
async function renderPreview() {
  if (!decoder || frames.length === 0) return;
  const token = ++renderToken;
  const frame = frames[currentIdx];
  if (!frame) return;

  let image;
  try {
    const decoded = await decoder.decode({ frameIndex: frame.origIndex });
    image = decoded.image;
  } catch (err) {
    return;
  }
  if (token !== renderToken) {
    image.close();
    return;
  }

  previewCtx.clearRect(0, 0, frameW, frameH);
  previewCtx.drawImage(image, -cropOffsetX, -cropOffsetY, origFrameW, origFrameH);
  image.close();

  drawOps(previewCtx, frame.id);
  overlayCtx.clearRect(0, 0, frameW, frameH);
  drawSelectionOverlay();
  syncToolbarToSelectedOp();
  refreshStripClasses();
  updatePlayheadUI();
}

// 把某一帧（原图 + 命中的标注）按 GIF 原始尺寸合成到 canvas 上，供导出使用
async function drawCompositedFrame(ctx, frame) {
  const { image } = await decoder.decode({ frameIndex: frame.origIndex });
  ctx.clearRect(0, 0, frameW, frameH);
  ctx.drawImage(image, -cropOffsetX, -cropOffsetY, origFrameW, origFrameH);
  image.close();
  drawOps(ctx, frame.id);
}

// ---------- 标注：绘制 ----------
function drawArrowOn(ctx, x1, y1, x2, y2, color, lineWidth) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const headLength = Math.max(10, lineWidth * 3.5);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLength * Math.cos(angle - Math.PI / 7),
    y2 - headLength * Math.sin(angle - Math.PI / 7)
  );
  ctx.lineTo(
    x2 - headLength * Math.cos(angle + Math.PI / 7),
    y2 - headLength * Math.sin(angle + Math.PI / 7)
  );
  ctx.closePath();
  ctx.fill();
}

function mosaicRegion(ctx, x, y, w, h, blockSize) {
  const rx = Math.max(0, Math.floor(x));
  const ry = Math.max(0, Math.floor(y));
  const rx2 = Math.min(frameW, Math.ceil(x + w));
  const ry2 = Math.min(frameH, Math.ceil(y + h));
  const rw = rx2 - rx;
  const rh = ry2 - ry;
  if (rw < 2 || rh < 2) return;
  const imgData = ctx.getImageData(rx, ry, rw, rh);
  const { data, width, height } = imgData;
  const bs = Math.max(4, blockSize);
  for (let by = 0; by < height; by += bs) {
    for (let bx = 0; bx < width; bx += bs) {
      let r = 0, g = 0, b = 0, a = 0, count = 0;
      for (let yy = by; yy < Math.min(by + bs, height); yy++) {
        for (let xx = bx; xx < Math.min(bx + bs, width); xx++) {
          const idx = (yy * width + xx) * 4;
          r += data[idx];
          g += data[idx + 1];
          b += data[idx + 2];
          a += data[idx + 3];
          count++;
        }
      }
      r = Math.round(r / count);
      g = Math.round(g / count);
      b = Math.round(b / count);
      a = Math.round(a / count);
      for (let yy = by; yy < Math.min(by + bs, height); yy++) {
        for (let xx = bx; xx < Math.min(bx + bs, width); xx++) {
          const idx = (yy * width + xx) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = a;
        }
      }
    }
  }
  ctx.putImageData(imgData, rx, ry);
}

function drawOp(ctx, op) {
  const lw = op.lineWidth || 1;
  if (op.type === "pen") {
    ctx.strokeStyle = op.color;
    ctx.fillStyle = op.color;
    ctx.lineWidth = lw;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const pts = op.points || [];
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x, pts[0].y, lw / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  } else if (op.type === "rect") {
    ctx.strokeStyle = op.color;
    ctx.lineWidth = lw;
    ctx.strokeRect(op.x, op.y, op.w, op.h);
  } else if (op.type === "arrow") {
    drawArrowOn(ctx, op.x1, op.y1, op.x2, op.y2, op.color, lw);
  } else if (op.type === "text") {
    ctx.fillStyle = op.color;
    ctx.font = `${op.fontSize}px sans-serif`;
    ctx.textBaseline = "alphabetic";
    ctx.fillText(op.text, op.x, op.y);
  } else if (op.type === "mosaic") {
    mosaicRegion(ctx, op.x, op.y, op.w, op.h, op.blockSize || 12);
  }
}

// frameId === null 表示作用于全部帧；否则只作用于该帧
function drawOps(ctx, frameId) {
  for (const op of ops) {
    if (op.frameId !== null && op.frameId !== frameId) continue;
    ctx.save();
    drawOp(ctx, op);
    ctx.restore();
  }
}

// 和 drawOps 一样，但跳过指定下标（拖拽移动/缩放某个标注时，先把它从"已提交"画面里摘掉，
// 改为跟手实时画在 overlay 上，避免两份叠在一起）
function drawOpsExcept(ctx, frameId, skipIndex) {
  ops.forEach((op, i) => {
    if (i === skipIndex) return;
    if (op.frameId !== null && op.frameId !== frameId) return;
    ctx.save();
    drawOp(ctx, op);
    ctx.restore();
  });
}

// 拖拽预览专用：马赛克直接 drawOp 会读 overlayCtx（透明层）本身的像素做"模糊"，
// 结果是一块空白而不是真正的视频内容被打码，所以拖拽/缩放马赛克时改画和"新建马赛克"同款的半透明占位框，
// 真正的打码效果在 mouseup 提交后由 renderPreview() 用干净的帧图像重新计算。
function drawOpPreview(ctx, op) {
  if (op.type === "mosaic") {
    ctx.save();
    ctx.fillStyle = "rgba(100,116,139,0.35)";
    ctx.fillRect(op.x, op.y, op.w, op.h);
    ctx.strokeStyle = "rgba(30,41,59,0.8)";
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(op.x, op.y, op.w, op.h);
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }
  ctx.save();
  drawOp(ctx, op);
  ctx.restore();
}

// ---------- 标注：选中 / 移动 / 缩放 ----------
// 设计：复用已有的"浏览"工具位（data-tool="none"）作为选择工具。
// 点击命中某个标注的包围盒即选中；拖动选中标注的主体来移动；拖角点/端点手柄来缩放；Delete 删除。
// 手柄在屏幕上保持恒定大小（按 previewScale 反向换算到帧像素坐标系）。

function textMetricsFor(op) {
  overlayCtx.save();
  overlayCtx.font = `${op.fontSize}px sans-serif`;
  const w = overlayCtx.measureText(op.text || "").width;
  overlayCtx.restore();
  return w || 1;
}

// 标注的包围盒（帧像素坐标），用于选中判定与绘制虚线选中框
function opBounds(op) {
  const lw = op.lineWidth || 1;
  if (op.type === "rect") {
    const pad = lw / 2 + 3;
    return { x: op.x - pad, y: op.y - pad, w: op.w + pad * 2, h: op.h + pad * 2 };
  }
  if (op.type === "mosaic") {
    return { x: op.x - 2, y: op.y - 2, w: op.w + 4, h: op.h + 4 };
  }
  if (op.type === "arrow") {
    const pad = Math.max(lw * 2, 10);
    const x = Math.min(op.x1, op.x2) - pad;
    const y = Math.min(op.y1, op.y2) - pad;
    return { x, y, w: Math.abs(op.x2 - op.x1) + pad * 2, h: Math.abs(op.y2 - op.y1) + pad * 2 };
  }
  if (op.type === "text") {
    const w = textMetricsFor(op);
    const pad = 4;
    return { x: op.x - pad, y: op.y - op.fontSize - pad, w: w + pad * 2, h: op.fontSize * 1.35 + pad * 2 };
  }
  if (op.type === "pen") {
    const pts = op.points || [];
    if (!pts.length) return { x: 0, y: 0, w: 0, h: 0 };
    let minX = pts[0].x, maxX = pts[0].x, minY = pts[0].y, maxY = pts[0].y;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const pad = lw / 2 + 4;
    return { x: minX - pad, y: minY - pad, w: Math.max(1, maxX - minX) + pad * 2, h: Math.max(1, maxY - minY) + pad * 2 };
  }
  return { x: 0, y: 0, w: 0, h: 0 };
}

function pointInBounds(b, x, y) {
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

// 每种类型的缩放手柄位置（帧像素坐标）
function opHandles(op) {
  if (op.type === "rect" || op.type === "mosaic") {
    const x0 = op.x, y0 = op.y, x1 = op.x + op.w, y1 = op.y + op.h;
    return [
      { name: "nw", x: x0, y: y0 },
      { name: "ne", x: x1, y: y0 },
      { name: "sw", x: x0, y: y1 },
      { name: "se", x: x1, y: y1 },
    ];
  }
  if (op.type === "arrow") {
    return [
      { name: "p1", x: op.x1, y: op.y1 },
      { name: "p2", x: op.x2, y: op.y2 },
    ];
  }
  if (op.type === "text") {
    return [{ name: "scale", x: op.x + textMetricsFor(op), y: op.y - op.fontSize / 2 }];
  }
  if (op.type === "pen") {
    const b = opBounds(op);
    return [
      { name: "nw", x: b.x, y: b.y },
      { name: "ne", x: b.x + b.w, y: b.y },
      { name: "sw", x: b.x, y: b.y + b.h },
      { name: "se", x: b.x + b.w, y: b.y + b.h },
    ];
  }
  return [];
}

// 命中容差按屏幕像素恒定（不随缩放变化），换算回帧像素坐标
function handleHitRadius() {
  return 9 / Math.max(0.05, previewScale);
}

function handleAt(op, x, y) {
  const r = handleHitRadius();
  for (const h of opHandles(op)) {
    if (Math.abs(x - h.x) <= r && Math.abs(y - h.y) <= r) return h.name;
  }
  return null;
}

// 当前帧可见的标注下标（含 frameId===null 的全局标注），按绘制顺序（z-order）
function visibleOpIndices() {
  const frame = frames[currentIdx];
  if (!frame) return [];
  const result = [];
  ops.forEach((op, i) => {
    if (op.frameId === null || op.frameId === frame.id) result.push(i);
  });
  return result;
}

// 从最后绘制（最上层）的标注开始命中测试
function hitTestOp(x, y) {
  const indices = visibleOpIndices();
  for (let k = indices.length - 1; k >= 0; k--) {
    const i = indices[k];
    if (pointInBounds(opBounds(ops[i]), x, y)) return i;
  }
  return -1;
}

function cursorForHandle(type, handle) {
  if (type === "arrow") return "crosshair";
  if (type === "text") return "ew-resize";
  if (handle === "nw" || handle === "se") return "nwse-resize";
  if (handle === "ne" || handle === "sw") return "nesw-resize";
  return "move";
}

// 选中框 + 手柄的绘制（蓝色虚线包围盒 + 实心小方块），粗细/手柄大小按 previewScale 反算保持屏幕恒定
function drawSelectionChrome(op) {
  const b = opBounds(op);
  overlayCtx.save();
  overlayCtx.strokeStyle = "#2563eb";
  overlayCtx.lineWidth = Math.max(1, 1.5 / previewScale);
  overlayCtx.setLineDash([6 / previewScale, 4 / previewScale]);
  overlayCtx.strokeRect(b.x, b.y, b.w, b.h);
  overlayCtx.setLineDash([]);
  overlayCtx.fillStyle = "#2563eb";
  const hsz = 8 / previewScale;
  for (const h of opHandles(op)) {
    overlayCtx.fillRect(h.x - hsz / 2, h.y - hsz / 2, hsz, hsz);
  }
  overlayCtx.restore();
}

// 非拖拽状态下（比如切帧、撤销后）重绘当前选中框；标注不在本帧时自动不显示
function drawSelectionOverlay() {
  if (selectedOpIndex < 0 || !ops[selectedOpIndex]) return;
  const op = ops[selectedOpIndex];
  const frame = frames[currentIdx];
  if (!frame || (op.frameId !== null && op.frameId !== frame.id)) return;
  drawSelectionChrome(op);
}

// 拖拽中的实时 overlay：被拖的标注（含马赛克占位框）+ 选中框，都画在透明的 overlay 层
function drawDraggingOverlay() {
  overlayCtx.clearRect(0, 0, frameW, frameH);
  if (!dragWorkingOp) return;
  drawOpPreview(overlayCtx, dragWorkingOp);
  drawSelectionChrome(dragWorkingOp);
}

// 把该标注从"已提交"画面里摘掉（previewCtx 重新解码当前帧 + 画其余标注），
// 后续拖拽只需同步更新 overlay，不必每一帧都重新解码，兼顾实时反馈与性能。
// decode 是异步的：如果在它完成前这次拖拽/编辑已经结束（dragMode 被清空或换成了别的标注），
// 就直接丢弃这次结果，避免用过期画面覆盖掉 finishOpDrag() 已经提交的正确状态。
async function renderBaseWithoutSelected(opIndex) {
  const frame = frames[currentIdx];
  if (!frame) return;
  try {
    const { image } = await decoder.decode({ frameIndex: frame.origIndex });
    if (!dragMode || dragOpIndex !== opIndex) {
      image.close();
      return;
    }
    previewCtx.clearRect(0, 0, frameW, frameH);
    previewCtx.drawImage(image, -cropOffsetX, -cropOffsetY, origFrameW, origFrameH);
    image.close();
  } catch (err) {
    // 解码失败就沿用当前画面，不中断拖拽
  }
  if (!dragMode || dragOpIndex !== opIndex) return;
  drawOpsExcept(previewCtx, frame.id, opIndex);
  drawDraggingOverlay();
}

function beginOpDrag(opIndex, mode, handle, pos) {
  dragMode = mode;
  dragHandle = handle;
  dragAnchor = pos;
  dragOpIndex = opIndex;
  dragOrigOp = structuredClone(ops[opIndex]);
  dragWorkingOp = structuredClone(ops[opIndex]);
  dragMoved = false;
  selectedOpIndex = opIndex;
  renderBaseWithoutSelected(opIndex);
}

// 哪些标注类型支持改颜色 / 线宽（马赛克两者都不支持；文字支持颜色、字号走缩放手柄、不支持线宽）
function opSupportsColor(op) {
  return op.type === "rect" || op.type === "arrow" || op.type === "pen" || op.type === "text";
}
function opSupportsLineWidth(op) {
  return op.type === "rect" || op.type === "arrow" || op.type === "pen";
}

// 右侧工具栏（颜色 / 线宽 / 全部帧）跟选中的标注双向同步：选中什么就显示它的真实属性，
// 不支持的属性对应控件置灰；没有选中任何标注时控件代表"下一个新标注"要用的参数，照常可用。
function syncToolbarToSelectedOp() {
  const op = selectedOpIndex >= 0 ? ops[selectedOpIndex] : null;
  if (!op) {
    colorPicker.disabled = false;
    widthSlider.disabled = false;
    return;
  }
  const supportsColor = opSupportsColor(op);
  const supportsWidth = opSupportsLineWidth(op);
  colorPicker.disabled = !supportsColor;
  widthSlider.disabled = !supportsWidth;
  if (supportsColor && op.color) colorPicker.value = op.color;
  if (supportsWidth && op.lineWidth) {
    widthSlider.value = op.lineWidth;
    widthValue.textContent = String(op.lineWidth);
  }
  applyAllFrames.checked = op.frameId === null;
}

// 颜色/线宽滑块拖动时的"虚拟拖拽"：复用 dragMode/dragWorkingOp 这套机制，
// 只摘除一次该标注重新渲染背景，后续每次 input 只更新 overlay 上的实时预览，不重复 decode。
function beginPropertyEdit(opIndex) {
  if (dragMode && dragMode !== "edit") return; // 已有鼠标移动/缩放在进行中，不要打断
  if (dragMode === "edit" && dragOpIndex === opIndex) return; // 已经在编辑同一个标注，不重复初始化
  dragMode = "edit";
  dragHandle = null;
  dragAnchor = null;
  dragOpIndex = opIndex;
  dragOrigOp = structuredClone(ops[opIndex]);
  dragWorkingOp = structuredClone(ops[opIndex]);
  dragMoved = false;
  renderBaseWithoutSelected(opIndex);
}

function translateOp(orig, dx, dy) {
  const op = structuredClone(orig);
  if (op.type === "rect" || op.type === "mosaic" || op.type === "text") {
    op.x += dx;
    op.y += dy;
  } else if (op.type === "arrow") {
    op.x1 += dx;
    op.y1 += dy;
    op.x2 += dx;
    op.y2 += dy;
  } else if (op.type === "pen") {
    op.points = (op.points || []).map((p) => ({ x: p.x + dx, y: p.y + dy }));
  }
  return op;
}

function resizeOp(orig, handle, dx, dy) {
  const op = structuredClone(orig);
  const MIN_SIZE = 4;

  if (op.type === "rect" || op.type === "mosaic") {
    let x = orig.x, y = orig.y, x2 = orig.x + orig.w, y2 = orig.y + orig.h;
    if (handle.includes("w")) x += dx;
    if (handle.includes("e")) x2 += dx;
    if (handle.includes("n")) y += dy;
    if (handle.includes("s")) y2 += dy;
    op.x = Math.min(x, x2 - MIN_SIZE);
    op.y = Math.min(y, y2 - MIN_SIZE);
    op.w = Math.max(MIN_SIZE, x2 - op.x);
    op.h = Math.max(MIN_SIZE, y2 - op.y);
    return op;
  }

  if (op.type === "arrow") {
    if (handle === "p1") {
      op.x1 = orig.x1 + dx;
      op.y1 = orig.y1 + dy;
    } else if (handle === "p2") {
      op.x2 = orig.x2 + dx;
      op.y2 = orig.y2 + dy;
    }
    return op;
  }

  if (op.type === "text") {
    // 唯一手柄在文字右侧，按水平拖动距离相对原宽度的比例缩放字号
    const w = textMetricsFor(orig);
    const scale = Math.max(0.2, Math.min(6, (w + dx) / w));
    op.fontSize = Math.max(8, Math.min(300, Math.round(orig.fontSize * scale)));
    return op;
  }

  if (op.type === "pen") {
    const b = opBounds(orig);
    if (b.w < 1 || b.h < 1) return op;
    let x = b.x, y = b.y, x2 = b.x + b.w, y2 = b.y + b.h;
    if (handle.includes("w")) x += dx;
    if (handle.includes("e")) x2 += dx;
    if (handle.includes("n")) y += dy;
    if (handle.includes("s")) y2 += dy;
    const newW = Math.max(MIN_SIZE, x2 - x);
    const newH = Math.max(MIN_SIZE, y2 - y);
    // 以未拖动的对角为锚点，缩放原始点集（和线宽）
    const anchorX = handle.includes("w") ? b.x + b.w : b.x;
    const anchorY = handle.includes("n") ? b.y + b.h : b.y;
    const sx = b.w > 0 ? newW / b.w : 1;
    const sy = b.h > 0 ? newH / b.h : 1;
    op.points = (orig.points || []).map((p) => ({
      x: anchorX + (p.x - anchorX) * sx,
      y: anchorY + (p.y - anchorY) * sy,
    }));
    op.lineWidth = Math.max(1, Math.round((orig.lineWidth || 1) * Math.min(sx, sy)));
    return op;
  }

  return op;
}

function updateOpDrag(pos) {
  if (!dragWorkingOp || !dragOrigOp) return;
  const dx = pos.x - dragAnchor.x;
  const dy = pos.y - dragAnchor.y;
  if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) dragMoved = true;

  dragWorkingOp = dragMode === "resize" ? resizeOp(dragOrigOp, dragHandle, dx, dy) : translateOp(dragOrigOp, dx, dy);
  drawDraggingOverlay();
}

function finishOpDrag() {
  const idx = dragOpIndex;
  const finalOp = dragWorkingOp;
  const moved = dragMoved;
  dragMode = null;
  dragHandle = null;
  dragAnchor = null;
  dragOpIndex = -1;
  dragOrigOp = null;
  dragWorkingOp = null;
  dragMoved = false;

  if (moved && idx >= 0 && finalOp) {
    pushOpsSnapshot(); // 此时 ops[idx] 还是修改前的状态，先快照、再写回最终结果，确保能撤销
    ops[idx] = finalOp;
    scheduleEstimate();
  }
  renderPreview(); // 用真实状态重新渲染（含选中框），不管这次是否真的移动过
}

function deleteSelectedOp() {
  if (exporting || selectedOpIndex < 0 || !ops[selectedOpIndex]) return;
  pushOpsSnapshot();
  ops.splice(selectedOpIndex, 1);
  selectedOpIndex = -1;
  renderPreview();
  scheduleEstimate();
  setPanelStatus(t("gifEditor.opDeleted"));
}

// 鼠标悬停（未拖拽时）的光标反馈：在手柄上显示对应缩放光标，在标注主体上显示移动光标
function updateSelectCursor(e) {
  if (!decoder || !frames.length) return;
  const pos = getPos(e);
  if (selectedOpIndex >= 0 && ops[selectedOpIndex]) {
    const op = ops[selectedOpIndex];
    const frame = frames[currentIdx];
    const visible = frame && (op.frameId === null || op.frameId === frame.id);
    if (visible) {
      const handle = handleAt(op, pos.x, pos.y);
      if (handle) {
        overlayCanvas.style.cursor = cursorForHandle(op.type, handle);
        return;
      }
      if (pointInBounds(opBounds(op), pos.x, pos.y)) {
        overlayCanvas.style.cursor = "move";
        return;
      }
    }
  }
  overlayCanvas.style.cursor = hitTestOp(pos.x, pos.y) >= 0 ? "pointer" : "default";
}

// 选择工具下的 mousedown：优先命中已选中标注的手柄（缩放）/ 主体（移动），否则重新命中测试选新标注，都不中则取消选中
function handleSelectMouseDown(e) {
  if (!decoder || frames.length === 0) return;
  const pos = getPos(e);
  stopPlayback();
  commitPendingText();

  if (selectedOpIndex >= 0 && ops[selectedOpIndex]) {
    const op = ops[selectedOpIndex];
    const frame = frames[currentIdx];
    const visible = frame && (op.frameId === null || op.frameId === frame.id);
    if (visible) {
      const handle = handleAt(op, pos.x, pos.y);
      if (handle) {
        e.preventDefault();
        beginOpDrag(selectedOpIndex, "resize", handle, pos);
        return;
      }
      if (pointInBounds(opBounds(op), pos.x, pos.y)) {
        e.preventDefault();
        beginOpDrag(selectedOpIndex, "move", null, pos);
        return;
      }
    }
  }

  const hit = hitTestOp(pos.x, pos.y);
  if (hit >= 0) {
    e.preventDefault();
    beginOpDrag(hit, "move", null, pos);
    return;
  }

  if (selectedOpIndex >= 0) {
    selectedOpIndex = -1;
    overlayCtx.clearRect(0, 0, frameW, frameH);
    syncToolbarToSelectedOp();
  }
}

// ---------- 标注：撤销 / 重做 ----------
function updateUndoButtons() {
  undoBtn.disabled = undoStack.length === 0;
  redoBtn.disabled = redoStack.length === 0;
}

// 导出（重新编码 GIF/WebM）期间，会修改 ops/frames 的操作必须锁住，
// 否则导出进行到一半时数据被改掉，会产出前后帧不一致的文件。
// 除了禁用按钮，关键入口函数内部也加 exporting 判断兜底（Delete 快捷键等会绕过按钮 disabled 状态直接调用）。
function setExportGuardLocked(locked) {
  document.querySelectorAll(".tool-btn").forEach((b) => (b.disabled = locked));
  clearOpsBtn.disabled = locked;
  deleteFramesBtn.disabled = locked;
  trimFramesBtn.disabled = locked;
  resetFramesBtn.disabled = locked;
  playBtn.disabled = locked;
  applyAllFrames.disabled = locked;
  if (locked) {
    undoBtn.disabled = true;
    redoBtn.disabled = true;
    colorPicker.disabled = true;
    widthSlider.disabled = true;
  } else {
    updateUndoButtons();
    syncToolbarToSelectedOp(); // 解锁后颜色/线宽是否可用要看当前选中的标注类型，而不是一律启用
  }
}

// 快照不仅存 ops，还带上当前帧尺寸 / 裁剪偏移——这样裁剪本身也能被 Ctrl+Z 撤销，
// 和"ops 数组整体替换"是同一套机制，不需要给裁剪单独维护一条撤销栈。
function snapshotState() {
  return {
    ops: structuredClone(ops),
    frameW,
    frameH,
    cropOffsetX,
    cropOffsetY,
  };
}

function restoreState(snap) {
  ops = snap.ops;
  frameW = snap.frameW;
  frameH = snap.frameH;
  cropOffsetX = snap.cropOffsetX;
  cropOffsetY = snap.cropOffsetY;
  previewCanvas.width = frameW;
  previewCanvas.height = frameH;
  overlayCanvas.width = frameW;
  overlayCanvas.height = frameH;
}

function pushOpsSnapshot() {
  undoStack.push(snapshotState());
  if (undoStack.length > MAX_OPS_UNDO) undoStack.shift();
  redoStack = [];
  updateUndoButtons();
}

undoBtn.addEventListener("click", () => {
  if (exporting || !undoStack.length || cropCtl.isOpen()) return;
  stopPlayback();
  commitPendingText();
  redoStack.push(snapshotState());
  restoreState(undoStack.pop());
  selectedOpIndex = -1; // ops 数组整体被替换，旧下标可能已失效
  updateUndoButtons();
  refreshSizePresetLabels();
  zoomMode = "fit";
  layoutPreview();
  renderPreview();
  scheduleEstimate();
});

redoBtn.addEventListener("click", () => {
  if (exporting || !redoStack.length || cropCtl.isOpen()) return;
  stopPlayback();
  commitPendingText();
  undoStack.push(snapshotState());
  restoreState(redoStack.pop());
  selectedOpIndex = -1;
  updateUndoButtons();
  refreshSizePresetLabels();
  zoomMode = "fit";
  layoutPreview();
  renderPreview();
  scheduleEstimate();
});

clearOpsBtn.addEventListener("click", () => {
  if (exporting || cropCtl.isOpen()) return;
  if (!ops.length) {
    setPanelStatus(t("gifEditor.noOps"));
    return;
  }
  stopPlayback();
  commitPendingText();
  pushOpsSnapshot();
  ops = [];
  selectedOpIndex = -1;
  renderPreview();
  scheduleEstimate();
  setPanelStatus(t("gifEditor.opsCleared"));
});

// ---------- 标注：文字输入 ----------
let pendingTextPos = null;

function textFontSize() {
  return Math.max(16, Number(widthSlider.value) * 4 + 12);
}

function openTextInput(x, y) {
  pendingTextPos = { x, y };
  textInput.value = "";
  textInput.style.left = `${x}px`;
  textInput.style.top = `${y - 12}px`;
  textInput.style.color = colorPicker.value;
  textInput.style.fontSize = `${textFontSize()}px`;
  textInput.classList.remove("hidden");
  textInput.focus();
}

function commitPendingText() {
  if (!pendingTextPos || textInput.classList.contains("hidden")) return;
  const text = textInput.value.trim();
  textInput.classList.add("hidden");
  if (text && frames[currentIdx]) {
    pushOpsSnapshot();
    ops.push({
      type: "text",
      text,
      x: pendingTextPos.x,
      y: pendingTextPos.y,
      fontSize: textFontSize(),
      color: colorPicker.value,
      frameId: applyAllFrames.checked ? null : frames[currentIdx].id,
    });
    renderPreview();
    scheduleEstimate();
  }
  pendingTextPos = null;
}

textInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    commitPendingText();
  } else if (e.key === "Escape") {
    textInput.classList.add("hidden");
    pendingTextPos = null;
  }
});
textInput.addEventListener("blur", commitPendingText);

// ---------- 标注：指针交互 ----------
let drawing = false;
let startX = 0;
let startY = 0;
let penPoints = [];
let penColor = "#ef4444";
let penWidth = 4;

function getPos(e) {
  // overlayCanvas 的 CSS 尺寸被 transform 缩放过，换算回 GIF 原始像素坐标
  const r = overlayCanvas.getBoundingClientRect();
  const sx = r.width ? frameW / r.width : 1;
  const sy = r.height ? frameH / r.height : 1;
  return { x: (e.clientX - r.left) * sx, y: (e.clientY - r.top) * sy };
}

function currentFrameId() {
  if (applyAllFrames.checked) return null;
  return frames[currentIdx] ? frames[currentIdx].id : null;
}

overlayCanvas.addEventListener("mousedown", (e) => {
  if (exporting || !decoder || frames.length === 0) return;
  if (currentTool === "none") {
    handleSelectMouseDown(e);
    return;
  }
  e.preventDefault();
  stopPlayback();
  commitPendingText();
  const pos = getPos(e);

  if (currentTool === "text") {
    openTextInput(pos.x, pos.y);
    return;
  }

  drawing = true;
  startX = pos.x;
  startY = pos.y;

  if (currentTool === "pen") {
    penPoints = [pos];
    penColor = colorPicker.value;
    penWidth = Number(widthSlider.value);
    overlayCtx.strokeStyle = penColor;
    overlayCtx.fillStyle = penColor;
    overlayCtx.lineWidth = penWidth;
    overlayCtx.lineCap = "round";
    overlayCtx.lineJoin = "round";
    overlayCtx.beginPath();
    overlayCtx.moveTo(pos.x, pos.y);
  }
});

// 移动/缩放已有标注时，鼠标很容易拖到画布边界外（尤其手柄本来就贴着画面边缘）；
// mousemove 绑在 window 上保证拖拽不会因为指针短暂离开 overlayCanvas 的 DOM 范围而失去跟踪
// （mouseup 本来就绑在 window 上，这里保持一致）。overlayCanvas 自己的 mousemove 仍保留同一逻辑，
// 指针还在画布内时会重复调用一次 updateOpDrag，但因为每次都是基于拖拽起点的全量重算，重复调用是幂等的。
window.addEventListener("mousemove", (e) => {
  if (dragMode) updateOpDrag(getPos(e));
});

overlayCanvas.addEventListener("mousemove", (e) => {
  if (dragMode) {
    updateOpDrag(getPos(e));
    return;
  }
  if (currentTool === "none") {
    if (!exporting) updateSelectCursor(e);
    return;
  }
  if (!drawing) return;
  const pos = getPos(e);

  if (currentTool === "pen") {
    overlayCtx.lineTo(pos.x, pos.y);
    overlayCtx.stroke();
    penPoints.push(pos);
    return;
  }

  overlayCtx.clearRect(0, 0, frameW, frameH);
  const color = colorPicker.value;
  const lw = Number(widthSlider.value);
  const x = Math.min(startX, pos.x);
  const y = Math.min(startY, pos.y);
  const w = Math.abs(pos.x - startX);
  const h = Math.abs(pos.y - startY);

  if (currentTool === "rect") {
    overlayCtx.strokeStyle = color;
    overlayCtx.lineWidth = lw;
    overlayCtx.strokeRect(x, y, w, h);
  } else if (currentTool === "arrow") {
    drawArrowOn(overlayCtx, startX, startY, pos.x, pos.y, color, lw);
  } else if (currentTool === "mosaic") {
    overlayCtx.fillStyle = "rgba(100,116,139,0.35)";
    overlayCtx.fillRect(x, y, w, h);
    overlayCtx.strokeStyle = "rgba(30,41,59,0.8)";
    overlayCtx.setLineDash([4, 3]);
    overlayCtx.strokeRect(x, y, w, h);
    overlayCtx.setLineDash([]);
  }
});

window.addEventListener("mouseup", (e) => {
  if (dragMode) {
    finishOpDrag();
    return;
  }
  if (!drawing) return;
  drawing = false;
  const pos = getPos(e);
  const color = colorPicker.value;
  const lw = Number(widthSlider.value);
  const frameId = currentFrameId();

  if (currentTool === "pen") {
    const pts = penPoints.slice();
    overlayCtx.clearRect(0, 0, frameW, frameH);
    penPoints = [];
    if (pts.length > 0) {
      pushOpsSnapshot();
      ops.push({ type: "pen", points: pts, color: penColor, lineWidth: penWidth, frameId });
      renderPreview();
      scheduleEstimate();
    }
    return;
  }

  overlayCtx.clearRect(0, 0, frameW, frameH);
  const w = Math.abs(pos.x - startX);
  const h = Math.abs(pos.y - startY);

  if (currentTool === "rect") {
    if (w < 2 && h < 2) return;
    pushOpsSnapshot();
    ops.push({
      type: "rect",
      x: Math.min(startX, pos.x),
      y: Math.min(startY, pos.y),
      w,
      h,
      color,
      lineWidth: lw,
      frameId,
    });
  } else if (currentTool === "arrow") {
    if (w < 3 && h < 3) return;
    pushOpsSnapshot();
    ops.push({
      type: "arrow",
      x1: startX,
      y1: startY,
      x2: pos.x,
      y2: pos.y,
      color,
      lineWidth: lw,
      frameId,
    });
  } else if (currentTool === "mosaic") {
    if (w < 2 || h < 2) return;
    pushOpsSnapshot();
    ops.push({
      type: "mosaic",
      x: Math.min(startX, pos.x),
      y: Math.min(startY, pos.y),
      w,
      h,
      blockSize: 12,
      frameId,
    });
  } else {
    return;
  }
  renderPreview();
  scheduleEstimate();
});

// ---------- 时间轴 ----------
function buildStrip() {
  framesStrip.innerHTML = "";
  frames.forEach((f, i) => {
    const item = document.createElement("button");
    item.type = "button";
    item.className = "frame-item";
    item.title = t("gifEditor.frameTitle", { i: i + 1, d: (f.delay / 1000).toFixed(2), o: f.origIndex + 1 });

    const img = document.createElement("img");
    img.src = f.thumb;
    img.alt = "";
    img.draggable = false;

    const no = document.createElement("span");
    no.className = "frame-no";
    no.textContent = String(i + 1);

    const dur = document.createElement("span");
    dur.className = "frame-dur";
    dur.textContent = `${(f.delay / 1000).toFixed(2)}s`;

    item.append(img, no, dur);
    item.addEventListener("click", (e) => onFrameClick(i, e));
    framesStrip.appendChild(item);
  });
  refreshStripClasses();
  updatePlayheadUI();
}

function refreshStripClasses() {
  const children = framesStrip.children;
  for (let i = 0; i < children.length; i++) {
    children[i].classList.toggle("current", i === currentIdx);
    children[i].classList.toggle("selected", selected.has(i));
  }
}

function updatePlayheadUI() {
  if (frames.length === 0) {
    timeLabel.textContent = "0.00s / 0.00s";
    frameLabel.textContent = t("gifEditor.frameZero");
    return;
  }
  let before = 0;
  for (let i = 0; i < currentIdx; i++) before += frames[i].delay;
  const total = totalDuration(frames);
  timeLabel.textContent = `${(before / 1000).toFixed(2)}s / ${(total / 1000).toFixed(2)}s`;
  frameLabel.textContent = t("gifEditor.frameLabel", { cur: currentIdx + 1, total: frames.length });
  const cur = framesStrip.children[currentIdx];
  if (cur && cur.scrollIntoView) {
    cur.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
}

function onFrameClick(i, e) {
  stopPlayback();
  commitPendingText();
  if (e.shiftKey && selectionAnchor >= 0) {
    const a = Math.min(selectionAnchor, i);
    const b = Math.max(selectionAnchor, i);
    selected.clear();
    for (let k = a; k <= b; k++) selected.add(k);
  } else if (e.ctrlKey || e.metaKey) {
    if (selected.has(i)) selected.delete(i);
    else selected.add(i);
    selectionAnchor = i;
  } else {
    selected.clear();
    selected.add(i);
    selectionAnchor = i;
  }
  currentIdx = i;
  refreshStripClasses();
  renderPreview();
}

function deleteSelectedFrames() {
  if (exporting || cropCtl.isOpen()) return;
  stopPlayback();
  commitPendingText();
  const sel = [...selected].sort((a, b) => a - b);
  if (!sel.length) {
    setPanelStatus(t("gifEditor.needSelectDelete"), "error");
    return;
  }
  if (sel.length >= frames.length) {
    setPanelStatus(t("gifEditor.keepOne"), "error");
    return;
  }
  const set = new Set(sel);
  frames = frames.filter((_, i) => !set.has(i));
  selected.clear();
  selectionAnchor = -1;
  currentIdx = Math.min(currentIdx, frames.length - 1);
  buildStrip();
  updateOutputInfo();
  scheduleEstimate();
  renderPreview();
  setPanelStatus(t("gifEditor.framesDeleted", { n: sel.length, left: frames.length }));
}

function trimToSelectedFrames() {
  if (exporting || cropCtl.isOpen()) return;
  stopPlayback();
  commitPendingText();
  const sel = [...selected].sort((a, b) => a - b);
  if (!sel.length) {
    setPanelStatus(t("gifEditor.needSelectKeep"), "error");
    return;
  }
  if (sel.length === frames.length) {
    setPanelStatus(t("gifEditor.allSelected"), "error");
    return;
  }
  const set = new Set(sel);
  frames = frames.filter((_, i) => set.has(i));
  selected.clear();
  selected.add(0);
  selectionAnchor = 0;
  currentIdx = 0;
  buildStrip();
  updateOutputInfo();
  scheduleEstimate();
  renderPreview();
  setPanelStatus(t("gifEditor.framesTrimmed", { n: frames.length }));
}

function resetFrames() {
  if (exporting || cropCtl.isOpen()) return;
  stopPlayback();
  commitPendingText();
  frames = allFrames.map((f) => ({ ...f }));
  selected.clear();
  selected.add(0);
  selectionAnchor = 0;
  currentIdx = 0;
  buildStrip();
  updateOutputInfo();
  scheduleEstimate();
  renderPreview();
  setPanelStatus(t("gifEditor.framesRestored", { n: frames.length }));
}

deleteFramesBtn.addEventListener("click", deleteSelectedFrames);
trimFramesBtn.addEventListener("click", trimToSelectedFrames);
resetFramesBtn.addEventListener("click", resetFrames);

// ---------- 播放预览 ----------
function startPlayback() {
  if (frames.length <= 1 || playing) return;
  playing = true;
  playBtn.textContent = t("gifEditor.pause");
  playBtn.dataset.icon = "pause";
  const tick = async () => {
    if (!playing) return;
    currentIdx = (currentIdx + 1) % frames.length;
    await renderPreview();
    if (!playing) return;
    playTimer = setTimeout(tick, frames[currentIdx].delay);
  };
  playTimer = setTimeout(tick, frames[currentIdx].delay);
}

function stopPlayback() {
  if (!playing) return;
  playing = false;
  if (playTimer) {
    clearTimeout(playTimer);
    playTimer = null;
  }
  playBtn.textContent = t("gifEditor.play");
  playBtn.dataset.icon = "play";
}

playBtn.addEventListener("click", () => {
  if (playing) stopPlayback();
  else startPlayback();
});

// ---------- 导出设置面板 ----------
function syncFormatFields() {
  const isGif = formatSelect.value === "gif";
  colorsField.style.display = isGif ? "" : "none";
  loopField.style.display = isGif ? "" : "none";
  updateOutputInfo();
  scheduleEstimate();
}

// 只做计算，不回写输入框（避免用户输入 "1" 准备打 "1280" 时被中途改写）；回写只在导出前做一次
function readOutSize() {
  let w = Math.round(Number(widthInput.value));
  let h = Math.round(Number(heightInput.value));
  if (!isFinite(w) || w < 8) w = frameW;
  if (!isFinite(h) || h < 8) h = frameH;
  w = Math.min(4096, Math.max(8, w));
  h = Math.min(4096, Math.max(8, h));
  return { w, h };
}

function normalizeSizeInputs() {
  const { w, h } = readOutSize();
  widthInput.value = w;
  heightInput.value = h;
  return { w, h };
}

function updateOutputInfo() {
  if (!frameW || !frames.length) return;
  const { w, h } = readOutSize();
  const format = formatSelect.value;
  const curDur = totalDuration(frames) / 1000;
  const origDur = allFrames.length ? totalDuration(allFrames) / 1000 : 0;
  const fpsText = fpsSelect.value === "0" ? t("gifEditor.fpsKeep") : `${fpsSelect.value}fps`;
  const colorsPart = format === "gif" ? t("gifEditor.outputExportColors", { n: colorSelect.value }) : "";
  const lines = [
    t("gifEditor.outputOriginal", { w: frameW, h: frameH, n: allFrames.length, dur: origDur.toFixed(2) }),
    t("gifEditor.outputTimeline", { n: frames.length, dur: curDur.toFixed(2) }),
    t("gifEditor.outputExport", { format: format === "gif" ? "GIF" : "WebM", w, h, fps: fpsText, colors: colorsPart }),
  ];
  outputInfo.innerHTML = lines.join("<br>");
}

formatSelect.addEventListener("change", syncFormatFields);
fpsSelect.addEventListener("change", () => {
  updateOutputInfo();
  scheduleEstimate();
});
colorSelect.addEventListener("change", () => {
  updateOutputInfo();
  scheduleEstimate();
});
loopSelect.addEventListener("change", () => {
  updateOutputInfo();
  scheduleEstimate();
});

// ---------- 尺寸挡位 ----------
// 挡位是"快捷填充"：选中后把结果写进宽/高输入框（用户仍可在此基础上手动微调，微调后自动切换到"自定义"）。
function scaleToWidth(w, h, targetW) {
  const tw = Math.max(8, Math.min(w, targetW)); // 不超过原宽，避免把小于挡位的图放大发糊
  return [tw, Math.max(8, Math.round((tw * h) / w))];
}

const SIZE_PRESETS = {
  original: (w, h) => [w, h],
  pct75: (w, h) => [Math.max(8, Math.round(w * 0.75)), Math.max(8, Math.round(h * 0.75))],
  pct50: (w, h) => [Math.max(8, Math.round(w * 0.5)), Math.max(8, Math.round(h * 0.5))],
  pct25: (w, h) => [Math.max(8, Math.round(w * 0.25)), Math.max(8, Math.round(h * 0.25))],
  w1280: (w, h) => scaleToWidth(w, h, 1280),
  w960: (w, h) => scaleToWidth(w, h, 960),
  w720: (w, h) => scaleToWidth(w, h, 720),
  w480: (w, h) => scaleToWidth(w, h, 480),
};

const SIZE_PRESET_LABEL_KEYS = {
  original: "gifEditor.sizeOriginal",
  w1280: "gifEditor.sizeW1280",
  w960: "gifEditor.sizeW960",
  w720: "gifEditor.sizeW720",
  w480: "gifEditor.sizeW480",
  custom: "preset.custom",
};

function sizePresetLabel(v) {
  if (v === "pct75" || v === "pct50" || v === "pct25") return v.slice(3) + "%";
  const key = SIZE_PRESET_LABEL_KEYS[v];
  return key ? t(key) : v;
}

// 载入 GIF 后在每个挡位文字后面标出实际会得到的像素尺寸，便于直接选
function refreshSizePresetLabels() {
  if (!frameW || !frameH) return;
  [...sizePreset.options].forEach((opt) => {
    const v = opt.value;
    const label = sizePresetLabel(v);
    if (v === "custom" || !SIZE_PRESETS[v]) {
      opt.textContent = label;
      return;
    }
    const [w, h] = SIZE_PRESETS[v](frameW, frameH);
    opt.textContent = `${label} → ${w}×${h}`;
  });
}

function applySizePreset(value) {
  if (!frameW || value === "custom") return;
  const fn = SIZE_PRESETS[value];
  if (!fn) return;
  const [w, h] = fn(frameW, frameH);
  widthInput.value = w;
  heightInput.value = h;
  updateOutputInfo();
  scheduleEstimate();
}

sizePreset.addEventListener("change", () => applySizePreset(sizePreset.value));

widthInput.addEventListener("input", () => {
  sizePreset.value = "custom";
  if (lockAspect.checked && frameW) {
    const w = Number(widthInput.value);
    if (w > 0) heightInput.value = Math.max(1, Math.round((w * frameH) / frameW));
  }
  updateOutputInfo();
  scheduleEstimate();
});
heightInput.addEventListener("input", () => {
  sizePreset.value = "custom";
  if (lockAspect.checked && frameH) {
    const h = Number(heightInput.value);
    if (h > 0) widthInput.value = Math.max(1, Math.round((h * frameW) / frameH));
  }
  updateOutputInfo();
  scheduleEstimate();
});
lockAspect.addEventListener("change", () => {
  if (lockAspect.checked) {
    const w = Number(widthInput.value);
    if (w > 0) heightInput.value = Math.max(1, Math.round((w * frameH) / frameW));
  }
  updateOutputInfo();
  scheduleEstimate();
});

// ---------- 实时文件大小预测 ----------
// GIF：均匀抽最多 3 帧，用与导出完全相同的参数（尺寸 / 颜色数 / 循环）真实编码一遍，
//      按"每帧平均字节 × 总帧数"外推，比纯公式靠谱得多；WebM：按原始 WebM 体积 × 面积比 × 时长比粗估。
// 所有设置变化、剪帧/删帧/恢复都会防抖（260ms）后重算。
function scheduleEstimate() {
  if (!decoder || !frames.length) return;
  clearTimeout(estimateTimer);
  if (exporting) return;
  if (sizePredict.dataset.hasValue !== "1") {
    sizePredict.innerHTML = t("gifEditor.predictCalculating");
  }
  estimateTimer = setTimeout(() => {
    estimateOutputSize().catch(() => {});
  }, 260);
}

async function estimateOutputSize() {
  if (!decoder || !frames.length || exporting) return;
  const token = ++estimateToken;
  const format = formatSelect.value;
  const { w: outW, h: outH } = readOutSize();
  const targetFps = Number(fpsSelect.value) || 0;
  const list = buildExportList(frames, targetFps);
  if (!list.length) return;

  let bytes = 0;
  let note = "";

  if (format === "webm") {
    const origDurMs = (pending && pending.durationMs) || totalDuration(allFrames) || 1;
    const origSize = (pending && pending.webmSize) || 0;
    const areaRatio = (outW * outH) / (frameW * frameH);
    const durRatio = Math.min(1.5, totalDuration(list) / origDurMs);
    bytes = origSize * areaRatio * durRatio;
    note = t("gifEditor.estimateRoughNote");
  } else {
    const colors = Number(colorSelect.value) || 128;
    const repeat = Number(loopSelect.value);
    const sampleCount = Math.min(list.length, 3);
    const picks = [];
    const seen = new Set();
    for (let i = 0; i < sampleCount; i++) {
      const idx = sampleCount === 1 ? 0 : Math.round((i * (list.length - 1)) / (sampleCount - 1));
      if (!seen.has(idx)) {
        seen.add(idx);
        picks.push(list[idx]);
      }
    }
    const sampleBytes = (await exportGif(picks, outW, outH, colors, repeat, () => {})).length;
    if (token !== estimateToken || exporting) return;
    bytes = (sampleBytes / picks.length) * list.length;
    note = t("gifEditor.estimateSampleNote", { p: picks.length, n: list.length });
  }

  if (token !== estimateToken || exporting) return;
  const big = bytes > sizeWarnMB * 1024 * 1024;
  sizePredict.dataset.hasValue = "1";
  sizePredict.classList.toggle("warn", big);
  sizePredict.innerHTML = `${t("gifEditor.predictValue", { size: formatBytes(bytes), big: big ? t("gifEditor.predictBig") : "" })}<span class="predict-note">${note}</span>`;
}

// ---------- 导出：帧抽稀（按目标帧率重新采样） ----------
function buildExportList(list, targetFps) {
  if (!targetFps) {
    return list.map((f) => ({ ...f, delay: Math.max(20, Math.round(f.delay / 10) * 10) }));
  }
  const frameMs = 1000 / targetFps;
  const out = [];
  let acc = 0;
  for (const f of list) {
    acc += f.delay;
    if (acc >= frameMs - 1) {
      out.push({ ...f, delay: Math.max(20, Math.round(acc / 10) * 10) });
      acc = 0;
    }
  }
  if (acc > 0) {
    if (out.length === 0) {
      out.push({ ...list[list.length - 1], delay: Math.max(20, Math.round(acc / 10) * 10) });
    } else {
      const add = Math.round(acc / 10) * 10;
      out[out.length - 1].delay = Math.max(20, out[out.length - 1].delay + add);
    }
  }
  return out;
}

// ---------- 导出：GIF（gifenc 重新编码） ----------
async function exportGif(list, outW, outH, colors, repeat, onProgress) {
  const comp = document.createElement("canvas");
  comp.width = frameW;
  comp.height = frameH;
  const compCtx = comp.getContext("2d", { willReadFrequently: true });

  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;
  const outCtx = out.getContext("2d", { willReadFrequently: true });

  const gif = GIFEncoder();
  let palette = null;
  let colorDepth = 8;

  for (let i = 0; i < list.length; i++) {
    // 1) 按原帧尺寸合成「帧画面 + 标注」
    await drawCompositedFrame(compCtx, list[i]);
    // 2) 缩放到目标尺寸
    outCtx.clearRect(0, 0, outW, outH);
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";
    outCtx.drawImage(comp, 0, 0, outW, outH);
    const { data } = outCtx.getImageData(0, 0, outW, outH);

    // 3) 全局调色板只在第一帧计算一次，后续帧复用（体积更小）
    if (!palette) {
      palette = quantize(data, colors);
      colorDepth = Math.max(2, Math.ceil(Math.log2(Math.max(2, palette.length))));
    }
    const index = applyPalette(data, palette);
    const opts = { delay: list[i].delay, colorDepth };
    if (i === 0) {
      opts.palette = palette;
      opts.repeat = repeat;
    }
    gif.writeFrame(index, outW, outH, opts);

    onProgress(i + 1, list.length);
    await new Promise((r) => setTimeout(r, 0));
  }

  gif.finish();
  return gif.bytes();
}

// ---------- 导出：WebM（canvas 实时逐帧录制） ----------
async function exportWebm(list, outW, outH, onProgress) {
  const comp = document.createElement("canvas");
  comp.width = frameW;
  comp.height = frameH;
  const compCtx = comp.getContext("2d", { willReadFrequently: true });

  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;
  const outCtx = out.getContext("2d");

  const stream = out.captureStream(0);
  const track = stream.getVideoTracks()[0];

  let mime = "video/webm;codecs=vp9";
  if (!MediaRecorder.isTypeSupported(mime)) mime = "video/webm;codecs=vp8";
  if (!MediaRecorder.isTypeSupported(mime)) mime = "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise((resolve) => {
    recorder.onstop = resolve;
  });
  recorder.start();

  for (let i = 0; i < list.length; i++) {
    await drawCompositedFrame(compCtx, list[i]);
    outCtx.clearRect(0, 0, outW, outH);
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";
    outCtx.drawImage(comp, 0, 0, outW, outH);
    if (track.requestFrame) track.requestFrame();
    onProgress(i + 1, list.length);
    await sleep(list[i].delay); // WebM 导出按实时时长逐帧录制
  }

  await sleep(60);
  recorder.stop();
  await stopped;
  try {
    track.stop();
  } catch (err) {
    /* 忽略 */
  }
  stream.getTracks().forEach((t) => t.stop());
  return new Blob(chunks, { type: "video/webm" });
}

// ---------- 导出入口 ----------
async function doDownload(url, filename) {
  await chrome.downloads.download({ url, filename, saveAs: false });
}

exportBtn.addEventListener("click", async () => {
  if (exporting || !decoder || frames.length === 0 || cropCtl.isOpen()) return;
  stopPlayback();
  commitPendingText();

  exporting = true;
  estimateToken++; // 让正在进行的体积估算结果失效，避免导出期间抢占解码/主线程
  clearTimeout(estimateTimer);
  exportBtn.disabled = true;
  exportBtn.textContent = t("gifEditor.exporting");
  setExportGuardLocked(true); // 导出期间锁住会修改 ops/frames 的操作，避免产出前后帧不一致的文件
  setProgress(0, 1);

  try {
    const format = formatSelect.value;
    const { w: outW, h: outH } = normalizeSizeInputs();
    const targetFps = Number(fpsSelect.value) || 0;
    const list = buildExportList(frames, targetFps);
    if (!list.length) throw new Error(t("gifEditor.noExportFrames"));

    const base = outName();

    if (format === "gif") {
      const colors = Number(colorSelect.value) || 128;
      const repeat = Number(loopSelect.value);
      const bytes = await exportGif(list, outW, outH, colors, repeat, (done, total) => {
        setProgress(done, total);
        setPanelStatus(t("gifEditor.exportGifProgress", { done, total }));
      });
      const blob = new Blob([bytes], { type: "image/gif" });
      const dataUrl = await blobToDataUrl(blob);
      const filename = `${base}.gif`;
      await doDownload(dataUrl, filename);
      setProgress(1, 1);
      setPanelStatus(t("gifEditor.exported", { w: outW, h: outH, size: formatBytes(blob.size), name: filename }), "ok");
    } else {
      const durSec = totalDuration(list) / 1000;
      const blob = await exportWebm(list, outW, outH, (done, total) => {
        setProgress(done, total);
        setPanelStatus(t("gifEditor.exportWebmProgress", { done, total, s: durSec.toFixed(1) }));
      });
      const dataUrl = await blobToDataUrl(blob);
      const filename = `${base}.webm`;
      await doDownload(dataUrl, filename);
      setProgress(1, 1);
      setPanelStatus(t("gifEditor.exported", { w: outW, h: outH, size: formatBytes(blob.size), name: filename }), "ok");
    }
  } catch (err) {
    setPanelStatus(t("gifEditor.exportFailed", { err: (err && err.message) || err }), "error");
  } finally {
    exporting = false;
    exportBtn.disabled = false;
    exportBtn.textContent = t("gifEditor.exportBtn");
    setExportGuardLocked(false);
    scheduleEstimate();
  }
});

exportFrameBtn.addEventListener("click", async () => {
  if (exporting || !decoder || frames.length === 0 || cropCtl.isOpen()) return;
  stopPlayback();
  commitPendingText();
  try {
    const comp = document.createElement("canvas");
    comp.width = frameW;
    comp.height = frameH;
    const ctx = comp.getContext("2d", { willReadFrequently: true });
    await drawCompositedFrame(ctx, frames[currentIdx]);
    const dataUrl = comp.toDataURL("image/png");
    const filename = t("gifEditor.frameFilename", { base: outName(), index: String(currentIdx + 1).padStart(3, "0") });
    await doDownload(dataUrl, filename);
    setPanelStatus(t("gifEditor.saved", { name: filename }), "ok");
  } catch (err) {
    setPanelStatus(t("gifEditor.saveFailed", { err: (err && err.message) || err }), "error");
  }
});

rawWebmBtn.addEventListener("click", async () => {
  if (!pending || !pending.webmDataUrl) {
    setPanelStatus(t("gifEditor.noRawWebm"), "error");
    return;
  }
  try {
    const filename = t("gifEditor.rawFilename", { base: outName() });
    await doDownload(pending.webmDataUrl, filename);
    setPanelStatus(t("gifEditor.downloaded", { name: filename }), "ok");
  } catch (err) {
    setPanelStatus(t("gifEditor.downloadFailed", { err: (err && err.message) || err }), "error");
  }
});

// ---------- 键盘快捷键 ----------
window.addEventListener("keydown", (e) => {
  const el = document.activeElement;
  const tag = el && el.tagName;
  const typing = tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT";
  if (el === textInput) return;
  if (e.key === "Escape" && cropCtl.isOpen()) {
    e.preventDefault();
    cropCtl.close();
    return;
  }

  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "z") {
    e.preventDefault();
    if (!undoBtn.disabled) undoBtn.click();
  } else if (mod && e.key.toLowerCase() === "y") {
    e.preventDefault();
    if (!redoBtn.disabled) redoBtn.click();
  } else if (mod && (e.key === "+" || e.key === "=")) {
    e.preventDefault();
    zoomInBtn.click();
  } else if (mod && e.key === "-") {
    e.preventDefault();
    zoomOutBtn.click();
  } else if (mod && e.key === "0") {
    e.preventDefault();
    zoomActualBtn.click();
  } else if (!typing && (e.key === "Delete" || e.key === "Backspace")) {
    e.preventDefault();
    if (selectedOpIndex >= 0) {
      deleteSelectedOp();
    } else {
      deleteSelectedFrames();
    }
  } else if (!typing && e.key === "Escape" && selectedOpIndex >= 0) {
    selectedOpIndex = -1;
    overlayCtx.clearRect(0, 0, frameW, frameH);
    syncToolbarToSelectedOp();
  }
});

// 设置页切换语言时实时重译动态内容
watchLanguage(() => {
  playBtn.textContent = playing ? t("gifEditor.pause") : t("gifEditor.play");
  if (!exporting) exportBtn.textContent = t("gifEditor.exportBtn");
  if (!decoder || !frames.length) {
    if (!exporting) setPanelStatus(t("gifEditor.idleHint"));
    return;
  }
  refreshSizePresetLabels();
  buildStrip();
  updateOutputInfo();
  scheduleEstimate();
  setPanelStatus(t("gifEditor.idleHint"));
});

init();
