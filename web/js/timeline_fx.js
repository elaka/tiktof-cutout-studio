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
    // Upgraded in Iteration 7
    void targetCtx; void w; void h; void t;
  }

  function drawKaraokeCaptions(targetCtx, w, h, t) {
    // Upgraded in Iteration 8
    void targetCtx; void w; void h; void t;
  }

  function renderFrame(t) {
    const motion = computeMotion(t);
    if (window.CutoutStudio) {
      window.CutoutStudio.composeStageTo(bctx, TL_W, TL_H, t, {
        offsetX: motion.offsetX,
        offsetY: motion.offsetY,
        scaleMul: motion.scaleMul,
        rotDelta: motion.rotDelta,
        pulse: S.audioReactive ? S.beatPulse : 0,
        showSelectionBox: false
      });
    }
    ctx.clearRect(0, 0, TL_W, TL_H);
    ctx.drawImage(bufferCanvas, 0, 0);
    applyFxPipeline(ctx, TL_W, TL_H, t);
    drawKaraokeCaptions(ctx, TL_W, TL_H, t);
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

    if (activeTab === "motion") {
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
      const note = document.createElement("div");
      note.className = "mini-note";
      note.textContent = "Tap or drag any track lane above to scrub the playhead across 0.0–10.0s.";
      body.appendChild(note);
    } else if (activeTab === "audio" && window.BeatAudio) {
      window.BeatAudio.renderAudioDock(body);
    } else {
      const note = document.createElement("div");
      note.className = "mini-note";
      note.textContent = "Select a tab above to customize motion, FX shaders, karaoke captions, or beat synth.";
      body.appendChild(note);
    }
  }

  function toggleRecordWebM() {
    if (isRecording && mediaRecorder) {
      mediaRecorder.stop();
      return;
    }
    if (typeof MediaRecorder === "undefined" || !tlCanvas.captureStream) {
      S.toast("WebM recording not supported on this WebView — exporting PNG instead");
      window.StudioIO.downloadDataUrl(tlCanvas.toDataURL("image/png"), "tiktof-edit-" + Date.now() + ".png", "image/png");
      return;
    }
    const stream = tlCanvas.captureStream(30);
    if (window.BeatAudio) {
      const audioTrack = window.BeatAudio.getRecordAudioTrack();
      if (audioTrack) stream.addTrack(audioTrack);
    }
    let mime = "video/webm;codecs=vp8";
    if (!MediaRecorder.isTypeSupported(mime)) mime = "video/webm";
    try {
      mediaRecorder = new MediaRecorder(stream, { mimeType: mime });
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
      btn.textContent = "● WebM";
      btn.classList.remove("primary");
      btn.classList.add("primary-teal");
      const blob = new Blob(recordedChunks, { type: "video/webm" });
      window.StudioIO.downloadBlob(blob, "tiktof-cutout-" + Date.now() + ".webm", "video/webm");
      S.toast("Saved WebM video (" + Math.round(blob.size / 1024) + " KB)");
    };
    mediaRecorder.start();
    isRecording = true;
    S.playing = true;
    S.playhead = 0;
    document.getElementById("btnTlPlay").textContent = "❚❚ Pause";
    const btn = document.getElementById("btnTlRecord");
    btn.textContent = "■ Stop";
    btn.classList.remove("primary-teal");
    btn.classList.add("primary");
    S.toast("Recording timeline to WebM (auto-stops in 4s or tap Stop)...");
    setTimeout(() => {
      if (isRecording && mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.stop();
      }
    }, 4000);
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
  document.getElementById("btnTlRecord").addEventListener("click", toggleRecordWebM);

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
        S.playhead = (S.playhead + dt * S.speed) % S.duration;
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
