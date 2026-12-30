(function () {
  "use strict";

  const S = window.StudioState;
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  const PRESETS = {
    phonk: { name: "Phonk Cowbell", bpm: 130, kicks: [0, 4, 8, 11, 14], snares: [4, 12], hats: [2, 6, 10, 14, 15], cowbell: [0, 3, 6, 8, 10, 13], bass: [110, 110, 0, 116.5, 110, 0, 98, 110], lead: [587.3, 0, 659.3, 523.3, 0, 698.5, 587.3, 784.0] },
    ukg: { name: "UK Garage 2-Step", bpm: 134, kicks: [0, 6, 10], snares: [4, 12], hats: [2, 3, 6, 7, 10, 11, 14, 15], cowbell: [0, 6, 14], bass: [130.8, 0, 146.8, 130.8, 116.5, 0, 130.8, 155.6], lead: [523.3, 622.3, 0, 784.0, 698.5, 0, 587.3, 523.3] },
    lofi: { name: "Lo-Fi Vinyl", bpm: 86, kicks: [0, 6, 8, 13], snares: [4, 12], hats: [0, 2, 4, 6, 8, 10, 12, 14], cowbell: [], bass: [130.8, 130.8, 116.5, 116.5, 103.8, 103.8, 98, 110], lead: [392.0, 0, 440.0, 0, 523.3, 0, 493.9, 392.0] },
    hyperpop: { name: "Hyperpop Arcade", bpm: 150, kicks: [0, 2, 4, 8, 10, 12, 14], snares: [4, 12, 15], hats: [1, 3, 5, 7, 9, 11, 13, 15], cowbell: [0, 4, 7, 11], bass: [146.8, 174.6, 130.8, 196, 146.8, 220, 174.6, 130.8], lead: [659.3, 784.0, 1046.5, 880.0, 784.0, 659.3, 880.0, 1046.5] },
    afro: { name: "Afrobeats Bounce", bpm: 108, kicks: [0, 3, 8, 11], snares: [6, 14], hats: [0, 2, 4, 6, 8, 10, 12, 14], cowbell: [2, 6, 10, 14], bass: [130.8, 0, 164.8, 0, 146.8, 130.8, 110, 0], lead: [523.3, 0, 587.3, 659.3, 0, 587.3, 523.3, 440.0] },
    synthwave: { name: "Synthwave Outrun", bpm: 118, kicks: [0, 4, 8, 12], snares: [4, 12], hats: [2, 6, 10, 14], cowbell: [0, 2, 4, 6, 8, 10, 12, 14], bass: [110, 110, 110, 130.8, 98, 98, 110, 146.8], lead: [440.0, 523.3, 659.3, 523.3, 440.0, 587.3, 659.3, 784.0] },
    trap: { name: "Trap Sub Boom", bpm: 140, kicks: [0, 7, 10], snares: [4, 12], hats: [0, 2, 4, 6, 7, 8, 9, 10, 12, 14], cowbell: [0, 10], bass: [82.4, 0, 0, 98, 82.4, 0, 73.4, 0], lead: [329.6, 0, 392.0, 0, 440.0, 392.0, 0, 329.6] },
    chiptune: { name: "Chiptune 8-Bit", bpm: 160, kicks: [0, 4, 8, 12], snares: [4, 12], hats: [1, 3, 5, 7, 9, 11, 13, 15], cowbell: [0, 3, 5, 7, 8, 11, 13, 15], bass: [130.8, 164.8, 196, 164.8, 110, 146.8, 174.6, 146.8], lead: [523.3, 659.3, 784.0, 1046.5, 880.0, 784.0, 659.3, 784.0] }
  };

  let ac = null;
  let filterNode = null;
  let compressor = null;
  let masterGain = null;
  let recDest = null;
  let stepTimer = null;
  let stepIdx = 0;
  let kaossX = 0.9;
  let kaossY = 0.25;
  let unlocked = false;
  let wasPlayingBeforeHide = false;
  let voiceBuffer = null;
  let voiceSource = null;
  let voiceGain = null;

  function cutoffFromX(x) { return 240 * Math.pow(14000 / 240, Math.max(0, Math.min(1, x))); }
  function qFromY(y) { return 0.7 + (1 - Math.max(0, Math.min(1, y))) * 10.0; }

  function ensureAudio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      filterNode = ac.createBiquadFilter();
      filterNode.type = "lowpass";
      filterNode.frequency.value = cutoffFromX(kaossX);
      filterNode.Q.value = qFromY(kaossY);

      compressor = ac.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;

      masterGain = ac.createGain();
      masterGain.gain.value = S.muted ? 0 : 0.78;

      voiceGain = ac.createGain();
      voiceGain.gain.value = 1.05;
      voiceGain.connect(compressor);

      filterNode.connect(compressor);
      compressor.connect(masterGain);
      masterGain.connect(ac.destination);

      if (ac.createMediaStreamDestination) {
        recDest = ac.createMediaStreamDestination();
        masterGain.connect(recDest);
      }
    }
    if (ac.state === "suspended") {
      ac.resume().catch(() => {});
    }
    return ac;
  }

  function setKaossFilter(x, y) {
    kaossX = Math.max(0, Math.min(1, x));
    kaossY = Math.max(0, Math.min(1, y));
    if (filterNode && ac) {
      filterNode.frequency.setTargetAtTime(cutoffFromX(kaossX), ac.currentTime, 0.02);
      filterNode.Q.setTargetAtTime(qFromY(kaossY), ac.currentTime, 0.02);
    }
  }

  function triggerKick(t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(195, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.13);
    g.gain.setValueAtTime(0.95, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(filterNode); o.start(t); o.stop(t + 0.22);
    S.beatPulse = 1.0;
  }

  function triggerSnare(t) {
    const sz = Math.floor(ac.sampleRate * 0.12);
    const b = ac.createBuffer(1, sz, ac.sampleRate);
    const d = b.getChannelData(0); for (let i = 0; i < sz; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = b;
    const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1100;
    const g = ac.createGain(); g.gain.setValueAtTime(0.46, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    n.connect(hp); hp.connect(g); g.connect(filterNode); n.start(t);

    const body = ac.createOscillator(), bg = ac.createGain();
    body.type = "triangle"; body.frequency.setValueAtTime(220, t); body.frequency.exponentialRampToValueAtTime(120, t + 0.07);
    bg.gain.setValueAtTime(0.28, t); bg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    body.connect(bg); bg.connect(filterNode); body.start(t); body.stop(t + 0.09);
  }

  function triggerHat(t) {
    const sz = Math.floor(ac.sampleRate * 0.04);
    const b = ac.createBuffer(1, sz, ac.sampleRate);
    const d = b.getChannelData(0); for (let i = 0; i < sz; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = b;
    const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 5200;
    const g = ac.createGain(); g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.038);
    n.connect(hp); hp.connect(g); g.connect(filterNode); n.start(t);
  }

  function triggerCowbell(t, step, presetKey) {
    const notes = presetKey === "chiptune" ? [523, 659, 784, 1046, 880, 659] : [587, 659, 523, 698, 587, 784];
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = presetKey === "chiptune" ? "square" : "triangle";
    o.frequency.setValueAtTime(notes[step % notes.length], t);
    g.gain.setValueAtTime(presetKey === "chiptune" ? 0.14 : 0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g); g.connect(filterNode); o.start(t); o.stop(t + 0.15);
  }

  function triggerBass(t, freq) {
    if (!freq) return;
    // Play fundamental + octave overtone so bass is loud and clear on phone speakers
    [freq, freq * 2].forEach((f, idx) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = idx === 0 ? "sawtooth" : "triangle";
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(idx === 0 ? 0.26 : 0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g); g.connect(filterNode); o.start(t); o.stop(t + 0.24);
    });
  }

  function triggerLead(t, freq) {
    if (!freq) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "triangle";
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
    o.connect(g); g.connect(filterNode); o.start(t); o.stop(t + 0.21);
  }

  function playUiClick() {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(1180, t); o.frequency.exponentialRampToValueAtTime(540, t + 0.028);
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    o.connect(g); g.connect(masterGain); o.start(t); o.stop(t + 0.036);
  }

  function playComboNote(streak) {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const t = ctx.currentTime;
    const f = PENTATONIC[Math.max(0, Math.min(PENTATONIC.length - 1, (streak || 1) - 1))];
    [f, f * 1.5].forEach((hz, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = i === 0 ? "triangle" : "sine"; o.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(i === 0 ? 0.26 : 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.connect(g); g.connect(masterGain); o.start(t); o.stop(t + 0.22);
    });
  }

  function playSnip() {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const t = ctx.currentTime;
    [0, 0.055].forEach((off, idx) => {
      const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.05), ctx.sampleRate);
      const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const n = ctx.createBufferSource(); n.buffer = b;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = idx === 0 ? 3200 : 4400; bp.Q.value = 2.5;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.45, t + off); g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.05);
      n.connect(bp); bp.connect(g); g.connect(masterGain); n.start(t + off);
    });
  }

  function playJackpotFanfare() {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(f, t + i * 0.065);
      g.gain.setValueAtTime(0.26, t + i * 0.065); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.36);
      o.connect(g); g.connect(masterGain); o.start(t + i * 0.065); o.stop(t + i * 0.065 + 0.38);
    });
  }

  function playSfx(kind) {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const now = ctx.currentTime;
    if (kind === "snip") { playSnip(); return; }
    if (kind === "boom") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(160, now); o.frequency.exponentialRampToValueAtTime(42, now + 0.62);
      g.gain.setValueAtTime(0.95, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.7);
    } else if (kind === "coin") {
      [987.77, 1318.51].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "square"; o.frequency.setValueAtTime(f, now + i * 0.06);
        g.gain.setValueAtTime(0.16, now + i * 0.06); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.16);
        o.connect(g); g.connect(masterGain); o.start(now + i * 0.06); o.stop(now + i * 0.06 + 0.17);
      });
    } else if (kind === "sparkle") {
      [1046, 1318, 1568, 2093].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(f, now + i * 0.035);
        g.gain.setValueAtTime(0.2, now + i * 0.035); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.25);
        o.connect(g); g.connect(masterGain); o.start(now + i * 0.035); o.stop(now + i * 0.035 + 0.26);
      });
    } else if (kind === "stop") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(580, now); o.frequency.exponentialRampToValueAtTime(55, now + 0.42);
      g.gain.setValueAtTime(0.32, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.45);
    } else if (kind === "pop") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(340, now); o.frequency.exponentialRampToValueAtTime(920, now + 0.09);
      g.gain.setValueAtTime(0.36, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.12);
    } else if (kind === "airhorn") {
      [415, 523, 622].forEach(f => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sawtooth"; o.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.2, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.44);
      });
    } else if (kind === "laser") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(1400, now); o.frequency.exponentialRampToValueAtTime(160, now + 0.22);
      g.gain.setValueAtTime(0.3, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.25);
    } else if (kind === "scratch") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "square"; o.frequency.setValueAtTime(600, now); o.frequency.linearRampToValueAtTime(200, now + 0.08); o.frequency.linearRampToValueAtTime(780, now + 0.16);
      g.gain.setValueAtTime(0.24, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.19);
    } else if (kind === "cheer") {
      playJackpotFanfare();
    } else {
      playUiClick();
    }
    S.beatPulse = Math.max(S.beatPulse, 0.78);
  }

  function startBeat() {
    const ctx = ensureAudio();
    if (!ctx) return;
    stopBeat();
    S.beatPlaying = true;
    const key = S.beatPreset;
    const preset = PRESETS[key] || PRESETS.phonk;
    const stepMs = (60 / preset.bpm / 4) * 1000;
    stepTimer = setInterval(() => {
      if (!ac || S.muted || ac.state === "suspended") return;
      if (S.activeView === "feed" && S.feedPaused) return;
      const k = S.beatPreset;
      const p = PRESETS[k] || PRESETS.phonk;
      const t = ac.currentTime;
      const s = stepIdx % 16;
      if (p.kicks.includes(s)) triggerKick(t);
      if (p.snares.includes(s)) triggerSnare(t);
      if (p.hats.includes(s)) triggerHat(t);
      if (p.cowbell.includes(s)) triggerCowbell(t, s, k);
      if (s % 2 === 0 && p.bass) triggerBass(t, p.bass[(s >> 1) % p.bass.length]);
      if (s % 2 === 0 && p.lead) triggerLead(t, p.lead[(s >> 1) % p.lead.length]);
      stepIdx++;
    }, stepMs);
    if (window.FeedView && typeof window.FeedView.renderMeta === "function") {
      window.FeedView.renderMeta();
    }
  }

  function stopBeat() {
    S.beatPlaying = false;
    if (stepTimer) { clearInterval(stepTimer); stepTimer = null; }
  }

  function setPreset(id) {
    if (!PRESETS[id]) return;
    S.beatPreset = id;
    if (S.beatPlaying) startBeat();
    if (window.TimelineStudio) window.TimelineStudio.renderTracksUI();
  }

  function setMuted(m) {
    S.muted = !!m;
    if (masterGain && ac) masterGain.gain.setValueAtTime(S.muted ? 0 : 0.78, ac.currentTime);
    if (!S.muted && !S.beatPlaying) startBeat();
    if (window.FeedView && typeof window.FeedView.renderMeta === "function") {
      window.FeedView.renderMeta();
    }
  }

  function unlockAndStart() {
    const ctx = ensureAudio();
    if (!ctx) return;
    const kickStart = () => {
      unlocked = true;
      if (!S.muted && !S.beatPlaying) {
        startBeat();
      }
    };
    if (ctx.state === "suspended") {
      ctx.resume().then(kickStart).catch(() => {});
    } else {
      kickStart();
    }
  }

  // Unlock & start sound reliably on the very first touch/tap anywhere
  function onFirstGesture() {
    unlockAndStart();
    if (unlocked) {
      document.removeEventListener("pointerdown", onFirstGesture, true);
      document.removeEventListener("touchstart", onFirstGesture, true);
      document.removeEventListener("click", onFirstGesture, true);
    }
  }
  document.addEventListener("pointerdown", onFirstGesture, true);
  document.addEventListener("touchstart", onFirstGesture, true);
  document.addEventListener("click", onFirstGesture, true);

  // Inside Android WebView (mediaPlaybackRequiresUserGesture=false), also attempt immediate start on load
  if (typeof window.AndroidBridge !== "undefined") {
    setTimeout(() => {
      try { unlockAndStart(); } catch (e) {}
    }, 250);
  }

  // Pause/resume cleanly with app lifecycle
  window.onStudioPause = function () {
    wasPlayingBeforeHide = S.beatPlaying;
    if (ac && ac.state === "running") ac.suspend().catch(() => {});
  };
  window.onStudioResume = function () {
    if (ac && ac.state === "suspended" && !S.muted && wasPlayingBeforeHide) {
      ac.resume().catch(() => {});
    }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) window.onStudioPause();
    else window.onStudioResume();
  });

  function renderAudioDock(container) {
    const top = document.createElement("div");
    top.className = "row-gap";
    top.innerHTML = `
      <button type="button" class="chip-btn ${S.beatPlaying ? "primary" : "primary-teal"}" id="btnBeatToggle">${S.beatPlaying ? "■ Stop Beat" : "▶ Start Beat"}</button>
      <label class="check-label" style="justify-content:center;"><input type="checkbox" id="chkReactive" ${S.audioReactive ? "checked" : ""}> Audio Zoom</label>
    `;
    container.appendChild(top);

    const pRow = document.createElement("div");
    pRow.className = "pill-toggle-row";
    Object.keys(PRESETS).forEach(key => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip-btn" + (S.beatPreset === key ? " active" : "");
      b.textContent = PRESETS[key].name + " · " + PRESETS[key].bpm;
      b.addEventListener("click", () => {
        setPreset(key);
        if (!S.muted && !S.beatPlaying) startBeat();
        playUiClick();
        if (window.Psychology) window.Psychology.reward("beat", 14, "Beat switch");
        renderAudioDockRefresh(container);
      });
      pRow.appendChild(b);
    });
    container.appendChild(pRow);

    const padWrap = document.createElement("div");
    padWrap.className = "kaoss-pad";
    padWrap.id = "kaossPad";
    padWrap.innerHTML = `<span class="kaoss-label">XY KAOSS FILTER · Cutoff / Res</span><div class="kaoss-dot" id="kaossDot" style="left:${Math.round(kaossX * 100)}%;top:${Math.round(kaossY * 100)}%;"></div>`;
    container.appendChild(padWrap);

    let kDown = false;
    const moveKaoss = e => {
      const r = padWrap.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      setKaossFilter(x, y);
      const dot = padWrap.querySelector("#kaossDot");
      dot.style.left = (x * 100).toFixed(1) + "%";
      dot.style.top = (y * 100).toFixed(1) + "%";
    };
    padWrap.addEventListener("pointerdown", e => { kDown = true; ensureAudio(); moveKaoss(e); padWrap.setPointerCapture(e.pointerId); if (window.Psychology) window.Psychology.reward("beat", 8, "Kaoss sweep"); });
    padWrap.addEventListener("pointermove", e => { if (kDown) moveKaoss(e); });
    padWrap.addEventListener("pointerup", () => { kDown = false; });

    const sfxGrid = document.createElement("div");
    sfxGrid.className = "sfx-grid";
    const pads = [
      { id: "boom", label: "💥 808 Boom" },
      { id: "snip", label: "✂ Snip" },
      { id: "coin", label: "🪙 Coin Up" },
      { id: "sparkle", label: "✨ Sparkle" },
      { id: "stop", label: "⏪ Tape Stop" },
      { id: "airhorn", label: "📯 Airhorn" },
      { id: "scratch", label: "💿 Scratch" },
      { id: "laser", label: "⚡ Laser" },
      { id: "cheer", label: "🎉 Fanfare" }
    ];
    pads.forEach(pad => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sfx-pad";
      btn.textContent = pad.label;
      btn.addEventListener("click", () => {
        playSfx(pad.id);
        S.haptic(14);
        if (window.Psychology) window.Psychology.reward("sfx", 8, pad.label);
      });
      sfxGrid.appendChild(btn);
    });
    container.appendChild(sfxGrid);

    top.querySelector("#btnBeatToggle").addEventListener("click", () => {
      if (S.beatPlaying) stopBeat();
      else { S.muted = false; setMuted(false); startBeat(); if (window.Psychology) window.Psychology.reward("beat", 16, "Beat drop"); }
      renderAudioDockRefresh(container);
    });
    top.querySelector("#chkReactive").addEventListener("change", e => {
      S.audioReactive = e.target.checked;
      playUiClick();
    });
  }

  function renderAudioDockRefresh(container) {
    container.innerHTML = "";
    renderAudioDock(container);
  }

  function decayLoop() {
    S.beatPulse *= 0.86;
    if (S.beatPulse < 0.01) S.beatPulse = 0;
    requestAnimationFrame(decayLoop);
  }
  requestAnimationFrame(decayLoop);

  function stopVoiceover() {
    try {
      if (voiceSource) {
        voiceSource.stop();
        voiceSource.disconnect();
        voiceSource = null;
      }
    } catch (e) {}
  }

  function playLoadedVoiceover() {
    if (!voiceBuffer) return false;
    const ctx = ensureAudio();
    if (!ctx || !voiceGain) return false;
    stopVoiceover();
    try {
      voiceSource = ctx.createBufferSource();
      voiceSource.buffer = voiceBuffer;
      voiceSource.connect(voiceGain);
      voiceSource.start(0);
      return true;
    } catch (e) {
      return false;
    }
  }

  async function loadAndPlayVoiceoverWav(arrayBuffer, autoPlay) {
    const ctx = ensureAudio();
    if (!ctx) return false;
    try {
      voiceBuffer = await ctx.decodeAudioData(arrayBuffer);
      if (autoPlay) playLoadedVoiceover();
      return true;
    } catch (e) {
      console.warn("Voiceover decode error:", e);
      return false;
    }
  }

  window.BeatAudio = {
    startBeat,
    stopBeat,
    setPreset,
    setMuted,
    setKaossFilter,
    unlockAndStart,
    playSfx,
    playUiClick,
    playComboNote,
    playSnip,
    playJackpotFanfare,
    renderAudioDock,
    loadAndPlayVoiceoverWav,
    playLoadedVoiceover,
    stopVoiceover,
    hasVoiceover: () => Boolean(voiceBuffer),
    getAudioContext: () => ensureAudio(),
    getMixInput: () => { ensureAudio(); return compressor; },
    getBpm: () => (PRESETS[S.beatPreset] || PRESETS.phonk).bpm,
    getPresetKeys: () => Object.keys(PRESETS),
    getRecordAudioTrack: () => {
      if (!recDest) return null;
      const tracks = recDest.stream.getAudioTracks();
      return tracks.length ? tracks[0] : null;
    }
  };
})();
