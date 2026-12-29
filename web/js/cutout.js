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

  function renderStage() {
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    if (S.cutoutBackdrop !== "transparent") {
      ctx.fillStyle = "#161c24";
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }
    for (const layer of S.cutoutLayers) {
      if (!layer.visible) continue;
      ctx.save();
      ctx.globalAlpha = layer.opacity;
      ctx.translate(layer.x, layer.y);
      ctx.rotate((layer.rotation * Math.PI) / 180);
      ctx.scale(layer.scale, layer.scale);
      ctx.drawImage(layer.workCanvas, -layer.workCanvas.width / 2, -layer.workCanvas.height / 2);
      ctx.restore();
    }
  }

  function renderDock() {
    const body = document.getElementById("cutoutDockBody");
    body.innerHTML = "";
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
      <button type="button" class="chip-btn primary" id="btnAutoCut">⚡ Auto Cut</button>
      <button type="button" class="chip-btn" id="btnChromaGreen">Key Green</button>
      <button type="button" class="chip-btn" id="btnMatteUndo">Undo</button>
      <button type="button" class="chip-btn" id="btnMatteReset">Reset</button>
    `;
    body.appendChild(actionRow);

    const tolRow = document.createElement("div");
    tolRow.className = "control-row";
    tolRow.innerHTML = `<span class="control-label">Tolerance</span><input type="range" id="rngTol" min="5" max="95" value="${S.cutoutTolerance}"><span class="control-val" id="valTol">${S.cutoutTolerance}</span>`;
    body.appendChild(tolRow);

    const feaRow = document.createElement("div");
    feaRow.className = "control-row";
    feaRow.innerHTML = `<span class="control-label">Feather</span><input type="range" id="rngFea" min="0" max="4" value="${S.cutoutFeather}"><span class="control-val" id="valFea">${S.cutoutFeather}px</span>`;
    body.appendChild(feaRow);

    const mediaRow = document.createElement("div");
    mediaRow.className = "row-gap";
    mediaRow.innerHTML = `
      <button type="button" class="chip-btn" id="btnUploadCutout">📷 Import Photo</button>
      <button type="button" class="chip-btn" id="btnLoadSampleBot">Sample Bot</button>
      <button type="button" class="chip-btn" id="btnLoadSampleShoe">Sample Shoe</button>
    `;
    body.appendChild(mediaRow);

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
    body.querySelector("#btnUploadCutout").addEventListener("click", () => {
      window.__uploadTarget = "cutout";
      document.getElementById("globalMediaInput").click();
    });
    body.querySelector("#btnLoadSampleBot").addEventListener("click", () => {
      addLayerFromCanvas(createSampleSubject("bot"), "Cyber Bot");
      S.toast("Added sample Bot — tap Auto Cut!");
    });
    body.querySelector("#btnLoadSampleShoe").addEventListener("click", () => {
      addLayerFromCanvas(createSampleSubject("sneaker"), "Pop Sneaker");
      S.toast("Added sample Sneaker — tap Auto Cut!");
    });
  }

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

  // Seed default subject
  addLayerFromCanvas(createSampleSubject("bot"), "Cyber Bot");

  window.CutoutStudio = {
    addLayerFromCanvas,
    getSelectedLayer,
    renderStage,
    renderDock,
    runAutoCutout,
    runChromaKey,
    STAGE_W,
    STAGE_H
  };
})();
