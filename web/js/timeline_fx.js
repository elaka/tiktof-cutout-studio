(function () {
  "use strict";

  const S = window.StudioState;
  const TL_W = 360;
  const TL_H = 640;
  const tlCanvas = document.getElementById("timelineCanvas");
  const ctx = tlCanvas.getContext("2d");
  tlCanvas.width = TL_W;
  tlCanvas.height = TL_H;

  let activeTab = "fx";
  let lastFrame = performance.now();
  let mediaRecorder = null;
  let recordedChunks = [];
  let isRecording = false;

  const bufferCanvas = document.createElement("canvas");
  bufferCanvas.width = TL_W;
  bufferCanvas.height = TL_H;
  const bctx = bufferCanvas.getContext("2d");

  function computeMotion(t) {
    const preset = S.motionPreset;
    let offsetX = 0, offsetY = 0, scaleMul = 1, rotDelta = 0;
    if (preset === "bounce") {
      offsetY = -Math.abs(Math.sin(t * 4.2)) * 24;
      scaleMul = 1 + Math.abs(Math.sin(t * 4.2)) * 0.08;
    } else if (preset === "zoom") {
      const p = (t % 2.0) / 2.0;
      scaleMul = 0.85 + Math.sin(p * Math.PI) * 0.32;
    } else if (preset === "float") {
      offsetX = Math.sin(t * 1.8) * 16;
      offsetY = Math.cos(t * 2.4) * 14;
      rotDelta = Math.sin(t * 1.8) * 7;
    } else if (preset === "spin") {
      const p = Math.min(1, (t % 3.0) / 0.8);
      rotDelta = (1 - p) * -360;
      scaleMul = 0.4 + p * 0.6;
    } else if (preset === "shake") {
      offsetX = Math.sin(t * 37) * 5;
      offsetY = Math.cos(t * 43) * 4;
      rotDelta = Math.sin(t * 29) * 2.5;
    }
    return { offsetX, offsetY, scaleMul, rotDelta };
  }

  function applyFxPipeline(targetCtx, w, h, t) {
    const mode = S.fxMode;
    const amt = S.fxIntensity;
    if (mode === "clean" || amt <= 0.02) return;

    if (mode === "pixelate") {
      const block = Math.max(2, Math.round(2 + amt * 14));
      const tw = Math.max(12, Math.floor(w / block));
      const th = Math.max(20, Math.floor(h / block));
      const tmp = document.createElement("canvas");
      tmp.width = tw; tmp.height = th;
      tmp.getContext("2d").drawImage(targetCtx.canvas, 0, 0, tw, th);
      targetCtx.save();
      targetCtx.imageSmoothingEnabled = false;
      targetCtx.clearRect(0, 0, w, h);
      targetCtx.drawImage(tmp, 0, 0, tw, th, 0, 0, w, h);
      targetCtx.restore();
      return;
    }

    if (mode === "glitch") {
      const src = document.createElement("canvas");
      src.width = w; src.height = h;
      src.getContext("2d").drawImage(targetCtx.canvas, 0, 0);
      const shift = Math.round((4 + Math.abs(Math.sin(t * 21)) * 16) * amt);
      targetCtx.save();
      targetCtx.globalCompositeOperation = "screen";
      targetCtx.globalAlpha = 0.52 * amt;
      targetCtx.drawImage(src, -shift, 0);
      targetCtx.drawImage(src, shift, 2);
      targetCtx.restore();
      // Horizontal tear slices
      const slices = Math.max(2, Math.round(5 * amt));
      for (let i = 0; i < slices; i++) {
        const sy = Math.floor(((Math.sin(t * 17 + i * 3.1) * 0.5 + 0.5)) * (h - 24));
        const sh = 6 + (i % 3) * 6;
        const dx = Math.round(Math.sin(t * 41 + i) * 26 * amt);
        targetCtx.drawImage(src, 0, sy, w, sh, dx, sy, w, sh);
      }
      return;
    }

    if (mode === "vhs") {
      targetCtx.save();
      targetCtx.fillStyle = `rgba(11, 13, 16, ${0.22 * amt})`;
      for (let y = 0; y < h; y += 4) {
        targetCtx.fillRect(0, y, w, 1.5);
      }
      const barY = (t * 85) % h;
      targetCtx.fillStyle = `rgba(243, 244, 246, ${0.14 * amt})`;
      targetCtx.fillRect(0, barY, w, 18);
      targetCtx.fillStyle = `rgba(20, 217, 181, ${0.8 * amt})`;
      targetCtx.font = "700 13px ui-monospace, monospace";
      const sec = Math.floor(t);
      targetCtx.fillText("PLAY ▸ 00:0" + (sec % 10), 16, 28);
      targetCtx.fillText("REC ● SP", w - 84, 28);
      targetCtx.restore();
      return;
    }

    if (mode === "halftone") {
      const img = targetCtx.getImageData(0, 0, w, h);
      const d = img.data;
      const step = Math.max(6, Math.round(11 - amt * 4));
      targetCtx.save();
      targetCtx.fillStyle = `rgba(11, 13, 16, ${0.75 * amt})`;
      targetCtx.fillRect(0, 0, w, h);
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          const i = (Math.floor(y) * w + Math.floor(x)) * 4;
          const lum = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
          const rad = (step * 0.48) * lum;
          if (rad < 0.7) continue;
          targetCtx.fillStyle = `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`;
          targetCtx.beginPath();
          targetCtx.arc(x, y, rad, 0, Math.PI * 2);
          targetCtx.fill();
        }
      }
      targetCtx.restore();
      return;
    }

    // Pixel LUT effects: Thermal Infrared, Kodak Warm & High-Contrast Noir
    if (mode === "matrix") {
      targetCtx.save();
      targetCtx.fillStyle = `rgba(5, 16, 12, ${0.32 * amt})`;
      targetCtx.fillRect(0, 0, w, h);
      targetCtx.fillStyle = `rgba(20, 217, 181, ${0.85 * amt})`;
      targetCtx.font = "700 12px ui-monospace, monospace";
      const cols = 16;
      const cw = w / cols;
      const chars = "01AIXY79$#%";
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < 10; r++) {
          const y = ((t * (70 + (c % 5) * 18) + r * 68 + c * 31) % (h + 40)) - 20;
          const ch = chars[(c * 7 + r + Math.floor(t * 8)) % chars.length];
          targetCtx.globalAlpha = (0.25 + (r % 3) * 0.25) * amt;
          targetCtx.fillText(ch, c * cw + 4, y);
        }
      }
      targetCtx.restore();
      return;
    }

    const img = targetCtx.getImageData(0, 0, w, h);
    const d = img.data;
    if (mode === "thermal") {
      for (let i = 0; i < d.length; i += 4) {
        const lum = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;
        const r = Math.min(255, Math.max(0, Math.round(lum * 510 - 120)));
        const g = Math.min(255, Math.max(0, Math.round(Math.sin(lum * Math.PI) * 255)));
        const b = Math.min(255, Math.max(0, Math.round((1 - lum) * 255)));
        d[i] = d[i] * (1 - amt) + r * amt;
        d[i + 1] = d[i + 1] * (1 - amt) + g * amt;
        d[i + 2] = d[i + 2] * (1 - amt) + b * amt;
      }
    } else if (mode === "warm") {
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.min(255, d[i] + 32 * amt);
        d[i + 1] = Math.min(255, d[i + 1] + 10 * amt);
        d[i + 2] = Math.max(0, d[i + 2] - 28 * amt);
      }
    } else if (mode === "noir") {
      for (let i = 0; i < d.length; i += 4) {
        const gray = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        const c = (gray - 128) * (1 + amt * 0.9) + 128;
        const v = Math.max(0, Math.min(255, c));
        d[i] = d[i] * (1 - amt) + v * amt;
        d[i + 1] = d[i + 1] * (1 - amt) + v * amt;
        d[i + 2] = d[i + 2] * (1 - amt) + v * amt;
      }
    }
    targetCtx.putImageData(img, 0, 0);
  }

  function drawKaraokeCaptions(targetCtx, w, h, t) {
    const seg = S.captions.find(c => t >= c.start && t < c.end);
    if (!seg || !seg.text) return;
    const words = seg.text.trim().split(/\s+/);
    if (!words.length) return;
    const progress = Math.max(0, Math.min(0.999, (t - seg.start) / Math.max(0.1, seg.end - seg.start)));
    const activeIdx = Math.floor(progress * words.length);
    const style = S.captionStyle;

    targetCtx.save();
    targetCtx.textBaseline = "middle";
    const fontSize = (style === "impact" || style === "hormozi") ? 27 : 22;
    targetCtx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

    const shownWords = style === "typewriter" ? words.slice(0, activeIdx + 1) : words;
    const lines = [];
    let current = [];
    let curW = 0;
    const maxW = w - 48;
    shownWords.forEach((word, idx) => {
      const display = (style === "hormozi" || style === "neon_glow") ? word.toUpperCase() : word;
      const mw = targetCtx.measureText(display + " ").width;
      if (current.length && curW + mw > maxW) {
        lines.push(current);
        current = [];
        curW = 0;
      }
      current.push({ word: display, idx, width: targetCtx.measureText(display).width });
      curW += mw;
    });
    if (current.length) lines.push(current);

    const lineH = fontSize + 14;
    const baseY = h * 0.76 - ((lines.length - 1) * lineH) / 2;

    lines.forEach((line, li) => {
      const spaceW = targetCtx.measureText(" ").width;
      const totalW = line.reduce((s, item) => s + item.width, 0) + spaceW * (line.length - 1);
      let x = (w - totalW) / 2;
      const y = baseY + li * lineH;

      if (style === "split_pill") {
        targetCtx.save();
        targetCtx.fillStyle = "rgba(243, 244, 246, 0.96)";
        targetCtx.shadowColor = "rgba(0,0,0,0.45)";
        targetCtx.shadowBlur = 10;
        targetCtx.beginPath();
        targetCtx.roundRect(x - 12, y - fontSize * 0.72, totalW + 24, fontSize * 1.44, 12);
        targetCtx.fill();
        targetCtx.restore();
      }

      line.forEach(item => {
        const isActive = item.idx === activeIdx;
        if (style === "boxed") {
          targetCtx.fillStyle = isActive ? "#ff5a36" : "rgba(11,13,16,0.78)";
          targetCtx.beginPath();
          targetCtx.roundRect(x - 5, y - fontSize * 0.62, item.width + 10, fontSize * 1.24, 6);
          targetCtx.fill();
          targetCtx.fillStyle = isActive ? "#0b0d10" : "#f3f4f6";
          targetCtx.fillText(item.word, x, y + 1);
        } else if (style === "split_pill") {
          if (isActive) {
            targetCtx.fillStyle = "#ff5a36";
            targetCtx.beginPath();
            targetCtx.roundRect(x - 4, y - fontSize * 0.56, item.width + 8, fontSize * 1.12, 7);
            targetCtx.fill();
          }
          targetCtx.fillStyle = isActive ? "#ffffff" : "#0b0d10";
          targetCtx.fillText(item.word, x, y + 1);
        } else if (style === "hormozi") {
          targetCtx.save();
          if (isActive) {
            const sc = 1.22 + (S.beatPulse || 0) * 0.08;
            targetCtx.translate(x + item.width / 2, y);
            targetCtx.scale(sc, sc);
            targetCtx.rotate(((item.idx % 2 === 0 ? -1 : 1) * 0.04));
            targetCtx.translate(-(x + item.width / 2), -y);
          }
          targetCtx.shadowColor = "rgba(0,0,0,0.85)";
          targetCtx.shadowBlur = 8;
          targetCtx.shadowOffsetY = 4;
          targetCtx.lineWidth = 7;
          targetCtx.strokeStyle = "#0b0d10";
          targetCtx.lineJoin = "round";
          targetCtx.strokeText(item.word, x, y);
          targetCtx.fillStyle = isActive ? (item.idx % 2 === 0 ? "#14d9b5" : "#f5b942") : "#ffffff";
          targetCtx.fillText(item.word, x, y);
          targetCtx.restore();
        } else if (style === "neon_glow") {
          targetCtx.save();
          const pulseBlur = 12 + (S.beatPulse || 0) * 14;
          targetCtx.shadowColor = isActive ? "#14d9b5" : "#ff5a36";
          targetCtx.shadowBlur = isActive ? pulseBlur : 6;
          targetCtx.lineWidth = 4;
          targetCtx.strokeStyle = "#0b0d10";
          targetCtx.lineJoin = "round";
          targetCtx.strokeText(item.word, x, y);
          targetCtx.fillStyle = isActive ? "#14d9b5" : "#f3f4f6";
          targetCtx.fillText(item.word, x, y);
          targetCtx.restore();
        } else {
          targetCtx.save();
          if (isActive && style === "impact") {
            targetCtx.translate(x + item.width / 2, y);
            targetCtx.scale(1.16, 1.16);
            targetCtx.translate(-(x + item.width / 2), -y);
          }
          targetCtx.lineWidth = style === "outline" ? 5 : 6;
          targetCtx.strokeStyle = "#0b0d10";
          targetCtx.lineJoin = "round";
          targetCtx.strokeText(item.word, x, y);
          targetCtx.fillStyle = isActive ? "#14d9b5" : "#f3f4f6";
          if (isActive && style === "impact") targetCtx.fillStyle = "#f5b942";
          targetCtx.fillText(item.word, x, y);
          targetCtx.restore();
        }
        x += item.width + spaceW;
      });
    });
    targetCtx.restore();
  }

  function drawCreatorWatermark(targetCtx, w, h) {
    if (!S.watermarkOn) return;
    targetCtx.save();
    targetCtx.globalAlpha = 0.82;
    targetCtx.fillStyle = "rgba(11, 13, 16, 0.72)";
    targetCtx.strokeStyle = "#14d9b5";
    targetCtx.lineWidth = 1.5;
    targetCtx.beginPath();
    targetCtx.roundRect(12, 12, 152, 26, 13);
    targetCtx.fill();
    targetCtx.stroke();
    targetCtx.fillStyle = "#ff5a36";
    targetCtx.beginPath();
    targetCtx.arc(26, 25, 6, 0, Math.PI * 2);
    targetCtx.fill();
    targetCtx.fillStyle = "#f3f4f6";
    targetCtx.font = "800 10px -apple-system, BlinkMacSystemFont, sans-serif";
    targetCtx.textBaseline = "middle";
    targetCtx.fillText("TikTof × CutOut AI", 38, 25);
    targetCtx.restore();
  }

  function renderFrame(t) {
    const motion = computeMotion(t);
    const dropFlash = (window.BeatVelocity && S.velocityOn) ? window.BeatVelocity.getBeatDropFlash(t) : 0;
    const pulse = (S.audioReactive ? S.beatPulse : 0) + dropFlash * 0.45;
    if (window.CutoutStudio) {
      window.CutoutStudio.composeStageTo(bctx, TL_W, TL_H, t, {
        offsetX: motion.offsetX,
        offsetY: motion.offsetY,
        scaleMul: motion.scaleMul * (1 + dropFlash * 0.08),
        rotDelta: motion.rotDelta,
        pulse,
        showSelectionBox: false
      });
    }
    ctx.clearRect(0, 0, TL_W, TL_H);
    ctx.drawImage(bufferCanvas, 0, 0);
    applyFxPipeline(ctx, TL_W, TL_H, t);
    if (dropFlash > 0.06) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${(dropFlash * 0.24).toFixed(3)})`;
      ctx.fillRect(0, 0, TL_W, TL_H);
      ctx.restore();
    }
    drawKaraokeCaptions(ctx, TL_W, TL_H, t);
    drawCreatorWatermark(ctx, TL_W, TL_H);
  }

  function renderTracksUI() {
    const capTrack = document.getElementById("tlCaptionTrack");
    if (capTrack) {
      capTrack.querySelectorAll(".track-clip").forEach(n => n.remove());
      S.captions.forEach(seg => {
        const div = document.createElement("div");
        div.className = "track-clip cap";
        div.style.left = (seg.start / S.duration * 100).toFixed(1) + "%";
        div.style.width = Math.max(4, ((seg.end - seg.start) / S.duration) * 100).toFixed(1) + "%";
        div.textContent = seg.text.slice(0, 12);
        capTrack.appendChild(div);
      });
    }
    const beatTrack = document.getElementById("tlBeatTrack");
    if (beatTrack) {
      beatTrack.querySelectorAll(".track-clip").forEach(n => n.remove());
      if (window.BeatVelocity && window.BeatVelocity.hasCustomAudio()) {
        window.BeatVelocity.drawWaveformOverlay();
      } else {
        const bpm = window.BeatAudio ? window.BeatAudio.getBpm() : 130;
        const step = 60 / bpm;
        for (let t = 0; t < S.duration; t += step) {
          const tick = document.createElement("div");
          tick.className = "track-clip beat";
          tick.style.left = (t / S.duration * 100).toFixed(1) + "%";
          tick.style.width = "1.2%";
          beatTrack.appendChild(tick);
        }
      }
    }
    const layerClip = document.getElementById("tlLayerClip");
    if (layerClip) {
      layerClip.textContent = S.cutoutLayers.length + " CutOut Layer" + (S.cutoutLayers.length === 1 ? "" : "s");
    }
  }

  function updatePlayheads() {
    const pct = (S.playhead / S.duration) * 100;
    ["ph1", "ph2", "ph3", "ph4"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.left = pct.toFixed(2) + "%";
    });
    const tc = document.getElementById("tlTimecode");
    if (tc) tc.textContent = S.playhead.toFixed(1).padStart(4, "0") + " / " + S.duration.toFixed(1) + "s";
  }

  function renderDock() {
    document.querySelectorAll("#tlDockTabs .dock-tab").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.tltab === activeTab);
    });
    const body = document.getElementById("tlDockBody");
    body.innerHTML = "";

    if (activeTab === "fx") {
      const fxs = [
        { id: "clean", label: "Clean" },
        { id: "glitch", label: "RGB Glitch" },
        { id: "vhs", label: "VHS Tape" },
        { id: "halftone", label: "Halftone" },
        { id: "warm", label: "Kodak" },
        { id: "noir", label: "Noir" },
        { id: "pixelate", label: "8-Bit" },
        { id: "thermal", label: "Thermal" },
        { id: "matrix", label: "Matrix" }
      ];
      const grid = document.createElement("div");
      grid.className = "fx-grid";
      fxs.forEach(fx => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip-btn" + (S.fxMode === fx.id ? " active" : "");
        b.style.width = "100%";
        b.textContent = fx.label;
        b.addEventListener("click", () => {
          S.fxMode = fx.id;
          if (window.BeatAudio) window.BeatAudio.playUiClick();
          if (window.Psychology) window.Psychology.reward("fx", 10, fx.label);
          renderDock();
          renderFrame(S.playhead);
        });
        grid.appendChild(b);
      });
      body.appendChild(grid);

      const intRow = document.createElement("div");
      intRow.className = "control-row";
      intRow.innerHTML = `<span class="control-label">Intensity</span><input type="range" id="rngFxInt" min="5" max="100" value="${Math.round(S.fxIntensity * 100)}"><span class="control-val" id="valFxInt">${Math.round(S.fxIntensity * 100)}%</span>`;
      body.appendChild(intRow);
      body.querySelector("#rngFxInt").addEventListener("input", e => {
        S.fxIntensity = Number(e.target.value) / 100;
        body.querySelector("#valFxInt").textContent = e.target.value + "%";
        renderFrame(S.playhead);
      });
    } else if (activeTab === "motion") {
      const presets = [
        { id: "none", label: "Static" },
        { id: "bounce", label: "Bounce" },
        { id: "zoom", label: "Zoom Pop" },
        { id: "float", label: "Float" },
        { id: "spin", label: "Spin In" },
        { id: "shake", label: "Shake" }
      ];
      const row = document.createElement("div");
      row.className = "pill-toggle-row";
      presets.forEach(p => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip-btn" + (S.motionPreset === p.id ? " active" : "");
        b.textContent = p.label;
        b.addEventListener("click", () => {
          S.motionPreset = p.id;
          renderDock();
          renderFrame(S.playhead);
        });
        row.appendChild(b);
      });
      body.appendChild(row);

      const velRow = document.createElement("div");
      velRow.className = "row-gap";
      const velOn = window.BeatVelocity && window.BeatVelocity.isVelocityOn();
      velRow.innerHTML = `
        <button type="button" class="chip-btn ${velOn ? "primary" : "primary-teal"}" id="btnToggleVelocity">⚡ Velocity ${velOn ? "ON" : "OFF"}</button>
        <button type="button" class="chip-btn" id="btnImportAudioDsp">🎵 Import MP3</button>
        <button type="button" class="chip-btn" id="btnSnapDspDrops">Snap Drops</button>
      `;
      body.appendChild(velRow);
      velRow.querySelector("#btnToggleVelocity").addEventListener("click", () => {
        if (window.BeatVelocity) window.BeatVelocity.toggleVelocityMode();
        renderDock();
      });
      velRow.querySelector("#btnImportAudioDsp").addEventListener("click", () => {
        window.__audioTarget = "beat";
        const inp = document.getElementById("globalAudioInput");
        if (inp) inp.click();
      });
      velRow.querySelector("#btnSnapDspDrops").addEventListener("click", () => {
        if (window.BeatVelocity) window.BeatVelocity.snapCaptionsToBeatDrops();
      });

      const note = document.createElement("div");
      note.className = "mini-note";
      const trackInfo = (window.BeatVelocity && window.BeatVelocity.hasCustomAudio())
        ? `DSP Track: ${window.BeatVelocity.getCustomAudioName()} · ${window.BeatVelocity.getDetectedBpm()} BPM · ${window.BeatVelocity.getBeatPeaks().length} drops`
        : "Import any MP3/WAV or enable Velocity for CapCut-style 2.35x→0.32x beat-drop ramps.";
      note.textContent = trackInfo;
      body.appendChild(note);
    } else if (activeTab === "captions") {
      const styles = [
        { id: "impact", label: "Impact" },
        { id: "hormozi", label: "Hormozi" },
        { id: "neon_glow", label: "Neon" },
        { id: "split_pill", label: "TikTok Pill" },
        { id: "boxed", label: "Boxed" },
        { id: "outline", label: "Outline" },
        { id: "typewriter", label: "Type" }
      ];
      const sRow = document.createElement("div");
      sRow.className = "pill-toggle-row";
      styles.forEach(st => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "chip-btn" + (S.captionStyle === st.id ? " active" : "");
        b.textContent = st.label;
        b.addEventListener("click", () => {
          S.captionStyle = st.id;
          if (window.BeatAudio) window.BeatAudio.playUiClick();
          renderDock();
          renderFrame(S.playhead);
        });
        sRow.appendChild(b);
      });
      body.appendChild(sRow);

      const toolsRow = document.createElement("div");
      toolsRow.className = "row-gap";
      toolsRow.innerHTML = `
        <button type="button" class="chip-btn primary-teal" id="btnSnapBpm">⚡ Snap BPM</button>
        <button type="button" class="chip-btn" id="btnCapHooks">🔥 Viral Hooks</button>
        <button type="button" class="chip-btn ${S.watermarkOn ? "active" : ""}" id="btnCapWatermark">🏷 Badge ${S.watermarkOn ? "ON" : "OFF"}</button>
      `;
      body.appendChild(toolsRow);
      toolsRow.querySelector("#btnSnapBpm").addEventListener("click", snapCaptionsToBpm);
      toolsRow.querySelector("#btnCapHooks").addEventListener("click", () => {
        if (window.TikTokGrowth) window.TikTokGrowth.openHooksSheet();
      });
      toolsRow.querySelector("#btnCapWatermark").addEventListener("click", () => {
        S.watermarkOn = !S.watermarkOn;
        if (S.watermarkOn && window.Psychology) window.Psychology.reward("remix", 25, "Badge +25XP");
        renderDock();
        renderFrame(S.playhead);
        S.toast(S.watermarkOn ? "Creator Badge ON (+25 XP bonus!)" : "Creator Badge OFF (clean export)");
      });

      S.captions.forEach((seg, idx) => {
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "text-input";
        inp.value = seg.text;
        inp.placeholder = `Scene ${idx + 1} caption (${seg.start.toFixed(1)}–${seg.end.toFixed(1)}s)`;
        inp.addEventListener("input", () => {
          seg.text = inp.value;
          renderTracksUI();
          renderFrame(S.playhead);
        });
        body.appendChild(inp);
      });
    } else if (activeTab === "audio" && window.BeatAudio) {
      window.BeatAudio.renderAudioDock(body);
    } else {
      const note = document.createElement("div");
      note.className = "mini-note";
      note.textContent = "Select a tab above to customize motion, FX shaders, karaoke captions, or beat synth.";
      body.appendChild(note);
    }
  }

  function snapCaptionsToBpm() {
    const bpm = window.BeatAudio ? window.BeatAudio.getBpm() : 130;
    const barSec = (60 / bpm) * 4;
    const n = Math.max(1, S.captions.length);
    const barsPerCap = Math.max(1, Math.round((S.duration / n) / barSec));
    const step = barsPerCap * barSec;
    S.captions.forEach((seg, i) => {
      seg.start = Number(Math.min(S.duration - 0.5, i * step).toFixed(2));
      seg.end = Number(Math.min(S.duration, (i + 1) * step).toFixed(2));
    });
    if (S.captions.length) S.captions[S.captions.length - 1].end = S.duration;
    renderTracksUI();
    renderFrame(S.playhead);
    if (window.BeatAudio) window.BeatAudio.playUiClick();
    if (window.Psychology) window.Psychology.reward("beat", 15, "BPM Snap");
    S.toast(`Quantized ${n} captions to ${bpm} BPM bars!`);
  }

  function pickBestVideoMime() {
    if (typeof MediaRecorder === "undefined" || !MediaRecorder.isTypeSupported) {
      return { mime: "video/webm", ext: "webm" };
    }
    const candidates = [
      { mime: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
      { mime: "video/mp4;codecs=avc1", ext: "mp4" },
      { mime: "video/mp4", ext: "mp4" },
      { mime: "video/webm;codecs=vp9,opus", ext: "webm" },
      { mime: "video/webm;codecs=vp8", ext: "webm" },
      { mime: "video/webm", ext: "webm" }
    ];
    for (const c of candidates) {
      try { if (MediaRecorder.isTypeSupported(c.mime)) return c; } catch (e) {}
    }
    return { mime: "video/webm", ext: "webm" };
  }

  function toggleRecordWebM() {
    if (isRecording && mediaRecorder) {
      mediaRecorder.stop();
      return;
    }
    if (typeof MediaRecorder === "undefined" || !tlCanvas.captureStream) {
      S.toast("Video recording unavailable — exporting PNG instead");
      window.StudioIO.downloadDataUrl(tlCanvas.toDataURL("image/png"), "tiktof-edit-" + Date.now() + ".png", "image/png");
      return;
    }
    const stream = tlCanvas.captureStream(30);
    if (window.BeatAudio) {
      const audioTrack = window.BeatAudio.getRecordAudioTrack();
      if (audioTrack) stream.addTrack(audioTrack);
      if (window.BeatAudio.hasVoiceover && window.BeatAudio.hasVoiceover()) {
        window.BeatAudio.playLoadedVoiceover();
      }
    }
    const chosen = pickBestVideoMime();
    try {
      mediaRecorder = new MediaRecorder(stream, { mimeType: chosen.mime });
    } catch (e) {
      mediaRecorder = new MediaRecorder(stream);
    }
    recordedChunks = [];
    mediaRecorder.ondataavailable = e => {
      if (e.data && e.data.size > 0) recordedChunks.push(e.data);
    };
    mediaRecorder.onstop = () => {
      isRecording = false;
      const btn = document.getElementById("btnTlRecord");
      if (btn) {
        btn.textContent = "● Export";
        btn.classList.remove("primary");
        btn.classList.add("primary-teal");
      }
      const outMime = chosen.ext === "mp4" ? "video/mp4" : "video/webm";
      const blob = new Blob(recordedChunks, { type: outMime });
      const fname = `tiktof-cutout-${Date.now()}.${chosen.ext}`;
      S.lastExportedVideoBlob = blob;
      S.lastExportedVideoMime = outMime;
      window.StudioIO.downloadBlob(blob, fname, outMime);
      S.toast(`Saved ${chosen.ext.toUpperCase()} video (${Math.round(blob.size / 1024)} KB)`);
    };
    mediaRecorder.start();
    isRecording = true;
    S.playing = true;
    S.playhead = 0;
    document.getElementById("btnTlPlay").textContent = "❚❚ Pause";
    const btn = document.getElementById("btnTlRecord");
    if (btn) {
      btn.textContent = "■ Stop";
      btn.classList.remove("primary-teal");
      btn.classList.add("primary");
    }
    S.toast(`Recording ${chosen.ext.toUpperCase()} (auto-stops in 4s or tap Stop)...`);
    setTimeout(() => {
      if (isRecording && mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
      }
    }, 4000);
  }

  function shareTimelineToTikTok() {
    if (!window.TikTokGrowth) return;
    if (S.lastExportedVideoBlob) {
      const ext = S.lastExportedVideoMime.includes("mp4") ? "mp4" : "webm";
      window.TikTokGrowth.shareMediaToTikTok({
        blob: S.lastExportedVideoBlob,
        fileName: `tiktof-edit-${Date.now()}.${ext}`,
        mimeType: S.lastExportedVideoMime,
        caption: S.viralPostCaption
      });
      return;
    }
    const dataUrl = tlCanvas.toDataURL("image/png");
    window.TikTokGrowth.shareMediaToTikTok({
      dataUrl,
      fileName: `tiktof-frame-${Date.now()}.png`,
      mimeType: "image/png",
      caption: S.viralPostCaption
    });
  }

  // Bind transport & scrubbers
  document.getElementById("btnTlPlay").addEventListener("click", () => {
    S.playing = !S.playing;
    document.getElementById("btnTlPlay").textContent = S.playing ? "❚❚ Pause" : "▶ Play";
  });
  document.getElementById("btnTlPlay").textContent = S.playing ? "❚❚ Pause" : "▶ Play";

  const speeds = [0.5, 1.0, 1.5, 2.0];
  document.getElementById("btnTlSpeed").addEventListener("click", () => {
    const idx = (speeds.indexOf(S.speed) + 1) % speeds.length;
    S.speed = speeds[idx];
    document.getElementById("btnTlSpeed").textContent = S.speed.toFixed(1) + "x";
  });
  document.getElementById("btnTlRecord").addEventListener("click", () => {
    if (window.Mp4Renderer && window.Mp4Renderer.isSupported()) {
      const btn = document.getElementById("btnTlRecord");
      window.Mp4Renderer.renderHdMp4({
        onProgress(pct, label) {
          if (btn) btn.textContent = pct >= 1 ? "● HD MP4" : `${Math.round(pct * 100)}%`;
        }
      });
    } else {
      toggleRecordWebM();
    }
  });
  const btnTlShare = document.getElementById("btnTlShareTikTok");
  if (btnTlShare) btnTlShare.addEventListener("click", shareTimelineToTikTok);
  const btnTlReset = document.getElementById("btnTlReset");
  if (btnTlReset) {
    btnTlReset.addEventListener("click", () => {
      S.fxMode = "clean";
      S.fxIntensity = 0.65;
      S.motionPreset = "none";
      S.speed = 1.0;
      S.playhead = 0;
      if (window.BeatVelocity) window.BeatVelocity.toggleVelocityMode(false);
      document.getElementById("btnTlSpeed").textContent = "1.0x";
      if (window.BeatAudio) window.BeatAudio.playUiClick();
      renderDock();
      renderTracksUI();
      updatePlayheads();
      renderFrame(0);
      S.toast("Cleared FX, Motion & Velocity");
    });
  }

  document.querySelectorAll("#tlDockTabs .dock-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.tltab;
      renderDock();
    });
  });

  document.querySelectorAll("[data-scrub]").forEach(lane => {
    const scrub = e => {
      const rect = lane.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      S.playhead = ratio * S.duration;
      updatePlayheads();
      renderFrame(S.playhead);
    };
    let down = false;
    lane.addEventListener("pointerdown", e => { down = true; scrub(e); lane.setPointerCapture(e.pointerId); });
    lane.addEventListener("pointermove", e => { if (down) scrub(e); });
    lane.addEventListener("pointerup", () => { down = false; });
  });

  function loop(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    if (S.activeView === "timeline") {
      if (S.playing) {
        const velMul = (window.BeatVelocity && S.velocityOn) ? window.BeatVelocity.getVelocityMultiplier(S.playhead) : 1.0;
        S.playhead = (S.playhead + dt * S.speed * velMul) % S.duration;
      }
      updatePlayheads();
      renderFrame(S.playhead);
    }
    requestAnimationFrame(loop);
  }

  window.TimelineStudio = {
    renderFrame,
    renderDock,
    renderTracksUI,
    snapCaptionsToBpm,
    shareTimelineToTikTok,
    setActiveTab(tab) {
      activeTab = tab;
      renderDock();
    },
    toggleRecordWebM
  };

  renderTracksUI();
  renderDock();
  requestAnimationFrame(loop);
})();
