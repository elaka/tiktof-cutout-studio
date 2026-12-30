(function () {
  "use strict";

  const S = window.StudioState;
  const STAGE_W = 360;
  const STAGE_H = 640;
  const cutoutCanvas = document.getElementById("cutoutCanvas");
  const ctx = cutoutCanvas.getContext("2d");
  cutoutCanvas.width = STAGE_W;
  cutoutCanvas.height = STAGE_H;

  let activeDockTab = "matte";
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };
  let layerStart = { x: 0, y: 0 };
  let isBrushing = false;
  let undoStack = [];
  let bgTime = 0;

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function createSampleSubject(kind) {
    const c = makeCanvas(280, 340);
    const g = c.getContext("2d");
    if (kind === "bot") {
      g.fillStyle = "#19d47b"; // chroma-friendly studio backdrop
      g.fillRect(0, 0, 280, 340);
      // Drop studio shadow floor
      g.fillStyle = "#15b568";
      g.beginPath();
      g.ellipse(140, 294, 72, 16, 0, 0, Math.PI * 2);
      g.fill();
      // Robot character body
      g.fillStyle = "#1e2530";
      g.strokeStyle = "#f3f4f6";
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(74, 152, 132, 114, 24);
      g.fill();
      g.stroke();
      // Chest core
      g.fillStyle = "#ff5a36";
      g.beginPath();
      g.arc(140, 206, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#f5b942";
      g.beginPath();
      g.arc(140, 206, 9, 0, Math.PI * 2);
      g.fill();
      // Head
      g.fillStyle = "#f3f4f6";
      g.beginPath();
      g.roundRect(68, 56, 144, 92, 26);
      g.fill();
      g.fillStyle = "#10141a";
      g.beginPath();
      g.roundRect(86, 76, 108, 48, 12);
      g.fill();
      // Glowing teal eyes
      g.fillStyle = "#14d9b5";
      g.beginPath();
      g.arc(116, 100, 11, 0, Math.PI * 2);
      g.arc(164, 100, 11, 0, Math.PI * 2);
      g.fill();
      // Antenna
      g.strokeStyle = "#ff5a36";
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(140, 56);
      g.lineTo(140, 26);
      g.stroke();
      g.fillStyle = "#ff5a36";
      g.beginPath();
      g.arc(140, 22, 10, 0, Math.PI * 2);
      g.fill();
      // Arms & legs
      g.fillStyle = "#242c37";
      g.beginPath();
      g.roundRect(38, 166, 32, 68, 14);
      g.roundRect(210, 166, 32, 68, 14);
      g.roundRect(92, 264, 34, 42, 10);
      g.roundRect(154, 264, 34, 42, 10);
      g.fill();
    } else if (kind === "sneaker") {
      g.fillStyle = "#2563eb";
      g.fillRect(0, 0, 280, 340);
      g.save();
      g.translate(140, 180);
      g.rotate(-0.18);
      // Sole
      g.fillStyle = "#f3f4f6";
      g.beginPath();
      g.roundRect(-105, 16, 210, 34, 12);
      g.fill();
      // Upper
      g.fillStyle = "#ff5a36";
      g.beginPath();
      g.moveTo(-98, 22);
      g.lineTo(-78, -54);
      g.lineTo(-22, -62);
      g.lineTo(16, -24);
      g.lineTo(96, -8);
      g.lineTo(100, 22);
      g.closePath();
      g.fill();
      // Teal stripe
      g.fillStyle = "#14d9b5";
      g.beginPath();
      g.moveTo(-64, 4);
      g.lineTo(18, -14);
      g.lineTo(66, 8);
      g.lineTo(-50, 16);
      g.closePath();
      g.fill();
      g.restore();
    }
    return c;
  }

  function addLayerFromCanvas(sourceCanvas, name, opts) {
    const orig = makeCanvas(sourceCanvas.width, sourceCanvas.height);
    orig.getContext("2d").drawImage(sourceCanvas, 0, 0);
    const work = makeCanvas(sourceCanvas.width, sourceCanvas.height);
    work.getContext("2d").drawImage(sourceCanvas, 0, 0);

    const layer = Object.assign({
      id: S.uid("lyr"),
      name: name || "CutOut Layer",
      origCanvas: orig,
      workCanvas: work,
      outlinedCanvas: null,
      x: STAGE_W / 2,
      y: STAGE_H * 0.48,
      scale: Math.min(250 / sourceCanvas.width, 320 / sourceCanvas.height, 1.15),
      rotation: 0,
      opacity: 1,
      blendMode: "source-over",
      visible: true,
      dirtyOutline: true
    }, opts || {});

    S.cutoutLayers.push(layer);
    S.selectedLayerId = layer.id;
    pushUndoSnapshot(layer);
    renderStage();
    renderDock();
    return layer;
  }

  function getSelectedLayer() {
    return S.cutoutLayers.find(l => l.id === S.selectedLayerId) || S.cutoutLayers[S.cutoutLayers.length - 1] || null;
  }

  function pushUndoSnapshot(layer) {
    if (!layer) return;
    const snap = makeCanvas(layer.workCanvas.width, layer.workCanvas.height);
    snap.getContext("2d").drawImage(layer.workCanvas, 0, 0);
    undoStack.push({ layerId: layer.id, canvas: snap });
    if (undoStack.length > 10) undoStack.shift();
  }

  function undoMatte() {
    if (undoStack.length < 2) {
      S.toast("Nothing more to undo");
      return;
    }
    undoStack.pop();
    const prev = undoStack[undoStack.length - 1];
    const layer = S.cutoutLayers.find(l => l.id === prev.layerId);
    if (!layer) return;
    const wctx = layer.workCanvas.getContext("2d");
    wctx.clearRect(0, 0, layer.workCanvas.width, layer.workCanvas.height);
    wctx.drawImage(prev.canvas, 0, 0);
    layer.dirtyOutline = true;
    renderStage();
    S.toast("Undid last matte edit");
  }

  function colorDistSq(r1, g1, b1, r2, g2, b2) {
    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;
    return dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11;
  }

  function sampleBorderColor(data, w, h) {
    let rs = 0, gs = 0, bs = 0, count = 0;
    const step = Math.max(2, Math.floor(Math.min(w, h) / 40));
    for (let x = 0; x < w; x += step) {
      for (const y of [2, h - 3]) {
        const i = (y * w + x) * 4;
        rs += data[i]; gs += data[i + 1]; bs += data[i + 2]; count++;
      }
    }
    for (let y = 0; y < h; y += step) {
      for (const x of [2, w - 3]) {
        const i = (y * w + x) * 4;
        rs += data[i]; gs += data[i + 1]; bs += data[i + 2]; count++;
      }
    }
    return [rs / count, gs / count, bs / count];
  }

  function featherAlpha(data, w, h, radius) {
    if (radius <= 0) return;
    const alphaCopy = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) alphaCopy[i] = data[i * 4 + 3];
    const r = Math.min(4, Math.max(1, Math.round(radius)));
    for (let y = r; y < h - r; y++) {
      for (let x = r; x < w - r; x++) {
        const idx = y * w + x;
        const a0 = alphaCopy[idx];
        // Only blur edge band for speed and crisp interiors
        if (a0 === 0 || a0 === 255) {
          const near = alphaCopy[idx - 1] !== a0 || alphaCopy[idx + 1] !== a0 || alphaCopy[idx - w] !== a0 || alphaCopy[idx + w] !== a0;
          if (!near) continue;
        }
        let sum = 0, cnt = 0;
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            sum += alphaCopy[(y + dy) * w + (x + dx)];
            cnt++;
          }
        }
        data[idx * 4 + 3] = Math.round(sum / cnt);
      }
    }
  }

  function runAutoCutout() {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot(layer);
    const w = layer.workCanvas.width;
    const h = layer.workCanvas.height;
    const wctx = layer.workCanvas.getContext("2d");
    const img = wctx.getImageData(0, 0, w, h);
    const d = img.data;
    const [br, bg, bb] = sampleBorderColor(d, w, h);
    const tol = S.cutoutTolerance * 1.15;
    const tolSq = tol * tol;
    const softSq = (tol + 24) * (tol + 24);
    const cx = w / 2, cy = h / 2;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const dist = colorDistSq(d[i], d[i + 1], d[i + 2], br, bg, bb);
        const edgeDist = Math.hypot((x - cx) / cx, (y - cy) / cy);
        const bias = edgeDist < 0.55 ? 0.72 : 1.05;
        const eff = dist / (bias * bias);
        if (eff < tolSq) {
          d[i + 3] = 0;
        } else if (eff < softSq) {
          const t = (eff - tolSq) / (softSq - tolSq);
          d[i + 3] = Math.round(d[i + 3] * t);
        }
      }
    }
    featherAlpha(d, w, h, S.cutoutFeather);
    wctx.putImageData(img, 0, 0);
    layer.dirtyOutline = true;
    renderStage();
    if (window.BeatAudio) window.BeatAudio.playSnip();
    if (window.Psychology) window.Psychology.reward("cutout", 24, "Snip!");
    S.haptic(20);
    S.toast("Auto CutOut matte applied");
  }

  function runChromaKey(targetRgb) {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot(layer);
    const w = layer.workCanvas.width;
    const h = layer.workCanvas.height;
    const wctx = layer.workCanvas.getContext("2d");
    const img = wctx.getImageData(0, 0, w, h);
    const d = img.data;
    const [tr, tg, tb] = targetRgb;
    const tolSq = Math.pow(S.cutoutTolerance * 1.45, 2);
    for (let i = 0; i < d.length; i += 4) {
      if (colorDistSq(d[i], d[i + 1], d[i + 2], tr, tg, tb) < tolSq) {
        d[i + 3] = 0;
      }
    }
    featherAlpha(d, w, h, S.cutoutFeather);
    wctx.putImageData(img, 0, 0);
    layer.dirtyOutline = true;
    renderStage();
    S.toast("Chroma key removed");
  }

  function runMagicWandAt(layer, lx, ly) {
    const px = Math.round(lx);
    const py = Math.round(ly);
    const w = layer.workCanvas.width;
    const h = layer.workCanvas.height;
    if (px < 0 || px >= w || py < 0 || py >= h) return;

    pushUndoSnapshot(layer);
    const wctx = layer.workCanvas.getContext("2d");
    const img = wctx.getImageData(0, 0, w, h);
    const d = img.data;
    const startIdx = (py * w + px) * 4;
    const sr = d[startIdx], sg = d[startIdx + 1], sb = d[startIdx + 2];
    const tolSq = Math.pow(S.cutoutTolerance * 1.2, 2);

    const visited = new Uint8Array(w * h);
    const stack = [px, py];
    let removed = 0;
    while (stack.length) {
      const y = stack.pop();
      const x = stack.pop();
      const p = y * w + x;
      if (visited[p]) continue;
      visited[p] = 1;
      const i = p * 4;
      if (d[i + 3] === 0) continue;
      if (colorDistSq(d[i], d[i + 1], d[i + 2], sr, sg, sb) <= tolSq) {
        d[i + 3] = 0;
        removed++;
        if (x > 0) stack.push(x - 1, y);
        if (x < w - 1) stack.push(x + 1, y);
        if (y > 0) stack.push(x, y - 1);
        if (y < h - 1) stack.push(x, y + 1);
      }
    }
    featherAlpha(d, w, h, Math.min(S.cutoutFeather, 2));
    wctx.putImageData(img, 0, 0);
    layer.dirtyOutline = true;
    renderStage();
    S.haptic(16);
    S.toast("Magic Wand cleared " + removed + " px");
  }

  function paintBrushAt(layer, lx, ly, restore) {
    const wctx = layer.workCanvas.getContext("2d");
    const r = S.cutoutBrushSize;
    if (!restore) {
      wctx.save();
      wctx.globalCompositeOperation = "destination-out";
      wctx.beginPath();
      wctx.arc(lx, ly, r, 0, Math.PI * 2);
      wctx.fill();
      wctx.restore();
    } else {
      wctx.save();
      wctx.beginPath();
      wctx.arc(lx, ly, r, 0, Math.PI * 2);
      wctx.clip();
      wctx.drawImage(layer.origCanvas, 0, 0);
      wctx.restore();
    }
    layer.dirtyOutline = true;
    renderStage();
  }

  function resetLayerMatte() {
    const layer = getSelectedLayer();
    if (!layer) return;
    pushUndoSnapshot(layer);
    const wctx = layer.workCanvas.getContext("2d");
    wctx.clearRect(0, 0, layer.workCanvas.width, layer.workCanvas.height);
    wctx.drawImage(layer.origCanvas, 0, 0);
    layer.dirtyOutline = true;
    renderStage();
    S.toast("Restored original image");
  }

  function screenToStage(clientX, clientY) {
    const rect = cutoutCanvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * STAGE_W,
      y: ((clientY - rect.top) / rect.height) * STAGE_H
    };
  }

  function stageToLayer(layer, sx, sy) {
    const dx = sx - layer.x;
    const dy = sy - layer.y;
    const rad = (-layer.rotation * Math.PI) / 180;
    const rx = (dx * Math.cos(rad) - dy * Math.sin(rad)) / layer.scale;
    const ry = (dx * Math.sin(rad) + dy * Math.cos(rad)) / layer.scale;
    return {
      x: rx + layer.workCanvas.width / 2,
      y: ry + layer.workCanvas.height / 2
    };
  }

  function ensureOutlinedCanvas(layer) {
    const pad = 20;
    const sw = layer.workCanvas.width;
    const sh = layer.workCanvas.height;
    const ow = sw + pad * 2;
    const oh = sh + pad * 2;
    if (!layer.outlinedCanvas) {
      layer.outlinedCanvas = makeCanvas(ow, oh);
    }
    const strokeW = S.cutoutStrokeWidth;
    const sig = `${strokeW}|${S.cutoutStrokeColor}|${S.cutoutShadow ? 1 : 0}`;
    if (!layer.dirtyOutline && layer.outlineSig === sig) return layer.outlinedCanvas;

    const oc = layer.outlinedCanvas;
    const octx = oc.getContext("2d");
    octx.clearRect(0, 0, ow, oh);

    if (strokeW > 0) {
      // Alpha-tinted silhouette stamp around radial directions = true crisp die-cut contour
      const sil = makeCanvas(sw, sh);
      const sctx = sil.getContext("2d");
      sctx.drawImage(layer.workCanvas, 0, 0);
      sctx.globalCompositeOperation = "source-in";
      sctx.fillStyle = S.cutoutStrokeColor;
      sctx.fillRect(0, 0, sw, sh);

      octx.save();
      if (S.cutoutShadow) {
        octx.shadowColor = "rgba(0,0,0,0.52)";
        octx.shadowBlur = 12;
        octx.shadowOffsetY = 6;
      }
      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        octx.drawImage(sil, pad + Math.cos(ang) * strokeW, pad + Math.sin(ang) * strokeW);
      }
      octx.restore();
    } else if (S.cutoutShadow) {
      octx.save();
      octx.shadowColor = "rgba(0,0,0,0.52)";
      octx.shadowBlur = 14;
      octx.shadowOffsetY = 7;
      octx.drawImage(layer.workCanvas, pad, pad);
      octx.restore();
      layer.outlineSig = sig;
      layer.dirtyOutline = false;
      return oc;
    }

    octx.drawImage(layer.workCanvas, pad, pad);
    layer.outlineSig = sig;
    layer.dirtyOutline = false;
    return oc;
  }

  function drawBackdrop(targetCtx, w, h, t) {
    const mode = S.cutoutBackdrop;
    if (mode === "transparent") return;
    if (mode === "sunset") {
      const g = targetCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1c1917");
      g.addColorStop(0.55, "#b3472d");
      g.addColorStop(1, "#f5b942");
      targetCtx.fillStyle = g;
      targetCtx.fillRect(0, 0, w, h);
      for (let i = 0; i < 6; i++) {
        const bx = ((i * 77 + Math.sin(t + i) * 24) % w);
        const by = ((i * 119 + Math.cos(t * 0.7 + i) * 18) % h);
        targetCtx.fillStyle = "rgba(255, 232, 180, 0.14)";
        targetCtx.beginPath();
        targetCtx.arc(bx, by, 34 + (i % 3) * 18, 0, Math.PI * 2);
        targetCtx.fill();
      }
    } else if (mode === "tokyo") {
      const g = targetCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#091017");
      g.addColorStop(0.5, "#0d2b32");
      g.addColorStop(1, "#1c1412");
      targetCtx.fillStyle = g;
      targetCtx.fillRect(0, 0, w, h);
      for (let i = 0; i < 10; i++) {
        const x = ((i * 49) % w);
        const y = ((i * 71 + t * 28) % h);
        targetCtx.fillStyle = i % 2 === 0 ? "rgba(20, 217, 181, 0.22)" : "rgba(255, 90, 54, 0.2)";
        targetCtx.beginPath();
        targetCtx.arc(x, y, 22 + (i % 3) * 16, 0, Math.PI * 2);
        targetCtx.fill();
      }
    } else if (mode === "paper") {
      targetCtx.fillStyle = "#efeae0";
      targetCtx.fillRect(0, 0, w, h);
      targetCtx.fillStyle = "rgba(20,24,31,0.05)";
      for (let i = 0; i < 24; i++) {
        targetCtx.fillRect((i * 53) % w, (i * 89) % h, 26, 2);
      }
      targetCtx.strokeStyle = "rgba(255, 90, 54, 0.35)";
      targetCtx.lineWidth = 4;
      targetCtx.strokeRect(14, 14, w - 28, h - 28);
    } else if (mode === "coral") {
      targetCtx.fillStyle = "#ff5a36";
      targetCtx.fillRect(0, 0, w, h);
      targetCtx.fillStyle = "rgba(11,13,16,0.14)";
      targetCtx.beginPath();
      targetCtx.arc(w * 0.5, h * 0.48, w * 0.42, 0, Math.PI * 2);
      targetCtx.fill();
    } else {
      targetCtx.fillStyle = "#0e1217";
      targetCtx.fillRect(0, 0, w, h);
    }
  }

  function composeStageTo(targetCtx, w, h, t, opts) {
    const o = opts || {};
    targetCtx.save();
    targetCtx.clearRect(0, 0, w, h);
    const sx = w / STAGE_W;
    const sy = h / STAGE_H;
    targetCtx.scale(sx, sy);

    if (!o.transparentOnly) {
      drawBackdrop(targetCtx, STAGE_W, STAGE_H, t || bgTime);
    }

    if (S.cutoutDuetBgCanvas && S.cutoutDuetMode === "split" && !o.transparentOnly) {
      targetCtx.drawImage(S.cutoutDuetBgCanvas, 0, 0, STAGE_W / 2, STAGE_H);
      targetCtx.strokeStyle = "#14d9b5";
      targetCtx.lineWidth = 3;
      targetCtx.beginPath();
      targetCtx.moveTo(STAGE_W / 2, 0);
      targetCtx.lineTo(STAGE_W / 2, STAGE_H);
      targetCtx.stroke();
    } else if (S.cutoutDuetBgCanvas && S.cutoutDuetMode === "pip" && !o.transparentOnly) {
      targetCtx.drawImage(S.cutoutDuetBgCanvas, 0, 0, STAGE_W, STAGE_H);
    }

    const pulse = o.pulse || 0;
    for (const layer of S.cutoutLayers) {
      if (!layer.visible) continue;
      const drawSrc = ensureOutlinedCanvas(layer);
      targetCtx.save();
      targetCtx.globalAlpha = layer.opacity;
      targetCtx.globalCompositeOperation = layer.blendMode || "source-over";
      targetCtx.translate(layer.x + (o.offsetX || 0), layer.y + (o.offsetY || 0));
      targetCtx.rotate(((layer.rotation + (o.rotDelta || 0)) * Math.PI) / 180);
      const effScale = layer.scale * (o.scaleMul || 1) * (1 + pulse * 0.08);
      targetCtx.scale(effScale, effScale);
      targetCtx.drawImage(drawSrc, -drawSrc.width / 2, -drawSrc.height / 2);
      targetCtx.restore();
    }

    if (o.showSelectionBox) {
      const sel = getSelectedLayer();
      if (sel && sel.visible) {
        targetCtx.save();
        targetCtx.translate(sel.x, sel.y);
        targetCtx.rotate((sel.rotation * Math.PI) / 180);
        const bw = sel.workCanvas.width * sel.scale;
        const bh = sel.workCanvas.height * sel.scale;
        targetCtx.strokeStyle = "#14d9b5";
        targetCtx.lineWidth = 1.5;
        targetCtx.setLineDash([5, 4]);
        targetCtx.strokeRect(-bw / 2, -bh / 2, bw, bh);
        targetCtx.restore();
      }
    }
    if (S.cutoutLayers.length === 0 && o.showSelectionBox) {
      targetCtx.save();
      targetCtx.fillStyle = "rgba(11,13,16,0.55)";
      targetCtx.beginPath();
      targetCtx.roundRect(42, STAGE_H / 2 - 46, STAGE_W - 84, 92, 16);
      targetCtx.fill();
      targetCtx.fillStyle = "#f3f4f6";
      targetCtx.font = "700 15px -apple-system, BlinkMacSystemFont, sans-serif";
      targetCtx.textAlign = "center";
      targetCtx.fillText("Canvas Cleared", STAGE_W / 2, STAGE_H / 2 - 8);
      targetCtx.fillStyle = "#9ca3af";
      targetCtx.font = "500 12px -apple-system, BlinkMacSystemFont, sans-serif";
      targetCtx.fillText("Tap 📷 Change above or pick a Sample", STAGE_W / 2, STAGE_H / 2 + 18);
      targetCtx.restore();
    }

    targetCtx.restore();
  }

  function renderStage() {
    composeStageTo(ctx, STAGE_W, STAGE_H, bgTime, { showSelectionBox: true, pulse: S.beatPulse });
  }

  function updateHint() {
    const el = document.getElementById("cutoutHint");
    if (!el) return;
    if (S.cutoutLayers.length === 0) el.textContent = "Cleared · Tap 📷 Change to load a new image";
    else if (S.cutoutTool === "move") el.textContent = "Drag layer · Tap 📷 Change or 🗑 Clear above";
    else if (S.cutoutTool === "wand") el.textContent = "Tap any background region to flood-fill remove";
    else if (S.cutoutTool === "erase") el.textContent = "Paint to erase pixels manually";
    else el.textContent = "Paint to restore original pixels";
  }

  function renderDock() {
    updateHint();
    document.querySelectorAll("#cutoutDockTabs .dock-tab").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.ctab === activeDockTab);
    });
    const body = document.getElementById("cutoutDockBody");
    body.innerHTML = "";

    if (activeDockTab === "matte") {
      const tools = [
        { id: "move", emo: "✋", label: "Move" },
        { id: "wand", emo: "🪄", label: "Wand" },
        { id: "erase", emo: "🧽", label: "Erase" },
        { id: "restore", emo: "🖌", label: "Restore" }
      ];
      const grid = document.createElement("div");
      grid.className = "tool-grid";
      tools.forEach(t => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "tool-card" + (S.cutoutTool === t.id ? " active" : "");
        b.innerHTML = `<span class="emo">${t.emo}</span><span>${t.label}</span>`;
        b.addEventListener("click", () => {
          S.cutoutTool = t.id;
          renderDock();
        });
        grid.appendChild(b);
      });
      body.appendChild(grid);

      const actionRow = document.createElement("div");
      actionRow.className = "row-gap";
      actionRow.innerHTML = `
        <button type="button" class="chip-btn primary-teal" id="btnNeuralCut" title="MediaPipe Neural AI Subject Matting">🧠 Neural Cut</button>
        <button type="button" class="chip-btn primary" id="btnAutoCut">⚡ Auto Cut</button>
        <button type="button" class="chip-btn" id="btnChromaGreen">Key Green</button>
        <button type="button" class="chip-btn" id="btnMatteUndo">Undo</button>
      `;
      body.appendChild(actionRow);

      const arOn = window.NeuralVision && window.NeuralVision.isArActive();
      const curAr = window.NeuralVision ? window.NeuralVision.getArPreset() : "visor";
      const arRow = document.createElement("div");
      arRow.className = "row-gap";
      arRow.innerHTML = `
        <button type="button" class="chip-btn ${arOn ? "primary" : ""}" id="btnLiveArCam">${arOn ? "■ Stop AR Cam" : "📷 Live AR Cam"}</button>
        ${arOn ? `<button type="button" class="chip-btn primary-teal" id="btnSnapArCam">📸 Capture AR</button>` : `<button type="button" class="chip-btn" id="btnFaceArSnap" title="Lock 468-pt AR sticker onto face">🎭 Face AR</button>`}
        <select class="select-input" id="selArPreset" style="width:auto;padding:4px 8px;height:30px;">
          <option value="visor" ${curAr === "visor" ? "selected" : ""}>Visor</option>
          <option value="crown" ${curAr === "crown" ? "selected" : ""}>Crown</option>
          <option value="laser" ${curAr === "laser" ? "selected" : ""}>Laser Eyes</option>
          <option value="halo" ${curAr === "halo" ? "selected" : ""}>Neon Halo</option>
        </select>
        <button type="button" class="chip-btn" id="btnMatteReset">Reset</button>
      `;
      body.appendChild(arRow);

      const tolRow = document.createElement("div");
      tolRow.className = "control-row";
      tolRow.innerHTML = `<span class="control-label">Tolerance</span><input type="range" id="rngTol" min="5" max="95" value="${S.cutoutTolerance}"><span class="control-val" id="valTol">${S.cutoutTolerance}</span>`;
      body.appendChild(tolRow);

      const feaRow = document.createElement("div");
      feaRow.className = "control-row";
      feaRow.innerHTML = `<span class="control-label">Feather</span><input type="range" id="rngFea" min="0" max="4" value="${S.cutoutFeather}"><span class="control-val" id="valFea">${S.cutoutFeather}px</span>`;
      body.appendChild(feaRow);

      const brRow = document.createElement("div");
      brRow.className = "control-row";
      brRow.innerHTML = `<span class="control-label">Brush</span><input type="range" id="rngBrush" min="6" max="50" value="${S.cutoutBrushSize}"><span class="control-val" id="valBrush">${S.cutoutBrushSize}px</span>`;
      body.appendChild(brRow);

      const mediaRow = document.createElement("div");
      mediaRow.className = "row-gap";
      mediaRow.innerHTML = `
        <button type="button" class="chip-btn primary-teal" id="btnUploadCutout">📷 Change Photo</button>
        <button type="button" class="chip-btn" id="btnLoadSampleBot">Sample Bot</button>
        <button type="button" class="chip-btn" id="btnLoadSampleShoe">Sample Shoe</button>
      `;
      body.appendChild(mediaRow);

      body.querySelector("#btnNeuralCut").addEventListener("click", () => {
        if (window.NeuralVision) window.NeuralVision.runNeuralSegmentOnSelected();
      });
      body.querySelector("#btnLiveArCam").addEventListener("click", async () => {
        if (!window.NeuralVision) return;
        await window.NeuralVision.startLiveArCamera();
        renderDock();
      });
      const snapBtn = body.querySelector("#btnSnapArCam");
      if (snapBtn) {
        snapBtn.addEventListener("click", () => {
          if (window.NeuralVision) window.NeuralVision.captureLiveArToCutout();
          renderDock();
        });
      }
      const faceBtn = body.querySelector("#btnFaceArSnap");
      if (faceBtn) {
        faceBtn.addEventListener("click", () => {
          if (window.NeuralVision) window.NeuralVision.snapArToPhotoLayer();
        });
      }
      body.querySelector("#selArPreset").addEventListener("change", (e) => {
        if (window.NeuralVision) window.NeuralVision.setArPreset(e.target.value);
      });
      body.querySelector("#btnAutoCut").addEventListener("click", runAutoCutout);
      body.querySelector("#btnChromaGreen").addEventListener("click", () => runChromaKey([25, 212, 123]));
      body.querySelector("#btnMatteUndo").addEventListener("click", undoMatte);
      body.querySelector("#btnMatteReset").addEventListener("click", resetLayerMatte);
      body.querySelector("#rngTol").addEventListener("input", e => {
        S.cutoutTolerance = Number(e.target.value);
        body.querySelector("#valTol").textContent = S.cutoutTolerance;
      });
      body.querySelector("#rngFea").addEventListener("input", e => {
        S.cutoutFeather = Number(e.target.value);
        body.querySelector("#valFea").textContent = S.cutoutFeather + "px";
      });
      body.querySelector("#rngBrush").addEventListener("input", e => {
        S.cutoutBrushSize = Number(e.target.value);
        body.querySelector("#valBrush").textContent = S.cutoutBrushSize + "px";
      });
      body.querySelector("#btnUploadCutout").addEventListener("click", () => {
        window.__uploadTarget = "cutout-replace";
        document.getElementById("globalMediaInput").click();
      });
      body.querySelector("#btnLoadSampleBot").addEventListener("click", () => {
        replaceWithCanvas(createSampleSubject("bot"), "Cyber Bot");
        S.toast("Loaded fresh Bot — tap Neural Cut or Auto Cut!");
      });
      body.querySelector("#btnLoadSampleShoe").addEventListener("click", () => {
        replaceWithCanvas(createSampleSubject("sneaker"), "Pop Sneaker");
        S.toast("Loaded fresh Sneaker — tap Neural Cut or Auto Cut!");
      });
    } else if (activeDockTab === "sticker") {
      const strokeRow = document.createElement("div");
      strokeRow.className = "control-row";
      strokeRow.innerHTML = `<span class="control-label">Die-Cut</span><input type="range" id="rngStroke" min="0" max="14" value="${S.cutoutStrokeWidth}"><span class="control-val" id="valStroke">${S.cutoutStrokeWidth}px</span>`;
      body.appendChild(strokeRow);

      const colors = ["#FFFFFF", "#FF5A36", "#14D9B5", "#F5B942", "#0B0D10"];
      const swRow = document.createElement("div");
      swRow.className = "swatch-row";
      colors.forEach(col => {
        const s = document.createElement("button");
        s.type = "button";
        s.className = "swatch" + (S.cutoutStrokeColor === col ? " active" : "");
        s.style.background = col;
        s.title = "Outline " + col;
        s.addEventListener("click", () => {
          S.cutoutStrokeColor = col;
          S.cutoutLayers.forEach(l => l.dirtyOutline = true);
          renderStage();
          renderDock();
        });
        swRow.appendChild(s);
      });
      const shLabel = document.createElement("label");
      shLabel.className = "check-label";
      shLabel.style.marginLeft = "auto";
      shLabel.innerHTML = `<input type="checkbox" id="chkShadow" ${S.cutoutShadow ? "checked" : ""}> Drop Shadow`;
      swRow.appendChild(shLabel);
      body.appendChild(swRow);

      const bgLabel = document.createElement("div");
      bgLabel.className = "mini-note";
      bgLabel.textContent = "Motion Backdrop";
      body.appendChild(bgLabel);

      const bgs = [
        { id: "transparent", name: "PNG" },
        { id: "sunset", name: "Sunset" },
        { id: "tokyo", name: "Tokyo" },
        { id: "paper", name: "Paper" },
        { id: "coral", name: "Coral" },
        { id: "noir", name: "Noir" }
      ];
      const bgRow = document.createElement("div");
      bgRow.className = "pill-toggle-row";
      bgs.forEach(bg => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "chip-btn" + (S.cutoutBackdrop === bg.id ? " active" : "");
        btn.textContent = bg.name;
        btn.addEventListener("click", () => {
          S.cutoutBackdrop = bg.id;
          renderStage();
          renderDock();
        });
        bgRow.appendChild(btn);
      });
      body.appendChild(bgRow);

      body.querySelector("#rngStroke").addEventListener("input", e => {
        S.cutoutStrokeWidth = Number(e.target.value);
        S.cutoutLayers.forEach(l => l.dirtyOutline = true);
        body.querySelector("#valStroke").textContent = S.cutoutStrokeWidth + "px";
        renderStage();
      });
      body.querySelector("#chkShadow").addEventListener("change", e => {
        S.cutoutShadow = e.target.checked;
        S.cutoutLayers.forEach(l => l.dirtyOutline = true);
        renderStage();
      });
    } else if (activeDockTab === "layers") {
      const sel = getSelectedLayer();
      if (sel) {
        const sRow = document.createElement("div");
        sRow.className = "control-row";
        sRow.innerHTML = `<span class="control-label">Scale</span><input type="range" id="rngScale" min="20" max="280" value="${Math.round(sel.scale * 100)}"><span class="control-val" id="valScale">${Math.round(sel.scale * 100)}%</span>`;
        body.appendChild(sRow);

        const rRow = document.createElement("div");
        rRow.className = "control-row";
        rRow.innerHTML = `<span class="control-label">Rotate</span><input type="range" id="rngRot" min="-180" max="180" value="${Math.round(sel.rotation)}"><span class="control-val" id="valRot">${Math.round(sel.rotation)}°</span>`;
        body.appendChild(rRow);

        const oRow = document.createElement("div");
        oRow.className = "control-row";
        oRow.innerHTML = `<span class="control-label">Opacity</span><input type="range" id="rngOp" min="10" max="100" value="${Math.round(sel.opacity * 100)}"><span class="control-val" id="valOp">${Math.round(sel.opacity * 100)}%</span>`;
        body.appendChild(oRow);

        const bRow = document.createElement("div");
        bRow.className = "control-row";
        const modes = ["source-over", "screen", "multiply", "overlay"];
        bRow.innerHTML = `<span class="control-label">Blend</span><select class="select-input" id="selBlend">${modes.map(m => `<option value="${m}" ${sel.blendMode === m ? "selected" : ""}>${m}</option>`).join("")}</select>`;
        body.appendChild(bRow);

        body.querySelector("#rngScale").addEventListener("input", e => {
          sel.scale = Number(e.target.value) / 100;
          body.querySelector("#valScale").textContent = e.target.value + "%";
          renderStage();
        });
        body.querySelector("#rngRot").addEventListener("input", e => {
          sel.rotation = Number(e.target.value);
          body.querySelector("#valRot").textContent = e.target.value + "°";
          renderStage();
        });
        body.querySelector("#rngOp").addEventListener("input", e => {
          sel.opacity = Number(e.target.value) / 100;
          body.querySelector("#valOp").textContent = e.target.value + "%";
          renderStage();
        });
        body.querySelector("#selBlend").addEventListener("change", e => {
          sel.blendMode = e.target.value;
          renderStage();
        });

        const alignRow = document.createElement("div");
        alignRow.className = "row-gap";
        alignRow.innerHTML = `
          <button type="button" class="chip-btn" id="btnLayerCenter">Center Stage</button>
          <button type="button" class="chip-btn" id="btnLayerResetTx">Reset Transform</button>
        `;
        body.appendChild(alignRow);
        alignRow.querySelector("#btnLayerCenter").addEventListener("click", () => {
          sel.x = STAGE_W / 2;
          sel.y = STAGE_H * 0.48;
          renderStage();
          S.toast("Centered layer");
        });
        alignRow.querySelector("#btnLayerResetTx").addEventListener("click", () => {
          sel.x = STAGE_W / 2;
          sel.y = STAGE_H * 0.48;
          sel.scale = 1.0;
          sel.rotation = 0;
          sel.opacity = 1;
          sel.blendMode = "source-over";
          renderStage();
          renderDock();
        });
      }

      const list = document.createElement("div");
      list.className = "layer-list";
      [...S.cutoutLayers].reverse().forEach(l => {
        const idx = S.cutoutLayers.indexOf(l);
        const row = document.createElement("div");
        row.className = "layer-item" + (l.id === S.selectedLayerId ? " selected" : "");
        row.innerHTML = `
          <span class="layer-name">${l.name}</span>
          <button type="button" class="chip-btn" data-act="up" title="Bring Forward">↑</button>
          <button type="button" class="chip-btn" data-act="dup" title="Duplicate">⧉</button>
          <button type="button" class="chip-btn danger" data-act="del" title="Delete">✕</button>
        `;
        row.addEventListener("click", e => {
          if (e.target.closest("button")) return;
          S.selectedLayerId = l.id;
          renderStage();
          renderDock();
        });
        row.querySelector('[data-act="up"]').addEventListener("click", () => {
          if (idx < S.cutoutLayers.length - 1) {
            const tmp = S.cutoutLayers[idx + 1];
            S.cutoutLayers[idx + 1] = l;
            S.cutoutLayers[idx] = tmp;
            renderStage();
            renderDock();
          }
        });
        row.querySelector('[data-act="dup"]').addEventListener("click", () => {
          addLayerFromCanvas(l.workCanvas, l.name + " Copy", { x: l.x + 22, y: l.y + 18, scale: l.scale * 0.9, rotation: l.rotation + 6 });
        });
        row.querySelector('[data-act="del"]').addEventListener("click", () => {
          S.cutoutLayers = S.cutoutLayers.filter(x => x.id !== l.id);
          S.selectedLayerId = S.cutoutLayers.length ? S.cutoutLayers[S.cutoutLayers.length - 1].id : null;
          if (window.BeatAudio) window.BeatAudio.playUiClick();
          renderStage();
          renderDock();
        });
        list.appendChild(row);
      });
      if (!S.cutoutLayers.length) {
        const empty = document.createElement("div");
        empty.className = "mini-note";
        empty.textContent = "No layers on canvas. Tap 📷 Change above to pick a photo.";
        list.appendChild(empty);
      }
      body.appendChild(list);
    } else if (activeDockTab === "stickers") {
      const packs = [
        { name: "FIRE", label: "Fire Tag", color: "#ff5a36" },
        { name: "LIVE", label: "Live Badge", color: "#14d9b5" },
        { name: "BOOM", label: "Comic Pop", color: "#f5b942" },
        { name: "STAR", label: "Star Burst", color: "#f3f4f6" },
        { name: "CROWN", label: "Gold Crown", color: "#f5b942" },
        { name: "BOLT", label: "Volt Bolt", color: "#14d9b5" },
        { name: "CUT", label: "Cut Stamp", color: "#ff5a36" },
        { name: "AI", label: "AI Seal", color: "#14d9b5" }
      ];
      const tray = document.createElement("div");
      tray.className = "sticker-tray";
      packs.forEach(p => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "sticker-btn";
        b.innerHTML = `<span style="color:${p.color};font-weight:900;font-size:13px;">${p.name}</span><span>${p.label}</span>`;
        b.addEventListener("click", () => {
          const c = buildBadgeSticker(p.name, p.color);
          addLayerFromCanvas(c, p.label, { x: STAGE_W * 0.5 + (Math.random() - 0.5) * 90, y: STAGE_H * 0.34 + (Math.random() - 0.5) * 70, scale: 0.9, rotation: (Math.random() - 0.5) * 18 });
          S.haptic(16);
          S.toast("Dropped " + p.label + " sticker");
        });
        tray.appendChild(b);
      });
      body.appendChild(tray);

      if (S.cutoutCustomStickers.length) {
        const note = document.createElement("div");
        note.className = "mini-note";
        note.textContent = "Minted & AI Stickers";
        body.appendChild(note);
        const ctray = document.createElement("div");
        ctray.className = "sticker-tray";
        S.cutoutCustomStickers.forEach(st => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "sticker-btn";
          b.innerHTML = `<span>★</span><span>${st.name}</span>`;
          b.addEventListener("click", () => {
            addLayerFromCanvas(st.canvas, st.name, { x: STAGE_W / 2, y: STAGE_H * 0.4, scale: 0.85 });
            S.toast("Added " + st.name);
          });
          ctray.appendChild(b);
        });
        body.appendChild(ctray);
      }
    } else if (activeDockTab === "export") {
      if (S.cutoutDuetBgCanvas) {
        const duetRow = document.createElement("div");
        duetRow.className = "row-gap";
        duetRow.innerHTML = `
          <button type="button" class="chip-btn ${S.cutoutDuetMode === "split" ? "active" : ""}" id="btnDuetSplit">Split Duet</button>
          <button type="button" class="chip-btn ${S.cutoutDuetMode === "pip" ? "active" : ""}" id="btnDuetPip">PiP Bg</button>
          <button type="button" class="chip-btn" id="btnDuetFG">Fg Sticker</button>
          <button type="button" class="chip-btn" id="btnDuetClear">Clear</button>
        `;
        body.appendChild(duetRow);
        body.querySelector("#btnDuetSplit").addEventListener("click", () => { S.cutoutDuetMode = "split"; renderStage(); renderDock(); });
        body.querySelector("#btnDuetPip").addEventListener("click", () => { S.cutoutDuetMode = "pip"; renderStage(); renderDock(); });
        body.querySelector("#btnDuetFG").addEventListener("click", () => {
          const small = makeCanvas(210, 320);
          small.getContext("2d").drawImage(S.cutoutDuetBgCanvas, 0, 0, small.width, small.height);
          addLayerFromCanvas(small, "Feed CutOut", { x: STAGE_W * 0.52, y: STAGE_H * 0.45, scale: 0.72, rotation: -4 });
          S.cutoutDuetBgCanvas = null;
          S.cutoutDuetMode = "none";
          activeDockTab = "matte";
          renderStage();
          renderDock();
          S.toast("Added Feed frame as foreground cutout layer!");
        });
        body.querySelector("#btnDuetClear").addEventListener("click", () => { S.cutoutDuetBgCanvas = null; S.cutoutDuetMode = "none"; renderStage(); renderDock(); });
      }

      const capInput = document.createElement("input");
      capInput.type = "text";
      capInput.className = "text-input";
      capInput.id = "publishCaptionInput";
      capInput.value = "Fresh CutOut Remix straight from Studio #cutout #tiktof";
      body.appendChild(capInput);

      const expRow = document.createElement("div");
      expRow.className = "row-gap";
      expRow.innerHTML = `
        <button type="button" class="btn-block btn-surface" id="btnExportTransparentPng">⬇ CutOut PNG</button>
        <button type="button" class="btn-block btn-coral" id="btnPublishFeed">🚀 Publish to Feed</button>
      `;
      body.appendChild(expRow);

      const shareRow = document.createElement("div");
      shareRow.className = "row-gap";
      shareRow.innerHTML = `
        <button type="button" class="btn-block btn-teal" id="btnShareCutoutTikTok">📤 Share to TikTok</button>
        <button type="button" class="btn-block btn-surface" id="btnCutoutOpenHooks">🔥 Viral Hooks</button>
      `;
      body.appendChild(shareRow);

      const sendTl = document.createElement("button");
      sendTl.type = "button";
      sendTl.className = "btn-block btn-surface";
      sendTl.textContent = "Edit in Timeline & FX →";
      sendTl.addEventListener("click", () => window.StudioNav.go("timeline"));
      body.appendChild(sendTl);

      body.querySelector("#btnExportTransparentPng").addEventListener("click", () => {
        const out = makeCanvas(STAGE_W * 2, STAGE_H * 2);
        composeStageTo(out.getContext("2d"), out.width, out.height, bgTime, { transparentOnly: S.cutoutBackdrop === "transparent", showSelectionBox: false });
        window.StudioIO.downloadDataUrl(out.toDataURL("image/png"), "cutout-sticker-" + Date.now() + ".png", "image/png");
        S.toast("Exported CutOut PNG");
      });
      body.querySelector("#btnShareCutoutTikTok").addEventListener("click", () => {
        const out = makeCanvas(STAGE_W * 2, STAGE_H * 2);
        composeStageTo(out.getContext("2d"), out.width, out.height, bgTime, { transparentOnly: S.cutoutBackdrop === "transparent", showSelectionBox: false });
        const dataUrl = out.toDataURL("image/png");
        const cap = capInput.value.trim() || S.viralPostCaption;
        if (window.TikTokGrowth) {
          window.TikTokGrowth.shareMediaToTikTok({ dataUrl, fileName: "tiktof-cutout-" + Date.now() + ".png", mimeType: "image/png", caption: cap });
        } else {
          window.StudioIO.downloadDataUrl(dataUrl, "tiktof-cutout-" + Date.now() + ".png", "image/png");
        }
      });
      body.querySelector("#btnCutoutOpenHooks").addEventListener("click", () => {
        if (window.TikTokGrowth) window.TikTokGrowth.openHooksSheet();
      });
      body.querySelector("#btnPublishFeed").addEventListener("click", () => {
        publishCurrentToFeed(capInput.value.trim() || "New CutOut Remix");
      });
    }
  }

  function buildBadgeSticker(word, color) {
    const c = makeCanvas(180, 110);
    const g = c.getContext("2d");
    g.save();
    g.translate(90, 55);
    g.rotate(-0.07);
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(-72, -32, 144, 64, 16);
    g.fill();
    g.fillStyle = "#0b0d10";
    g.font = "900 28px -apple-system, BlinkMacSystemFont, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(word, 0, 2);
    g.restore();
    return c;
  }

  function publishCurrentToFeed(caption) {
    const out = makeCanvas(STAGE_W, STAGE_H);
    composeStageTo(out.getContext("2d"), STAGE_W, STAGE_H, bgTime, { showSelectionBox: false });
    const dataUrl = out.toDataURL("image/png");
    const newClip = {
      id: S.uid("remix"),
      author: "@you_studio",
      avatar: "Y",
      badge: "REMIX v12",
      caption,
      audio: "Custom CutOut Studio Mix",
      beatPreset: S.beatPreset,
      snapshotDataUrl: dataUrl,
      likes: 1,
      liked: true,
      followed: true,
      isRemix: true,
      comments: [{ user: "@studio_bot", text: "Published straight from CutOut Studio!" }]
    };
    S.clips.unshift(newClip);
    S.feedIndex = 0;
    if (window.FeedView) window.FeedView.renderMeta();
    if (window.Psychology) {
      window.Psychology.reward("remix", 35, "Published!");
      window.Psychology.triggerViralSurge(newClip);
    }
    S.haptic(30);
    S.toast("Going VIRAL! Published Remix to top of TikTof Feed!");
    window.StudioNav.go("feed");
  }

  function remixFromFeed(clip, snapCanvas) {
    S.cutoutDuetBgCanvas = snapCanvas;
    S.cutoutDuetMode = "split";
    S.beatPreset = clip.beatPreset || "phonk";
    activeDockTab = "export";
    renderStage();
    renderDock();
    if (window.Psychology) window.Psychology.reward("remix", 18, "Remix!");
    if (window.BeatAudio) window.BeatAudio.playSnip();
    window.StudioNav.go("cutout");
    S.toast("Loaded " + clip.author + " into Split-Screen Duet!");
  }

  document.querySelectorAll("#cutoutDockTabs .dock-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      activeDockTab = btn.dataset.ctab;
      renderDock();
    });
  });

  cutoutCanvas.addEventListener("pointerdown", e => {
    const layer = getSelectedLayer();
    if (!layer) return;
    const pt = screenToStage(e.clientX, e.clientY);
    if (S.cutoutTool === "move") {
      isDragging = true;
      dragStart = pt;
      layerStart = { x: layer.x, y: layer.y };
      cutoutCanvas.setPointerCapture(e.pointerId);
    } else if (S.cutoutTool === "wand") {
      const lp = stageToLayer(layer, pt.x, pt.y);
      runMagicWandAt(layer, lp.x, lp.y);
    } else if (S.cutoutTool === "erase" || S.cutoutTool === "restore") {
      pushUndoSnapshot(layer);
      isBrushing = true;
      const lp = stageToLayer(layer, pt.x, pt.y);
      paintBrushAt(layer, lp.x, lp.y, S.cutoutTool === "restore");
      cutoutCanvas.setPointerCapture(e.pointerId);
    }
  });

  cutoutCanvas.addEventListener("pointermove", e => {
    const layer = getSelectedLayer();
    if (!layer) return;
    const pt = screenToStage(e.clientX, e.clientY);
    if (isDragging) {
      layer.x = layerStart.x + (pt.x - dragStart.x);
      layer.y = layerStart.y + (pt.y - dragStart.y);
      renderStage();
    } else if (isBrushing) {
      const lp = stageToLayer(layer, pt.x, pt.y);
      paintBrushAt(layer, lp.x, lp.y, S.cutoutTool === "restore");
    }
  });

  cutoutCanvas.addEventListener("pointerup", () => {
    isDragging = false;
    isBrushing = false;
  });

  // Gentle backdrop animation while viewing CutOut
  function bgLoop() {
    if (S.activeView === "cutout") {
      bgTime += 0.025;
      if (S.cutoutBackdrop === "sunset" || S.cutoutBackdrop === "tokyo" || S.beatPulse > 0.01) {
        renderStage();
      }
    }
    requestAnimationFrame(bgLoop);
  }
  requestAnimationFrame(bgLoop);

  function clearStage(silent) {
    S.cutoutLayers = [];
    S.selectedLayerId = null;
    S.cutoutDuetBgCanvas = null;
    S.cutoutDuetMode = "none";
    S.cutoutTool = "move";
    undoStack = [];
    renderStage();
    renderDock();
    if (window.TimelineStudio) window.TimelineStudio.renderTracksUI();
    if (!silent) {
      if (window.BeatAudio) window.BeatAudio.playUiClick();
      S.haptic(18);
      S.toast("Cleared canvas — ready for a new image!");
    }
  }

  function replaceWithCanvas(sourceCanvas, name, opts) {
    clearStage(true);
    return addLayerFromCanvas(sourceCanvas, name, opts);
  }

  const btnChange = document.getElementById("btnCutoutChangeImg");
  if (btnChange) {
    btnChange.addEventListener("click", () => {
      window.__uploadTarget = "cutout-replace";
      document.getElementById("globalMediaInput").click();
    });
  }
  const btnAdd = document.getElementById("btnCutoutAddImg");
  if (btnAdd) {
    btnAdd.addEventListener("click", () => {
      window.__uploadTarget = "cutout";
      document.getElementById("globalMediaInput").click();
    });
  }
  const btnClearAll = document.getElementById("btnCutoutClearAll");
  if (btnClearAll) {
    btnClearAll.addEventListener("click", () => clearStage(false));
  }

  // Seed default subject
  addLayerFromCanvas(createSampleSubject("bot"), "Cyber Bot");

  window.CutoutStudio = {
    addLayerFromCanvas,
    replaceWithCanvas,
    clearStage,
    getSelectedLayer,
    renderStage,
    renderDock,
    runAutoCutout,
    runChromaKey,
    composeStageTo,
    remixFromFeed,
    publishCurrentToFeed,
    registerCustomSticker(name, canvas) {
      S.cutoutCustomStickers.unshift({ name, canvas });
      if (S.cutoutCustomStickers.length > 12) S.cutoutCustomStickers.pop();
    },
    setActiveTab(tab) {
      activeDockTab = tab;
      renderDock();
    },
    STAGE_W,
    STAGE_H
  };
})();
