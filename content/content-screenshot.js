// 长截图注入函数：通过 chrome.scripting.executeScript 以 func 形式注入当前标签页。
// 注意：此函数体会被整体序列化注入页面执行，不能引用模块外部闭包变量，
// 只能使用 page 全局对象（document/window）以及 chrome.runtime（注入脚本在隔离世界中可用）。
export async function captureLongScreenshotInPage() {
  const MIN_CAPTURE_INTERVAL_MS = 550; // 和 background 的节流配合，这里只是尽量不抢跑
  const MAX_FRAMES = 40; // 对应 PRD FR-01 R6 最大滚动屏数上限（估算）
  const OVERLAP_RATIO = 0.1;

  const docEl = document.documentElement;
  const originalScrollBehavior = docEl.style.scrollBehavior;
  docEl.style.scrollBehavior = "auto";

  const dpr = window.devicePixelRatio || 1;
  const viewportHeight = window.innerHeight;
  const viewportWidth = window.innerWidth;

  function getTotalHeight() {
    return Math.max(
      docEl.scrollHeight,
      document.body ? document.body.scrollHeight : 0,
      docEl.offsetHeight
    );
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  // 预滚动：触发懒加载图片，再回到顶部
  const originalScrollY = window.scrollY;
  window.scrollTo(0, getTotalHeight());
  await sleep(400);
  window.scrollTo(0, 0);
  await sleep(300);

  const totalHeight = getTotalHeight();

  // 收集 fixed/sticky 元素，首屏之后隐藏，避免头部在长图中重复出现
  const fixedEls = [];
  const all = document.querySelectorAll("body *");
  for (const el of all) {
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) continue;
    const pos = window.getComputedStyle(el).position;
    if (pos === "fixed" || pos === "sticky") {
      fixedEls.push({ el, originalVisibility: el.style.visibility });
    }
  }

  function hideFixedEls() {
    for (const item of fixedEls) item.el.style.visibility = "hidden";
  }
  function restoreFixedEls() {
    for (const item of fixedEls) item.el.style.visibility = item.originalVisibility;
  }

  // 计算滚动位置列表
  const step = Math.max(50, Math.floor(viewportHeight * (1 - OVERLAP_RATIO)));
  const positions = [];
  let y = 0;
  const maxScrollY = Math.max(0, totalHeight - viewportHeight);
  while (y < maxScrollY && positions.length < MAX_FRAMES) {
    positions.push(y);
    y += step;
  }
  positions.push(maxScrollY); // 确保截到底部

  const frames = [];
  let lastCaptureAt = 0;

  for (let i = 0; i < positions.length; i++) {
    const targetY = positions[i];
    if (i === 1) hideFixedEls(); // 第二屏开始隐藏固定元素
    window.scrollTo(0, targetY);
    await sleep(120); // 等待渲染稳定

    const elapsed = Date.now() - lastCaptureAt;
    if (elapsed < MIN_CAPTURE_INTERVAL_MS) {
      await sleep(MIN_CAPTURE_INTERVAL_MS - elapsed);
    }

    let dataUrl = null;
    try {
      const resp = await chrome.runtime.sendMessage({ type: "CAPTURE_FRAME" });
      dataUrl = resp && resp.dataUrl ? resp.dataUrl : null;
    } catch (err) {
      dataUrl = null;
    }
    lastCaptureAt = Date.now();

    if (dataUrl) {
      frames.push({ dataUrl, scrollY: window.scrollY, index: i });
    }
  }

  restoreFixedEls();
  window.scrollTo(0, originalScrollY);
  docEl.style.scrollBehavior = originalScrollBehavior;

  return {
    frames,
    meta: {
      dpr,
      viewportWidth,
      viewportHeight,
      totalHeight,
      title: document.title || "page",
    },
  };
}
