/* Real On-Device Neural Vision & 468-Point Face AR Engine
 * Powered by Google AI Edge @mediapipe/tasks-vision (WASM/GPU) with multi-pass offline fallback.
 * Inspired by google-ai-edge/mediapipe & 1038lab/ComfyUI-RMBG on GitHub.
 */
(function () {
  "use strict";

  const S = window.StudioState;
  const MP_BUNDLE_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs";
  const MP_WASM_URL = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm";
  const SELFIE_MODEL_URL = "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
  const FACE_MODEL_URL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

  let mpMod = null;
  let fileset = null;
  let imageSegmenter = null;
  let videoSegmenter = null;
  let faceLandmarkerImg = null;
  let faceLandmarkerVid = null;

  let camStream = null;
  let camVideo = null;
  let arActive = false;
  let arOverlayPreset = "visor"; // visor | crown | laser | halo | none
  let arBgReplace = true;
  let arRaf = 0;
  let lastTriggerMs = 0;
  let lastBlendshapes = { jawOpen: 0, blink: 0, browUp: 0 };

  async function ensureMediaPipe() {
    if (mpMod && fileset) return { mpMod, fileset };
    try {
      mpMod = await import(MP_BUNDLE_URL);
      fileset = await mpMod.FilesetResolver.forVisionTasks(MP_WASM_URL);
      return { mpMod, fileset };
    } catch (err) {
      throw new Error("MediaPipe CDN unavailable: " + (err && err.message ? err.message : err));
    }
  }

  async function getImageSegmenter() {
    if (imageSegmenter) return imageSegmenter;
    const { mpMod: mp, fileset: fs } = await ensureMediaPipe();
    imageSegmenter = await mp.ImageSegmenter.createFromOptions(fs, {
      baseOptions: { modelAssetPath: SELFIE_MODEL_URL, delegate: "GPU" },
      runningMode: "IMAGE",
      outputCategoryMask: false,
      outputConfidenceMasks: true
    }).catch(() => mp.ImageSegmenter.createFromOptions(fs, {
      baseOptions: { modelAssetPath: SELFIE_MODEL_URL, delegate: "CPU" },
      runningMode: "IMAGE",
      outputCategoryMask: false,
      outputConfidenceMasks: true
    }));
    return imageSegmenter;
  }

  async function getVideoSegmenter() {
    if (videoSegmenter) return videoSegmenter;
    const { mpMod: mp, fileset: fs } = await ensureMediaPipe();
    videoSegmenter = await mp.ImageSegmenter.createFromOptions(fs, {
      baseOptions: { modelAssetPath: SELFIE_MODEL_URL, delegate: "GPU" },
      runningMode: "VIDEO",
      outputCategoryMask: false,
      outputConfidenceMasks: true
    }).catch(() => mp.ImageSegmenter.createFromOptions(fs, {
      baseOptions: { modelAssetPath: SELFIE_MODEL_URL, delegate: "CPU" },
      runningMode: "VIDEO",
      outputCategoryMask: false,
      outputConfidenceMasks: true
    }));
    return videoSegmenter;
  }

  async function getFaceLandmarker(mode) {
    if (mode === "VIDEO" && faceLandmarkerVid) return faceLandmarkerVid;
    if (mode !== "VIDEO" && faceLandmarkerImg) return faceLandmarkerImg;
    const { mpMod: mp, fileset: fs } = await ensureMediaPipe();
    const opts = {
      baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: "GPU" },
      runningMode: mode === "VIDEO" ? "VIDEO" : "IMAGE",
      outputFaceBlendshapes: true,
      numFaces: 1
    };
    const inst = await mp.FaceLandmarker.createFromOptions(fs, opts).catch(() => {
      opts.baseOptions.delegate = "CPU";
      return mp.FaceLandmarker.createFromOptions(fs, opts);
    });
    if (mode === "VIDEO") faceLandmarkerVid = inst;
    else faceLandmarkerImg = inst;
    return inst;
  }

  // Enhanced local GrabCut-style color-model + edge-aware alpha refinement fallback when offline
  function runEdgeAwareLocalMatte(canvas) {
    const w = canvas.width, h = canvas.height;
    const ctx = canvas.getContext("2d");
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;

    // Sample 4 corner clusters + border ring for multimodal background palette
    const bgSamples = [];
    const step = Math.max(1, Math.floor(Math.min(w, h) / 28));
    for (let x = 0; x < w; x += step) {
      for (const y of [0, 1, h - 2, h - 1]) {
        const i = (y * w + x) * 4;
        if (d[i + 3] > 20) bgSamples.push([d[i], d[i + 1], d[i + 2]]);
      }
    }
    for (let y = 0; y < h; y += step) {
      for (const x of [0, 1, w - 2, w - 1]) {
        const i = (y * w + x) * 4;
        if (d[i + 3] > 20) bgSamples.push([d[i], d[i + 1], d[i + 2]]);
      }
    }
    if (!bgSamples.length) return false;

    const tol = Math.max(30, (S.cutoutTolerance || 38) * 1.15);
    const alpha = new Float32Array(w * h);

    for (let y = 0; y < h; y++) {
      const ny = (y / h - 0.5) * 2;
      for (let x = 0; x < w; x++) {
        const nx = (x / w - 0.5) * 2;
        const idx = y * w + x;
        const i = idx * 4;
        if (d[i + 3] < 10) { alpha[idx] = 0; continue; }
        let minDist = 9999;
        for (let k = 0; k < bgSamples.length; k += 2) {
          const s = bgSamples[k];
          const dr = d[i] - s[0], dg = d[i + 1] - s[1], db = d[i + 2] - s[2];
          const dist = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
          if (dist < minDist) minDist = dist;
        }
        // Center prior favors keeping foreground subject in center oval
        const centerDist = Math.sqrt(nx * nx * 0.85 + ny * ny * 0.72);
        const effTol = tol * (centerDist < 0.65 ? 0.72 : 1.18);
        const soft = Math.max(0, Math.min(1, (minDist - effTol * 0.7) / Math.max(12, effTol * 0.55)));
        alpha[idx] = soft;
      }
    }

    // 3x3 bilateral-style alpha smoothing for clean hair/edge feathering
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const avg = (
          alpha[idx - w - 1] + alpha[idx - w] * 2 + alpha[idx - w + 1] +
          alpha[idx - 1] * 2 + alpha[idx] * 4 + alpha[idx + 1] * 2 +
          alpha[idx + w - 1] + alpha[idx + w] * 2 + alpha[idx + w + 1]
        ) / 16;
        d[idx * 4 + 3] = Math.round(Math.max(0, Math.min(1, avg)) * d[idx * 4 + 3]);
      }
    }
    ctx.putImageData(img, 0, 0);
    return true;
  }

  async function runNeuralSegmentOnSelected() {
    if (!window.CutoutStudio) return false;
    const layer = window.CutoutStudio.getSelectedLayer();
    if (!layer || !layer.workCanvas) {
      S.toast("Load or select a photo layer first");
      return false;
    }

    S.toast("🧠 Running Neural AI Segmentation...");
    const srcCanvas = layer.origCanvas || layer.workCanvas;
    const w = layer.workCanvas.width;
    const h = layer.workCanvas.height;

    try {
      const seg = await getImageSegmenter();
      const result = seg.segment(srcCanvas);
      const masks = result.confidenceMasks;
      if (masks && masks.length) {
        // Selfie segmenter outputs foreground confidence mask (index 0 or 1 depending on model)
        const maskObj = masks.length > 1 ? masks[1] : masks[0];
        const conf = maskObj.getAsFloat32Array();
        const mw = maskObj.width;
        const mh = maskObj.height;

        // Reset workCanvas from original clean pixels, then apply neural soft alpha
        const wctx = layer.workCanvas.getContext("2d");
        wctx.clearRect(0, 0, w, h);
        wctx.drawImage(srcCanvas, 0, 0, w, h);
        const img = wctx.getImageData(0, 0, w, h);
        const d = img.data;

        let kept = 0;
        for (let y = 0; y < h; y++) {
          const my = Math.min(mh - 1, Math.floor((y / h) * mh));
          for (let x = 0; x < w; x++) {
            const mx = Math.min(mw - 1, Math.floor((x / w) * mw));
            const prob = conf[my * mw + mx];
            // Smooth S-curve alpha matting around 0.45 threshold
            const a = prob <= 0.25 ? 0 : prob >= 0.72 ? 1 : (prob - 0.25) / 0.47;
            const i = (y * w + x) * 4;
            d[i + 3] = Math.round(d[i + 3] * a);
            if (a > 0.5) kept++;
          }
        }
        try { masks.forEach(m => m.close && m.close()); } catch (e) {}

        // Guard: if neural model found < 2% person pixels (e.g. product/car photo), fall back to edge-aware salience
        if (kept / (w * h) < 0.025) {
          wctx.clearRect(0, 0, w, h);
          wctx.drawImage(srcCanvas, 0, 0, w, h);
          runEdgeAwareLocalMatte(layer.workCanvas);
          S.toast("🧠 Neural + Salience Hybrid CutOut complete!");
        } else {
          wctx.putImageData(img, 0, 0);
          S.toast("🧠 MediaPipe Neural AI CutOut complete!");
        }
        layer.dirtyOutline = true;
        window.CutoutStudio.renderStage();
        if (window.BeatAudio) window.BeatAudio.playSnip();
        if (window.Psychology) window.Psychology.reward("cutout", 30, "Neural AI");
        S.haptic(26);
        return true;
      }
    } catch (err) {
      // Offline / non-WebGL fallback: enhanced multi-cluster edge-aware matte
      runEdgeAwareLocalMatte(layer.workCanvas);
      layer.dirtyOutline = true;
      window.CutoutStudio.renderStage();
      if (window.BeatAudio) window.BeatAudio.playSnip();
      if (window.Psychology) window.Psychology.reward("cutout", 22, "Smart Matte");
      S.toast("Edge-Aware Offline Matte complete (connect internet for MediaPipe GPU)");
      return true;
    }
    return false;
  }

  function drawArAccessoryOnCtx(ctx, lm, w, h, preset, blend) {
    if (!lm || lm.length < 300 || preset === "none") return;
    const leftEye = { x: lm[33].x * w, y: lm[33].y * h };
    const rightEye = { x: lm[263].x * w, y: lm[263].y * h };
    const forehead = { x: lm[10].x * w, y: lm[10].y * h };
    const mouthCenter = { x: lm[13].x * w, y: lm[13].y * h };
    const cx = (leftEye.x + rightEye.x) / 2;
    const cy = (leftEye.y + rightEye.y) / 2;
    const dx = rightEye.x - leftEye.x;
    const dy = rightEye.y - leftEye.y;
    const eyeDist = Math.max(18, Math.hypot(dx, dy));
    const angle = Math.atan2(dy, dx);

    ctx.save();
    if (preset === "visor") {
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      const vw = eyeDist * 2.15;
      const vh = eyeDist * 0.66;
      ctx.shadowColor = "#14d9b5";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "rgba(20, 217, 181, 0.78)";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(2, eyeDist * 0.06);
      ctx.beginPath();
      ctx.roundRect(-vw / 2, -vh / 2, vw, vh, vh * 0.35);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(11, 13, 16, 0.5)";
      ctx.fillRect(-vw * 0.36, -vh * 0.16, vw * 0.28, vh * 0.22);
      ctx.fillStyle = "#ff5a36";
      ctx.fillRect(vw * 0.12, -vh * 0.16, vw * 0.24, vh * 0.22);
    } else if (preset === "crown") {
      ctx.translate(forehead.x, forehead.y - eyeDist * 0.55);
      ctx.rotate(angle);
      const cw = eyeDist * 1.9;
      const ch = eyeDist * 0.9;
      ctx.shadowColor = "#f5b942";
      ctx.shadowBlur = 14;
      ctx.fillStyle = "#f5b942";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(2, eyeDist * 0.06);
      ctx.beginPath();
      ctx.moveTo(-cw / 2, ch * 0.45);
      ctx.lineTo(-cw * 0.55, -ch * 0.35);
      ctx.lineTo(-cw * 0.2, ch * 0.05);
      ctx.lineTo(0, -ch * 0.55);
      ctx.lineTo(cw * 0.2, ch * 0.05);
      ctx.lineTo(cw * 0.55, -ch * 0.35);
      ctx.lineTo(cw / 2, ch * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (preset === "laser") {
      const lEye = { x: lm[468] ? lm[468].x * w : leftEye.x, y: lm[468] ? lm[468].y * h : leftEye.y };
      const rEye = { x: lm[473] ? lm[473].x * w : rightEye.x, y: lm[473] ? lm[473].y * h : rightEye.y };
      [lEye, rEye].forEach((pt) => {
        ctx.shadowColor = "#ff5a36";
        ctx.shadowBlur = 20;
        ctx.fillStyle = "#ff5a36";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, eyeDist * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, eyeDist * 0.06, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (preset === "halo") {
      ctx.translate(forehead.x, forehead.y - eyeDist * 0.72);
      ctx.rotate(angle);
      ctx.shadowColor = "#14d9b5";
      ctx.shadowBlur = 18;
      ctx.strokeStyle = "#14d9b5";
      ctx.lineWidth = Math.max(4, eyeDist * 0.12);
      ctx.beginPath();
      ctx.ellipse(0, 0, eyeDist * 0.95, eyeDist * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Blendshape jaw-open viral shout burst!
    if (blend && blend.jawOpen > 0.42) {
      ctx.save();
      ctx.translate(mouthCenter.x, mouthCenter.y);
      ctx.fillStyle = "#ff5a36";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-58, -18, 116, 36, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#0b0d10";
      ctx.font = "900 16px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("BEAT DROP!", 0, 1);
      ctx.restore();
    }
  }

  async function snapArToPhotoLayer() {
    if (!window.CutoutStudio) return false;
    const layer = window.CutoutStudio.getSelectedLayer();
    if (!layer || !layer.workCanvas) {
      S.toast("Select a photo layer first");
      return false;
    }
    S.toast("🎭 Scanning 468 Face Landmarks...");
    try {
      const fl = await getFaceLandmarker("IMAGE");
      const res = fl.detect(layer.workCanvas);
      if (res && res.faceLandmarks && res.faceLandmarks.length) {
        const w = layer.workCanvas.width, h = layer.workCanvas.height;
        const overlay = document.createElement("canvas");
        overlay.width = w; overlay.height = h;
        drawArAccessoryOnCtx(overlay.getContext("2d"), res.faceLandmarks[0], w, h, arOverlayPreset === "none" ? "visor" : arOverlayPreset, null);
        window.CutoutStudio.addLayerFromCanvas(overlay, "AR " + arOverlayPreset.toUpperCase(), {
          x: layer.x, y: layer.y, scale: layer.scale, rotation: layer.rotation
        });
        if (window.BeatAudio) window.BeatAudio.playJackpotFanfare();
        if (window.Psychology) window.Psychology.reward("cutout", 28, "Face AR!");
        S.toast("🎭 Locked AR " + arOverlayPreset.toUpperCase() + " onto detected face!");
        return true;
      }
      S.toast("No face detected — dropping AR visor at center");
    } catch (e) {
      S.toast("Offline mode — dropping Cyber Visor layer");
    }
    // Fallback drop centered AR visor
    const c = document.createElement("canvas");
    c.width = 220; c.height = 100;
    const g = c.getContext("2d");
    g.fillStyle = "rgba(20,217,181,0.85)";
    g.strokeStyle = "#ffffff";
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(16, 18, 188, 64, 20);
    g.fill(); g.stroke();
    window.CutoutStudio.addLayerFromCanvas(c, "AR Visor", { x: 180, y: 240, scale: 0.72 });
    return true;
  }

  async function startLiveArCamera() {
    if (arActive) { stopLiveArCamera(); return false; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      S.toast("Camera API unavailable on this device");
      return false;
    }
    try {
      S.toast("📷 Starting Live Neural AR Camera...");
      camStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 1280 } },
        audio: false
      });
      camVideo = document.createElement("video");
      camVideo.srcObject = camStream;
      camVideo.playsInline = true;
      camVideo.muted = true;
      await camVideo.play();
      arActive = true;

      // Kick off lazy loading of MediaPipe video models in background
      getFaceLandmarker("VIDEO").catch(() => {});
      getVideoSegmenter().catch(() => {});

      const arCanvas = document.getElementById("cutoutCanvas");
      const maskCanvas = document.createElement("canvas");
      maskCanvas.width = 360; maskCanvas.height = 640;
      const mctx = maskCanvas.getContext("2d");

      const tick = (now) => {
        if (!arActive || !camVideo || !arCanvas) return;
        const ctx = arCanvas.getContext("2d");
        const W = arCanvas.width, H = arCanvas.height;

        // Draw dynamic studio backdrop first if neural bg replace is on
        ctx.fillStyle = "#0b0d10";
        ctx.fillRect(0, 0, W, H);
        if (arBgReplace) {
          const gr = ctx.createLinearGradient(0, 0, W, H);
          gr.addColorStop(0, "#101824");
          gr.addColorStop(0.55, "#191f2a");
          gr.addColorStop(1, "#ff5a36");
          ctx.fillStyle = gr;
          ctx.fillRect(0, 0, W, H);
        }

        // Compute cover-fit mirrored selfie frame
        const vw = camVideo.videoWidth || 360;
        const vh = camVideo.videoHeight || 640;
        const sc = Math.max(W / vw, H / vh);
        const dw = vw * sc, dh = vh * sc;
        const dx = (W - dw) / 2, dy = (H - dh) / 2;

        mctx.save();
        mctx.clearRect(0, 0, W, H);
        mctx.translate(W, 0);
        mctx.scale(-1, 1);
        mctx.drawImage(camVideo, dx, dy, dw, dh);
        mctx.restore();

        // Neural background segmentation if loaded
        if (arBgReplace && videoSegmenter && camVideo.readyState >= 2) {
          try {
            const segRes = videoSegmenter.segmentForVideo(camVideo, now);
            const masks = segRes.confidenceMasks;
            if (masks && masks.length) {
              const maskObj = masks.length > 1 ? masks[1] : masks[0];
              const conf = maskObj.getAsFloat32Array();
              const mw = maskObj.width, mh = maskObj.height;
              const frame = mctx.getImageData(0, 0, W, H);
              const fd = frame.data;
              for (let y = 0; y < H; y++) {
                const my = Math.min(mh - 1, Math.floor((y / H) * mh));
                for (let x = 0; x < W; x++) {
                  // Mirror X for selfie alignment
                  const mx = Math.min(mw - 1, Math.floor(((W - 1 - x) / W) * mw));
                  const p = conf[my * mw + mx];
                  const a = p <= 0.3 ? 0 : p >= 0.7 ? 255 : Math.round(((p - 0.3) / 0.4) * 255);
                  fd[(y * W + x) * 4 + 3] = a;
                }
              }
              mctx.putImageData(frame, 0, 0);
              masks.forEach(m => m.close && m.close());
            }
          } catch (e) {}
        }

        ctx.drawImage(maskCanvas, 0, 0);

        // 468-Point Face Mesh + 52 Blendshape Triggers
        if (faceLandmarkerVid && camVideo.readyState >= 2) {
          try {
            const fres = faceLandmarkerVid.detectForVideo(camVideo, now);
            if (fres && fres.faceLandmarks && fres.faceLandmarks.length) {
              // Mirror landmark X coordinates to match mirrored selfie canvas
              const mirrored = fres.faceLandmarks[0].map((pt) => ({ x: 1 - pt.x, y: pt.y, z: pt.z }));
              let jawOpen = 0, blink = 0, browUp = 0;
              if (fres.faceBlendshapes && fres.faceBlendshapes[0] && fres.faceBlendshapes[0].categories) {
                for (const c of fres.faceBlendshapes[0].categories) {
                  if (c.categoryName === "jawOpen") jawOpen = c.score;
                  if (c.categoryName === "eyeBlinkLeft" || c.categoryName === "eyeBlinkRight") blink = Math.max(blink, c.score);
                  if (c.categoryName === "browInnerUp") browUp = c.score;
                }
              }
              lastBlendshapes = { jawOpen, blink, browUp };
              drawArAccessoryOnCtx(ctx, mirrored, W, H, arOverlayPreset, lastBlendshapes);

              if (jawOpen > 0.46 && now - lastTriggerMs > 900) {
                lastTriggerMs = now;
                if (window.BeatAudio) window.BeatAudio.playSfx("horn");
                S.beatPulse = 1.0;
                S.haptic(25);
              }
            }
          } catch (e) {}
        }

        // AR HUD badge
        ctx.fillStyle = "rgba(11,13,16,0.72)";
        ctx.beginPath(); ctx.roundRect(10, 10, 162, 24, 12); ctx.fill();
        ctx.fillStyle = "#14d9b5";
        ctx.font = "700 10px ui-monospace, monospace";
        ctx.fillText(`AR LIVE · ${arOverlayPreset.toUpperCase()} · JAW:${Math.round(lastBlendshapes.jawOpen * 100)}%`, 18, 25);

        arRaf = requestAnimationFrame(tick);
      };
      arRaf = requestAnimationFrame(tick);
      S.toast("📷 Live AR Camera ON — open mouth to trigger Beat Drop!");
      return true;
    } catch (err) {
      arActive = false;
      S.toast("Camera blocked/unavailable: " + (err && err.message ? err.message : "denied"));
      return false;
    }
  }

  function captureLiveArToCutout() {
    const arCanvas = document.getElementById("cutoutCanvas");
    if (!arCanvas || !window.CutoutStudio) return;
    const snap = document.createElement("canvas");
    snap.width = arCanvas.width; snap.height = arCanvas.height;
    snap.getContext("2d").drawImage(arCanvas, 0, 0);
    stopLiveArCamera();
    window.CutoutStudio.replaceWithCanvas(snap, "AR Selfie Capture");
    S.toast("Captured AR Selfie onto CutOut stage!");
  }

  function stopLiveArCamera() {
    arActive = false;
    cancelAnimationFrame(arRaf);
    if (camStream) {
      camStream.getTracks().forEach((t) => t.stop());
      camStream = null;
    }
    camVideo = null;
    if (window.CutoutStudio) window.CutoutStudio.renderStage();
  }

  window.NeuralVision = {
    runNeuralSegmentOnSelected,
    snapArToPhotoLayer,
    startLiveArCamera,
    stopLiveArCamera,
    captureLiveArToCutout,
    isArActive: () => arActive,
    setArPreset: (p) => { arOverlayPreset = p; },
    getArPreset: () => arOverlayPreset,
    toggleArBgReplace: () => { arBgReplace = !arBgReplace; return arBgReplace; },
    isArBgReplace: () => arBgReplace,
    getBlendshapes: () => lastBlendshapes
  };
})();
