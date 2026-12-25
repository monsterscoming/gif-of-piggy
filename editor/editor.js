// GIF of Piggy 截图编辑器
// 架构：baseCanvas（已提交的图像+历史标注）+ overlayCanvas（当前操作的实时预览，透明，提交后清空）
// 撤销/重做采用「区域级快照」而非整图快照，避免长截图（可能几千像素高）撑爆内存。
import { sanitizeFilenamePart } from "../lib/settings.js";
import { initI18n, t, watchLanguage } from "../lib/i18n.js";
import { createCropController } from "../lib/crop-tool.js";

await initI18n();

const baseCanvas = document.getElementById("baseCanvas");
const overlayCanvas = document.getElementById("overlayCanvas");
const canvasWrapper = document.getElementById("canvasWrapper");
const canvasArea = document.getElementById("canvasArea");
const canvasSizer = document.getElementById("canvasSizer");
const emptyTip = document.getElementById("emptyTip");
const textInput = document.getElementById("textInput");
const statusMsg = document.getElementById("statusMsg");

const baseCtx = baseCanvas.getContext("2d", { willReadFrequently: true });
const overlayCtx = overlayCanvas.getContext("2d");

const colorPicker = document.getElementById("colorPicker");
const widthSlider = document.getElementById("widthSlider");
const widthValue = document.getElementById("widthValue");
const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
const clearBtn = document.getElementById("clearBtn");
const copyBtn = document.getElementById("copyBtn");
const downloadBtn = document.getElementById("downloadBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomInBtn = document.getElementById("zoomInBtn");
const zoomFitBtn = document.getElementById("zoomFitBtn");
const zoomActualBtn = document.getElementById("zoomActualBtn");
const zoomLabel = document.getElementById("zoomLabel");
const filenameInput = document.getElementById("filenameInput");
const cropBarEl = document.getElementById("cropBar");

const MAX_UNDO = 30;
let undoStack = []; // { x, y, w, h, before: ImageData }
let redoStack = [];
let currentTool = "pen";
let originalImageDataUrl = null;
let pendingFilename = "GIFOfPiggy_screenshot.png";
let imageLoaded = false;

// ---- 缩放（只缩放画布层，工具栏/状态栏固定不动） ----
// 方案：canvasWrapper 始终保持原图像素尺寸，只用 CSS transform 缩放；
// 外层 canvasSizer 的宽高 = 原图 × zoom，用来撑开滚动区域并实现居中。
const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;
let zoom = 1;
let imgW = 0;
let imgH = 0;

function applyZoom(next) {
  zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
  canvasWrapper.style.transform = `scale(${zoom})`;
  canvasSizer.style.width = `${imgW * zoom}px`;
  canvasSizer.style.height = `${imgH * zoom}px`;
  zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  cropCtl.notifyZoomChanged();
}

// 以某个屏幕坐标（默认视口中心）为锚点缩放，缩放后锚点仍停在鼠标下
function zoomAround(next, clientX, clientY) {
  if (!imageLoaded) return;
  const prev = zoom;
  const areaRect = canvasArea.getBoundingClientRect();
  if (typeof clientX !== "number") {
    clientX = areaRect.left + areaRect.width / 2;
    clientY = areaRect.top + areaRect.height / 2;
  }
  const sizerRect = canvasSizer.getBoundingClientRect();
  const fx = Math.min(1, Math.max(0, (clientX - sizerRect.left) / (imgW * prev)));
  const fy = Math.min(1, Math.max(0, (clientY - sizerRect.top) / (imgH * prev)));

  applyZoom(next);

  const newRect = canvasSizer.getBoundingClientRect();
  canvasArea.scrollLeft += newRect.left + fx * imgW * zoom - clientX;
  canvasArea.scrollTop += newRect.top + fy * imgH * zoom - clientY;
}

function getFitZoom() {
  // 整张图完整放进窗口，且不把小于窗口的图放大
  const availW = canvasArea.clientWidth - 48;
  const availH = canvasArea.clientHeight - 48;
  if (availW <= 0 || availH <= 0) return 1;
  return Math.min(availW / imgW, availH / imgH, 1);
}

function getFitWidthZoom() {
  const availW = canvasArea.clientWidth - 48;
  if (availW <= 0) return 1;
  return Math.min(availW / imgW, 1);
}

zoomInBtn.addEventListener("click", () => zoomAround(zoom * 1.25));
zoomOutBtn.addEventListener("click", () => zoomAround(zoom / 1.25));
zoomFitBtn.addEventListener("click", () => zoomAround(getFitZoom()));
zoomActualBtn.addEventListener("click", () => zoomAround(1));

// Ctrl + 滚轮缩放（拦截浏览器自身缩放，浏览器缩放会把整个页面含工具栏一起放大）
canvasArea.addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    if (!imageLoaded) return;
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    zoomAround(zoom * factor, e.clientX, e.clientY);
  },
  { passive: false }
);

// 在页面其它区域（工具栏 / 状态栏）按 Ctrl+滚轮同样拦截，避免触发浏览器整页缩放把 UI 一起放大
window.addEventListener(
  "wheel",
  (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    if (canvasArea.contains(e.target)) return; // 画布区域已由上面的监听处理
    e.preventDefault();
  },
  { passive: false }
);

window.addEventListener("resize", () => {
  if (!imageLoaded) return;
  // 窗口尺寸变化后只更新滚动占位，不强行改缩放比例
  canvasSizer.style.width = `${imgW * zoom}px`;
  canvasSizer.style.height = `${imgH * zoom}px`;
});

// ---- 裁剪工具（手机相册式：拖拽边框选区 + 确认后物理裁剪画布） ----
const cropCtl = createCropController({
  host: canvasWrapper,
  barHost: cropBarEl,
  getZoom: () => zoom,
  t,
  onConfirm: (rect) => applyCrop(rect),
  onCancel: () => {},
});

function openCrop() {
  if (!imageLoaded) return;
  commitPendingText();
  cropCtl.open(imgW, imgH);
}

// 裁剪对"当前画布内容"（含已有标注）生效，和手机相册"先拍/编辑、再裁剪"的语义一致；
// 裁剪后画布物理尺寸变化，旧的区域级撤销快照坐标系已不适用，直接清空撤销栈，
// 同时把"清空标注"用的原图快照也换成裁剪后的版本（否则点清空会把图放大回裁剪前的尺寸）。
function applyCrop(rect) {
  if (rect.x === 0 && rect.y === 0 && rect.w === imgW && rect.h === imgH) return; // 没有实际变化
  const cropped = document.createElement("canvas");
  cropped.width = rect.w;
  cropped.height = rect.h;
  cropped.getContext("2d").drawImage(baseCanvas, rect.x, rect.y, rect.w, rect.h, 0, 0, rect.w, rect.h);

  imgW = rect.w;
  imgH = rect.h;
  baseCanvas.width = imgW;
  baseCanvas.height = imgH;
  overlayCanvas.width = imgW;
  overlayCanvas.height = imgH;
  baseCtx.drawImage(cropped, 0, 0);

  undoStack = [];
  redoStack = [];
  updateUndoRedoButtons();
  originalImageDataUrl = cropped.toDataURL("image/png");

  applyZoom(getFitWidthZoom());
  setStatus(t("editor.cropApplied", { w: imgW, h: imgH }));
}

// ---- 工具栏交互 ----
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
    commitPendingText(); // 切换工具时如果有未提交的文字输入框，先提交
  });
});

widthSlider.addEventListener("input", () => {
  widthValue.textContent = widthSlider.value;
});

// ---- 加载待编辑截图 ----
async function loadPendingScreenshot() {
  let resp;
  try {
    resp = await chrome.runtime.sendMessage({ type: "GET_PENDING_SCREENSHOT" });
  } catch (err) {
    emptyTip.textContent = t("editor.loadFailed", { err });
    return;
  }
  if (!resp || !resp.dataUrl) {
    emptyTip.textContent = t("editor.noPending");
    return;
  }
  pendingFilename = resp.filename || pendingFilename;
  originalImageDataUrl = resp.dataUrl;
  filenameInput.value = defaultBaseName();

  const img = new Image();
  img.onload = () => {
    imgW = img.naturalWidth;
    imgH = img.naturalHeight;
    baseCanvas.width = imgW;
    baseCanvas.height = imgH;
    overlayCanvas.width = imgW;
    overlayCanvas.height = imgH;
    baseCtx.drawImage(img, 0, 0);
    emptyTip.style.display = "none";
    imageLoaded = true;
    // 初始视图：整张图比窗口宽时按「适应宽度」显示，否则 1:1
    applyZoom(getFitWidthZoom());
    updateUndoRedoButtons();
  };
  img.onerror = () => {
    emptyTip.textContent = t("editor.imageLoadFailed");
  };
  img.src = originalImageDataUrl;
}

// 默认文件名去掉 .png 后缀，输入框只编辑主名
function defaultBaseName() {
  return String(pendingFilename || "GIFOfPiggy_screenshot").replace(/\.png$/i, "");
}

function currentOutputName() {
  const base = sanitizeFilenamePart(filenameInput.value, defaultBaseName());
  filenameInput.value = base;
  return `${base}.png`;
}

// ---- 区域级撤销/重做 ----
function clampRect(x, y, w, h) {
  const nx = Math.max(0, Math.floor(x));
  const ny = Math.max(0, Math.floor(y));
  const nx2 = Math.min(baseCanvas.width, Math.ceil(x + w));
  const ny2 = Math.min(baseCanvas.height, Math.ceil(y + h));
  return { x: nx, y: ny, w: Math.max(1, nx2 - nx), h: Math.max(1, ny2 - ny) };
}

function snapshotRegion(rect) {
  return baseCtx.getImageData(rect.x, rect.y, rect.w, rect.h);
}

function pushUndo(rect, beforeImageData) {
  undoStack.push({ x: rect.x, y: rect.y, w: rect.w, h: rect.h, before: beforeImageData });
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack = [];
  updateUndoRedoButtons();
}

function updateUndoRedoButtons() {
  undoBtn.disabled = undoStack.length === 0;
  redoBtn.disabled = redoStack.length === 0;
}

undoBtn.addEventListener("click", () => {
  if (cropCtl.isOpen()) return;
  const entry = undoStack.pop();
  if (!entry) return;
  const afterSnapshot = snapshotRegion(entry);
  baseCtx.putImageData(entry.before, entry.x, entry.y);
  redoStack.push({ x: entry.x, y: entry.y, w: entry.w, h: entry.h, after: afterSnapshot });
  updateUndoRedoButtons();
});

redoBtn.addEventListener("click", () => {
  if (cropCtl.isOpen()) return;
  const entry = redoStack.pop();
  if (!entry) return;
  baseCtx.putImageData(entry.after, entry.x, entry.y);
  undoStack.push({ x: entry.x, y: entry.y, w: entry.w, h: entry.h, before: snapshotRegion(entry) });
  updateUndoRedoButtons();
});

clearBtn.addEventListener("click", () => {
  if (!originalImageDataUrl || cropCtl.isOpen()) return;
  if (!confirm(t("editor.confirmClear"))) return;
  const img = new Image();
  img.onload = () => {
    baseCtx.clearRect(0, 0, baseCanvas.width, baseCanvas.height);
    baseCtx.drawImage(img, 0, 0);
    undoStack = [];
    redoStack = [];
    updateUndoRedoButtons();
  };
  img.src = originalImageDataUrl;
});

// ---- 绘制辅助 ----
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

function applyMosaic(ctx, x, y, w, h, blockSize) {
  const rect = clampRect(x, y, w, h);
  if (rect.w < 2 || rect.h < 2) return rect;
  const imgData = ctx.getImageData(rect.x, rect.y, rect.w, rect.h);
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
  ctx.putImageData(imgData, rect.x, rect.y);
  return rect;
}

// ---- 文字工具 ----
let pendingTextPos = null;

function openTextInput(x, y) {
  pendingTextPos = { x, y };
  textInput.value = "";
  textInput.style.left = `${x}px`;
  textInput.style.top = `${y - 12}px`;
  textInput.style.color = colorPicker.value;
  textInput.style.fontSize = `${Math.max(14, Number(widthSlider.value) * 4 + 10)}px`;
  textInput.classList.remove("hidden");
  textInput.focus();
}

function commitPendingText() {
  if (!pendingTextPos || textInput.classList.contains("hidden")) return;
  const text = textInput.value.trim();
  textInput.classList.add("hidden");
  if (text) {
    const fontSize = Math.max(14, Number(widthSlider.value) * 4 + 10);
    baseCtx.font = `${fontSize}px sans-serif`;
    const metrics = baseCtx.measureText(text);
    const rect = clampRect(
      pendingTextPos.x - 4,
      pendingTextPos.y - fontSize - 4,
      metrics.width + 8,
      fontSize * 1.4 + 8
    );
    const before = snapshotRegion(rect);
    baseCtx.fillStyle = colorPicker.value;
    baseCtx.textBaseline = "alphabetic";
    baseCtx.fillText(text, pendingTextPos.x, pendingTextPos.y);
    pushUndo(rect, before);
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

// ---- 指针交互（画笔/矩形/箭头/马赛克） ----
let drawing = false;
let startX = 0;
let startY = 0;
let penPoints = [];
let penBBox = null;

function getPos(e) {
  // overlayCanvas 被 CSS transform 缩放过，getBoundingClientRect 返回的是缩放后尺寸，
  // 所以先用 1/zoom 还原回原图像素坐标，标注数据始终按原图坐标存储（与缩放无关）。
  const rect = overlayCanvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom };
}

overlayCanvas.addEventListener("mousedown", (e) => {
  if (!imageLoaded) return;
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
    penBBox = { minX: pos.x, minY: pos.y, maxX: pos.x, maxY: pos.y };
    overlayCtx.strokeStyle = colorPicker.value;
    overlayCtx.lineWidth = Number(widthSlider.value);
    overlayCtx.lineCap = "round";
    overlayCtx.lineJoin = "round";
    overlayCtx.beginPath();
    overlayCtx.moveTo(pos.x, pos.y);
  }
});

overlayCanvas.addEventListener("mousemove", (e) => {
  if (!drawing) return;
  const pos = getPos(e);

  if (currentTool === "pen") {
    overlayCtx.lineTo(pos.x, pos.y);
    overlayCtx.stroke();
    penPoints.push(pos);
    penBBox.minX = Math.min(penBBox.minX, pos.x);
    penBBox.minY = Math.min(penBBox.minY, pos.y);
    penBBox.maxX = Math.max(penBBox.maxX, pos.x);
    penBBox.maxY = Math.max(penBBox.maxY, pos.y);
    return;
  }

  // 矩形/箭头/马赛克：实时预览，先清空 overlay 再重绘预览图形
  overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
  const color = colorPicker.value;
  const lw = Number(widthSlider.value);

  if (currentTool === "rect") {
    overlayCtx.strokeStyle = color;
    overlayCtx.lineWidth = lw;
    overlayCtx.strokeRect(
      Math.min(startX, pos.x),
      Math.min(startY, pos.y),
      Math.abs(pos.x - startX),
      Math.abs(pos.y - startY)
    );
  } else if (currentTool === "arrow") {
    drawArrowOn(overlayCtx, startX, startY, pos.x, pos.y, color, lw);
  } else if (currentTool === "mosaic") {
    overlayCtx.fillStyle = "rgba(100,116,139,0.35)";
    overlayCtx.fillRect(
      Math.min(startX, pos.x),
      Math.min(startY, pos.y),
      Math.abs(pos.x - startX),
      Math.abs(pos.y - startY)
    );
    overlayCtx.strokeStyle = "rgba(30,41,59,0.8)";
    overlayCtx.setLineDash([4, 3]);
    overlayCtx.strokeRect(
      Math.min(startX, pos.x),
      Math.min(startY, pos.y),
      Math.abs(pos.x - startX),
      Math.abs(pos.y - startY)
    );
    overlayCtx.setLineDash([]);
  }
});

window.addEventListener("mouseup", (e) => {
  if (!drawing) return;
  drawing = false;
  const pos = getPos(e);
  const color = colorPicker.value;
  const lw = Number(widthSlider.value);

  if (currentTool === "pen") {
    if (penBBox) {
      const pad = lw / 2 + 2;
      const rect = clampRect(
        penBBox.minX - pad,
        penBBox.minY - pad,
        penBBox.maxX - penBBox.minX + pad * 2,
        penBBox.maxY - penBBox.minY + pad * 2
      );
      const before = snapshotRegion(rect);
      baseCtx.drawImage(
        overlayCanvas,
        rect.x, rect.y, rect.w, rect.h,
        rect.x, rect.y, rect.w, rect.h
      );
      pushUndo(rect, before);
    }
    overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
    penPoints = [];
    penBBox = null;
    return;
  }

  overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

  const w = Math.abs(pos.x - startX);
  const h = Math.abs(pos.y - startY);
  if (w < 2 && h < 2 && currentTool !== "arrow") return; // 避免误触产生空图形
  if (currentTool === "arrow" && w < 3 && h < 3) return;

  if (currentTool === "rect") {
    const pad = lw / 2 + 2;
    const rect = clampRect(
      Math.min(startX, pos.x) - pad,
      Math.min(startY, pos.y) - pad,
      w + pad * 2,
      h + pad * 2
    );
    const before = snapshotRegion(rect);
    baseCtx.strokeStyle = color;
    baseCtx.lineWidth = lw;
    baseCtx.strokeRect(Math.min(startX, pos.x), Math.min(startY, pos.y), w, h);
    pushUndo(rect, before);
  } else if (currentTool === "arrow") {
    const pad = Math.max(lw * 4, 16);
    const rect = clampRect(
      Math.min(startX, pos.x) - pad,
      Math.min(startY, pos.y) - pad,
      Math.abs(pos.x - startX) + pad * 2,
      Math.abs(pos.y - startY) + pad * 2
    );
    const before = snapshotRegion(rect);
    drawArrowOn(baseCtx, startX, startY, pos.x, pos.y, color, lw);
    pushUndo(rect, before);
  } else if (currentTool === "mosaic") {
    const rect = clampRect(
      Math.min(startX, pos.x),
      Math.min(startY, pos.y),
      w,
      h
    );
    const before = snapshotRegion(rect);
    applyMosaic(baseCtx, rect.x, rect.y, rect.w, rect.h, 10);
    pushUndo(rect, before);
  }
});

// ---- 键盘快捷键 ----
window.addEventListener("keydown", (e) => {
  if (document.activeElement === textInput) return;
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
  }
});

// ---- 导出 ----
function setStatus(text) {
  statusMsg.textContent = text;
}

downloadBtn.addEventListener("click", async () => {
  if (cropCtl.isOpen()) return;
  commitPendingText();
  const filename = currentOutputName();
  const dataUrl = baseCanvas.toDataURL("image/png");
  try {
    await chrome.downloads.download({ url: dataUrl, filename, saveAs: false });
    setStatus(t("editor.downloaded", { name: filename }));
  } catch (err) {
    setStatus(t("editor.downloadFailed", { err }));
  }
});

copyBtn.addEventListener("click", async () => {
  if (cropCtl.isOpen()) return;
  commitPendingText();
  try {
    const blob = await new Promise((resolve) => baseCanvas.toBlob(resolve, "image/png"));
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    setStatus(t("editor.copied"));
  } catch (err) {
    setStatus(t("editor.copyFailed", { err }));
  }
});

loadPendingScreenshot();

watchLanguage();
