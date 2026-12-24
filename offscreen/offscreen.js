import { GIFEncoder, quantize, applyPalette } from "../lib/gifenc.esm.js";
import { sanitizeCustomPreset } from "../lib/settings.js";

const PRESETS = {
  small: { longEdge: 720, fps: 8, colors: 64 },
  standard: { longEdge: 1280, fps: 10, colors: 128 },
  high: { longEdge: 0, fps: 15, colors: 256 }, // longEdge: 0 表示保持原始分辨率
};

const MAX_CANVAS_HEIGHT = 16000; // 对应 PRD FR-02，安全阈值（设备像素）

// ============ 工具函数 ============
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function arraysEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

// ============ 长截图拼接（FR-01/FR-02） ============
async function stitchFrames(frames, meta) {
  const images = await Promise.all(frames.map((f) => loadImage(f.dataUrl)));
  const dpr = meta.dpr || 1;
  const width = images[0].naturalWidth;
  const totalHeightDevice = Math.round(meta.totalHeight * dpr);

  if (totalHeightDevice <= MAX_CANVAS_HEIGHT) {
    const canvas = new OffscreenCanvas(width, totalHeightDevice);
    const ctx = canvas.getContext("2d");
    frames.forEach((f, i) => {
      const yDevice = Math.round(f.scrollY * dpr);
      ctx.drawImage(images[i], 0, yDevice);
    });
    const blob = await canvas.convertToBlob({ type: "image/png" });
    const dataUrl = await blobToDataUrl(blob);
    return [{ dataUrl, index: 1, total: 1 }];
  }

  // 超长页：按 MAX_CANVAS_HEIGHT 分段，每段只绘制与该段有交集的帧
  const segCount = Math.ceil(totalHeightDevice / MAX_CANVAS_HEIGHT);
  const results = [];
  for (let s = 0; s < segCount; s++) {
    const segStart = s * MAX_CANVAS_HEIGHT;
    const segEnd = Math.min(totalHeightDevice, segStart + MAX_CANVAS_HEIGHT);
    const segHeight = segEnd - segStart;
    const canvas = new OffscreenCanvas(width, segHeight);
    const ctx = canvas.getContext("2d");
    frames.forEach((f, i) => {
      const yDevice = Math.round(f.scrollY * dpr);
      const imgHeight = images[i].naturalHeight;
      if (yDevice + imgHeight > segStart && yDevice < segEnd) {
        ctx.drawImage(images[i], 0, yDevice - segStart);
      }
    });
    const blob = await canvas.convertToBlob({ type: "image/png" });
    const dataUrl = await blobToDataUrl(blob);
    results.push({ dataUrl, index: s + 1, total: segCount });
  }
  return results;
}

// ============ GIF/WebM 录制（FR-05/FR-06/FR-07） ============
let activeRecording = null;

async function startRecording(payload) {
  const { streamId, preset } = payload || {};
  // 优先使用 background 解析好的具体参数（含「自定义档位」）；没有则回退内置三档
  const presetCfg =
    payload && payload.presetCfg
      ? sanitizeCustomPreset(payload.presetCfg)
      : PRESETS[preset] || PRESETS.standard;

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      mandatory: {
        chromeMediaSource: "tab",
        chromeMediaSourceId: streamId,
      },
    },
  });

  const video = document.createElement("video");
  video.srcObject = stream;
  video.muted = true;
  await video.play();
  await new Promise((resolve) => {
    if (video.readyState >= 2) resolve();
    else video.onloadeddata = () => resolve();
  });

  const srcW = video.videoWidth || 1280;
  const srcH = video.videoHeight || 720;
  let targetW = srcW;
  let targetH = srcH;
  if (presetCfg.longEdge > 0) {
    const longSide = Math.max(srcW, srcH);
    if (longSide > presetCfg.longEdge) {
      const scale = presetCfg.longEdge / longSide;
      targetW = Math.round(srcW * scale);
      targetH = Math.round(srcH * scale);
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const gif = GIFEncoder();
  let palette = null;
  let frameCount = 0;
  // 注意：gifenc 的 writeFrame({ delay }) 选项单位是毫秒（内部会 /10 换算成 GIF 规范的厘秒），
  // 这里必须用 1000/fps 而不是 100/fps，否则录制出的 GIF 会播放快 10 倍。
  const delayMs = Math.max(20, Math.round(1000 / presetCfg.fps));
  let lastFrame = null; // { index, delay }

  // MediaRecorder 直出 WebM（双出口，FR-07）
  let mimeType = "video/webm;codecs=vp9";
  if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = "video/webm;codecs=vp8";
  if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = "video/webm";
  const mediaRecorder = new MediaRecorder(stream, { mimeType });
  const chunks = [];
  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  mediaRecorder.start(250);

  const intervalMs = Math.round(1000 / presetCfg.fps);
  const intervalId = setInterval(() => {
    try {
      ctx.drawImage(video, 0, 0, targetW, targetH);
      const { data } = ctx.getImageData(0, 0, targetW, targetH);

      if (!palette) {
        palette = quantize(data, presetCfg.colors);
      }
      const index = applyPalette(data, palette);

      // 简化版静止帧合并（FR-05e）：与上一帧完全相同则只累加 delay，不写新帧
      if (lastFrame && arraysEqual(index, lastFrame.index)) {
        lastFrame.delay += delayMs;
        return;
      }
      if (lastFrame) {
        gif.writeFrame(lastFrame.index, targetW, targetH, {
          palette,
          delay: lastFrame.delay,
        });
      }
      lastFrame = { index, delay: delayMs };
      frameCount++;
    } catch (err) {
      // 单帧异常不中断整体录制
      console.warn("GIF of Piggy: frame encode skipped", err);
    }
  }, intervalMs);

  activeRecording = {
    stream,
    video,
    mediaRecorder,
    chunks,
    intervalId,
    startedAt: Date.now(),
    getFrameCount: () => frameCount,
    flushLastFrame: () => {
      if (lastFrame) {
        gif.writeFrame(lastFrame.index, targetW, targetH, {
          palette,
          delay: lastFrame.delay,
        });
        lastFrame = null;
      }
    },
    gif,
  };

  return { ok: true, width: targetW, height: targetH };
}

async function stopRecording() {
  if (!activeRecording) return { ok: false, error: "no_active_recording" };
  const rec = activeRecording;
  clearInterval(rec.intervalId);
  rec.flushLastFrame();

  const webmBlob = await new Promise((resolve) => {
    rec.mediaRecorder.onstop = () => resolve(new Blob(rec.chunks, { type: "video/webm" }));
    rec.mediaRecorder.stop();
  });

  rec.gif.finish();
  const gifBytes = rec.gif.bytes();
  const gifBlob = new Blob([gifBytes], { type: "image/gif" });

  rec.stream.getTracks().forEach((t) => t.stop());

  const [gifDataUrl, webmDataUrl] = await Promise.all([
    blobToDataUrl(gifBlob),
    blobToDataUrl(webmBlob),
  ]);

  const durationMs = Date.now() - rec.startedAt;
  const frameCount = rec.getFrameCount();
  activeRecording = null;

  return {
    ok: true,
    gifDataUrl,
    webmDataUrl,
    gifSize: gifBlob.size,
    webmSize: webmBlob.size,
    durationMs,
    frameCount,
  };
}

// ============ 消息路由 ============
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.target !== "offscreen") return false;

  (async () => {
    try {
      if (msg.type === "STITCH_SCREENSHOT") {
        const images = await stitchFrames(msg.frames, msg.meta);
        sendResponse({ ok: true, images });
      } else if (msg.type === "START_RECORDING") {
        const result = await startRecording(msg.payload);
        sendResponse(result);
      } else if (msg.type === "STOP_RECORDING") {
        const result = await stopRecording();
        sendResponse(result);
      } else {
        sendResponse({ ok: false, error: "unknown_message" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: String((err && err.message) || err) });
    }
  })();

  return true;
});
