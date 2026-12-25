// GIF of Piggy · 可复用的"手机相册式"自由裁剪框交互控件
// 截图编辑器（物理裁剪画布像素）和 GIF 编辑器（裁剪当前帧尺寸 + 偏移已有标注坐标）
// 共用同一套交互：8 个手柄缩放 + 拖动整框移动 + 常见比例预设 + 框外半透明遮罩。
// 本模块只负责"交互与坐标计算"，不关心裁剪结果具体怎么应用——confirm 时把最终矩形
// （宿主图像/帧的整数像素坐标）交给调用方自己处理。
//
// 用法：
//   const ctl = createCropController({ host, barHost, getZoom, t, onConfirm, onCancel });
//   ctl.open(imgW, imgH);           // 打开裁剪 UI（默认框：居中、留 8% 边距）
//   ctl.isOpen();                   // 是否处于裁剪模式
//   ctl.close();                    // 以"取消"方式强制关闭（会触发 onCancel）
//   ctl.notifyZoomChanged();        // host 的缩放比例变化后调用，保持手柄/描边视觉粗细不变
//
// 坐标约定：host 必须是"自身尺寸=原图/原帧像素尺寸，且已经用 CSS transform: scale(zoom)
// 整体缩放"的那个容器（两个编辑器里分别是 canvasWrapper / previewWrap），这样裁剪框在
// host 内部按原图像素坐标定位时会随 host 的 transform 自动跟着缩放，和画布内容始终对齐。
// barHost 则是一个不受该 transform 影响、固定大小的容器，用来放比例预设 / 取消 / 确认按钮。

const RATIOS = [
  { key: "free", value: null },
  { key: "1:1", value: 1 },
  { key: "4:3", value: 4 / 3 },
  { key: "3:4", value: 3 / 4 },
  { key: "16:9", value: 16 / 9 },
  { key: "9:16", value: 9 / 16 },
];

const HANDLE_DEFS = [
  { key: "nw", cursor: "nwse-resize" },
  { key: "n", cursor: "ns-resize" },
  { key: "ne", cursor: "nesw-resize" },
  { key: "e", cursor: "ew-resize" },
  { key: "se", cursor: "nwse-resize" },
  { key: "s", cursor: "ns-resize" },
  { key: "sw", cursor: "nesw-resize" },
  { key: "w", cursor: "ew-resize" },
];

const MIN_SIZE = 24; // 裁剪框最小边长（原图像素），避免拖到看不见/选不中

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function makeDiv(cls) {
  const d = document.createElement("div");
  d.className = cls;
  return d;
}

export function createCropController({ host, barHost, getZoom, t, onConfirm, onCancel }) {
  let imgW = 0;
  let imgH = 0;
  let rect = { x: 0, y: 0, w: 0, h: 0 };
  let ratioKey = "free";
  let opened = false;
  let dragging = null; // { mode:"move"|"resize", handle, startX, startY, startRect }

  // ---- 裁剪框本体：挂在 host 里，坐标系=原图像素，随 host 的 transform:scale(zoom) 自动缩放 ----
  const root = makeDiv("crop-ui hidden");
  const maskT = makeDiv("crop-mask");
  const maskB = makeDiv("crop-mask");
  const maskL = makeDiv("crop-mask");
  const maskR = makeDiv("crop-mask");
  const box = makeDiv("crop-box");
  const gridV1 = makeDiv("crop-grid crop-grid-v1");
  const gridV2 = makeDiv("crop-grid crop-grid-v2");
  const gridH1 = makeDiv("crop-grid crop-grid-h1");
  const gridH2 = makeDiv("crop-grid crop-grid-h2");
  box.append(gridV1, gridV2, gridH1, gridH2);

  const handleEls = {};
  for (const h of HANDLE_DEFS) {
    const el = makeDiv(`crop-handle crop-handle-${h.key}`);
    el.dataset.handle = h.key;
    el.style.cursor = h.cursor;
    handleEls[h.key] = el;
    box.append(el);
  }
  root.append(maskT, maskB, maskL, maskR, box);

  // ---- 固定大小的操作条：比例预设 + 取消 / 确认，直接填进调用方提供的 barHost ----
  const bar = barHost;
  bar.innerHTML = "";
  const hint = document.createElement("span");
  hint.className = "crop-hint";
  hint.textContent = t("crop.hint");
  const ratioWrap = makeDiv("crop-ratio-group");
  const ratioBtns = {};
  for (const r of RATIOS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "crop-ratio-btn" + (r.key === "free" ? " active" : "");
    btn.textContent = r.key === "free" ? t("crop.free") : r.key;
    btn.dataset.ratio = r.key;
    ratioBtns[r.key] = btn;
    btn.addEventListener("click", () => setRatio(r.key));
    ratioWrap.append(btn);
  }
  const actionWrap = makeDiv("crop-action-group");
  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "crop-cancel-btn";
  cancelBtn.textContent = t("crop.cancel");
  const confirmBtn = document.createElement("button");
  confirmBtn.type = "button";
  confirmBtn.className = "crop-confirm-btn";
  confirmBtn.textContent = t("crop.confirm");
  actionWrap.append(cancelBtn, confirmBtn);
  bar.append(hint, ratioWrap, actionWrap);

  cancelBtn.addEventListener("click", () => doClose(true));
  confirmBtn.addEventListener("click", () => {
    const r = roundedRect();
    doClose(false);
    onConfirm(r, ratioKey);
  });

  function roundedRect() {
    const x = Math.round(clamp(rect.x, 0, Math.max(0, imgW - MIN_SIZE)));
    const y = Math.round(clamp(rect.y, 0, Math.max(0, imgH - MIN_SIZE)));
    const w = Math.round(clamp(rect.w, MIN_SIZE, imgW - x));
    const h = Math.round(clamp(rect.h, MIN_SIZE, imgH - y));
    return { x, y, w, h };
  }

  function fitRectInImage(r) {
    let { x, y, w, h } = r;
    w = clamp(w, MIN_SIZE, imgW);
    h = clamp(h, MIN_SIZE, imgH);
    x = clamp(x, 0, imgW - w);
    y = clamp(y, 0, imgH - h);
    return { x, y, w, h };
  }

  function setRatio(key) {
    ratioKey = key;
    Object.values(ratioBtns).forEach((b) => b.classList.toggle("active", b.dataset.ratio === key));
    const def = RATIOS.find((r) => r.key === key);
    const locked = !!(def && def.value);
    // 锁定比例时边中点手柄没有意义（任意方向拖都要联动另一轴），隐藏+禁用，只留四角手柄
    for (const k of ["n", "s", "e", "w"]) {
      handleEls[k].classList.toggle("crop-handle-disabled", locked);
    }
    if (locked) {
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      let w = Math.min(rect.w, imgW);
      let h = w / def.value;
      if (h > imgH) {
        h = imgH;
        w = h * def.value;
      }
      rect = fitRectInImage({ x: cx - w / 2, y: cy - h / 2, w, h });
      syncDom();
    }
  }

  function toImageDelta(dxClient, dyClient) {
    const z = getZoom() || 1;
    return { dx: dxClient / z, dy: dyClient / z };
  }

  box.addEventListener("mousedown", (e) => {
    if (e.target !== box && !e.target.classList.contains("crop-grid")) return;
    e.preventDefault();
    e.stopPropagation();
    dragging = { mode: "move", startX: e.clientX, startY: e.clientY, startRect: { ...rect } };
    window.addEventListener("mousemove", onDragMove);
    window.addEventListener("mouseup", onDragEnd);
  });

  for (const h of HANDLE_DEFS) {
    handleEls[h.key].addEventListener("mousedown", (e) => {
      if (handleEls[h.key].classList.contains("crop-handle-disabled")) return;
      e.preventDefault();
      e.stopPropagation();
      dragging = { mode: "resize", handle: h.key, startX: e.clientX, startY: e.clientY, startRect: { ...rect } };
      window.addEventListener("mousemove", onDragMove);
      window.addEventListener("mouseup", onDragEnd);
    });
  }

  function onDragMove(e) {
    if (!dragging) return;
    const { dx, dy } = toImageDelta(e.clientX - dragging.startX, e.clientY - dragging.startY);
    if (dragging.mode === "move") {
      rect = fitRectInImage({
        x: dragging.startRect.x + dx,
        y: dragging.startRect.y + dy,
        w: dragging.startRect.w,
        h: dragging.startRect.h,
      });
    } else {
      rect = resizeByHandle(dragging.startRect, dragging.handle, dx, dy);
    }
    syncDom();
  }

  function onDragEnd() {
    dragging = null;
    window.removeEventListener("mousemove", onDragMove);
    window.removeEventListener("mouseup", onDragEnd);
  }

  function resizeByHandle(start, handle, dx, dy) {
    const { x, y, w, h } = start;
    const ratioDef = RATIOS.find((r) => r.key === ratioKey);
    const lockedRatio = ratioDef && ratioDef.value;
    const hasW = handle.includes("w");
    const hasE = handle.includes("e");
    const hasN = handle.includes("n");
    const hasS = handle.includes("s");

    let nx = x;
    let ny = y;
    let nw = w;
    let nh = h;
    if (hasW) nw = w - dx;
    if (hasE) nw = w + dx;
    if (hasN) nh = h - dy;
    if (hasS) nh = h + dy;

    if (lockedRatio) {
      const anchorX = hasW ? x + w : x; // 拖左边时右边界不动，反之左边界不动
      const anchorY = hasN ? y + h : y;
      const driveByWidth = Math.abs(dx) >= Math.abs(dy);
      if (driveByWidth) {
        nh = nw / lockedRatio;
      } else {
        nw = nh * lockedRatio;
      }
      nx = hasW ? anchorX - nw : anchorX;
      ny = hasN ? anchorY - nh : anchorY;
    }

    nw = Math.max(MIN_SIZE, nw);
    nh = Math.max(MIN_SIZE, nh);
    if (hasW) nx = x + w - nw;
    if (hasN) ny = y + h - nh;

    // 贴图像边界：越界时让尺寸跟着收缩，而不是让框跑出画面
    if (nx < 0) {
      nw += nx;
      nx = 0;
    }
    if (ny < 0) {
      nh += ny;
      ny = 0;
    }
    if (nx + nw > imgW) nw = imgW - nx;
    if (ny + nh > imgH) nh = imgH - ny;
    nw = Math.max(MIN_SIZE, Math.min(nw, imgW));
    nh = Math.max(MIN_SIZE, Math.min(nh, imgH));
    return { x: nx, y: ny, w: nw, h: nh };
  }

  function syncDom() {
    box.style.left = `${rect.x}px`;
    box.style.top = `${rect.y}px`;
    box.style.width = `${rect.w}px`;
    box.style.height = `${rect.h}px`;

    maskT.style.left = "0px";
    maskT.style.top = "0px";
    maskT.style.width = `${imgW}px`;
    maskT.style.height = `${rect.y}px`;

    maskB.style.left = "0px";
    maskB.style.top = `${rect.y + rect.h}px`;
    maskB.style.width = `${imgW}px`;
    maskB.style.height = `${Math.max(0, imgH - rect.y - rect.h)}px`;

    maskL.style.left = "0px";
    maskL.style.top = `${rect.y}px`;
    maskL.style.width = `${rect.x}px`;
    maskL.style.height = `${rect.h}px`;

    maskR.style.left = `${rect.x + rect.w}px`;
    maskR.style.top = `${rect.y}px`;
    maskR.style.width = `${Math.max(0, imgW - rect.x - rect.w)}px`;
    maskR.style.height = `${rect.h}px`;

    applyZoomCompensation();
  }

  // host 整体被 CSS transform:scale(zoom) 缩放，裁剪框的描边/手柄如果不做反向抵消，
  // 缩放到很小时手柄会小到无法拖拽，缩放很大时又会粗得不成比例——这里统一按 1/zoom 反向补偿。
  function applyZoomCompensation() {
    const inv = 1 / (getZoom() || 1);
    box.style.borderWidth = `${2 * inv}px`;
    for (const k of Object.keys(handleEls)) {
      const el = handleEls[k];
      const size = 10 * inv;
      el.style.width = `${size}px`;
      el.style.height = `${size}px`;
      el.style.borderWidth = `${2 * inv}px`;
      el.style.marginLeft = `${-size / 2}px`;
      el.style.marginTop = `${-size / 2}px`;
    }
    gridV1.style.width = gridV2.style.width = `${inv}px`;
    gridH1.style.height = gridH2.style.height = `${inv}px`;
  }

  function defaultRect(w, h) {
    const mx = Math.round(w * 0.08);
    const my = Math.round(h * 0.08);
    return { x: mx, y: my, w: Math.max(MIN_SIZE, w - mx * 2), h: Math.max(MIN_SIZE, h - my * 2) };
  }

  function doOpen(w, h, initialRect) {
    imgW = w;
    imgH = h;
    ratioKey = "free";
    Object.values(ratioBtns).forEach((b) => b.classList.toggle("active", b.dataset.ratio === "free"));
    for (const k of ["n", "s", "e", "w"]) handleEls[k].classList.remove("crop-handle-disabled");
    rect = fitRectInImage(initialRect || defaultRect(w, h));
    if (!root.isConnected) host.appendChild(root);
    root.classList.remove("hidden");
    bar.classList.remove("hidden");
    opened = true;
    syncDom();
  }

  function doClose(cancelled) {
    opened = false;
    onDragEnd();
    root.classList.add("hidden");
    bar.classList.add("hidden");
    if (cancelled && onCancel) onCancel();
  }

  return {
    open: doOpen,
    close: () => doClose(true),
    isOpen: () => opened,
    notifyZoomChanged: () => {
      if (opened) applyZoomCompensation();
    },
  };
}
