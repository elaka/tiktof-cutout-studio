(function () {
  "use strict";

  const S = window.StudioState;
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

  const PRESETS = {
    phonk: { name: "Phonk Cowbell", bpm: 130, kicks: [0, 4, 8, 11, 14], snares: [4, 12], hats: [2, 6, 10, 14, 15], cowbell: [0, 3, 6, 8, 10, 13], bass: [55, 55, 0, 58, 55, 0, 49, 55] },
    ukg: { name: "UK Garage 2-Step", bpm: 134, kicks: [0, 6, 10], snares: [4, 12], hats: [2, 3, 6, 7, 10, 11, 14, 15], cowbell: [0, 6, 14], bass: [65, 0, 73, 65, 58, 0, 65, 78] },
    lofi: { name: "Lo-Fi Vinyl", bpm: 86, kicks: [0, 6, 8, 13], snares: [4, 12], hats: [0, 2, 4, 6, 8, 10, 12, 14], cowbell: [], bass: [65, 65, 58, 58, 52, 52, 49, 55] },
    hyperpop: { name: "Hyperpop Arcade", bpm: 150, kicks: [0, 2, 4, 8, 10, 12, 14], snares: [4, 12, 15], hats: [1, 3, 5, 7, 9, 11, 13, 15], cowbell: [0, 4, 7, 11], bass: [110, 130, 98, 146, 110, 165, 130, 98] },
    afro: { name: "Afrobeats Bounce", bpm: 108, kicks: [0, 3, 8, 11], snares: [6, 14], hats: [0, 2, 4, 6, 8, 10, 12, 14], cowbell: [2, 6, 10, 14], bass: [65, 0, 82, 0, 73, 65, 55, 0] },
    synthwave: { name: "Synthwave Outrun", bpm: 118, kicks: [0, 4, 8, 12], snares: [4, 12], hats: [2, 6, 10, 14], cowbell: [0, 2, 4, 6, 8, 10, 12, 14], bass: [55, 55, 55, 65, 49, 49, 55, 73] },
    trap: { name: "Trap Sub Boom", bpm: 140, kicks: [0, 7, 10], snares: [4, 12], hats: [0, 2, 4, 6, 7, 8, 9, 10, 12, 14], cowbell: [0, 10], bass: [41, 0, 0, 49, 41, 0, 37, 0] },
    chiptune: { name: "Chiptune 8-Bit", bpm: 160, kicks: [0, 4, 8, 12], snares: [4, 12], hats: [1, 3, 5, 7, 9, 11, 13, 15], cowbell: [0, 3, 5, 7, 8, 11, 13, 15], bass: [130, 164, 196, 164, 110, 146, 174, 146] }
  };

  let ac = null;
  let filterNode = null;
  let masterGain = null;
  let recDest = null;
  let stepTimer = null;
  let stepIdx = 0;
  let kaossX = 0.78;
  let kaossY = 0.35;

  function ensureAudio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      filterNode = ac.createBiquadFilter();
      filterNode.type = "lowpass";
      filterNode.frequency.value = cutoffFromX(kaossX);
      filterNode.Q.value = qFromY(kaossY);
      masterGain = ac.createGain();
      masterGain.gain.value = S.muted ? 0 : 0.44;
      filterNode.connect(masterGain);
      masterGain.connect(ac.destination);
      if (ac.createMediaStreamDestination) {
        recDest = ac.createMediaStreamDestination();
        masterGain.connect(recDest);
      }
    }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }

  function cutoffFromX(x) { return 180 * Math.pow(12000 / 180, Math.max(0, Math.min(1, x))); }
  function qFromY(y) { return 0.7 + (1 - Math.max(0, Math.min(1, y))) * 13.3; }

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
    o.type = "sine"; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(36, t + 0.14);
    g.gain.setValueAtTime(0.95, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    o.connect(g); g.connect(filterNode); o.start(t); o.stop(t + 0.23);
    S.beatPulse = 1.0;
  }

  function triggerSnare(t) {
    const sz = Math.floor(ac.sampleRate * 0.11);
    const b = ac.createBuffer(1, sz, ac.sampleRate);
    const d = b.getChannelData(0); for (let i = 0; i < sz; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = b;
    const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1200;
    const g = ac.createGain(); g.gain.setValueAtTime(0.36, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    n.connect(hp); hp.connect(g); g.connect(filterNode); n.start(t);
  }

  function triggerHat(t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "square"; o.frequency.setValueAtTime(6600, t);
    g.gain.setValueAtTime(0.038, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.032);
    o.connect(g); g.connect(filterNode); o.start(t); o.stop(t + 0.036);
  }

  function triggerCowbell(t, step, presetKey) {
    const notes = presetKey === "chiptune" ? [523, 659, 784, 1046, 880, 659] : [587, 659, 523, 698, 587, 784];
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = presetKey === "chiptune" ? "square" : "triangle";
    o.frequency.setValueAtTime(notes[step % notes.length], t);
    g.gain.setValueAtTime(presetKey === "chiptune" ? 0.08 : 0.17, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g); g.connect(filterNode); o.start(t); o.stop(t + 0.15);
  }

  function triggerBass(t, freq) {
    if (!freq) return;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = "sawtooth"; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    o.connect(g); g.connect(filterNode); o.start(t); o.stop(t + 0.26);
  }

  function playUiClick() {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(1120, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.022);
    g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.024);
    o.connect(g); g.connect(masterGain); o.start(t); o.stop(t + 0.028);
  }

  function playComboNote(streak) {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const t = ctx.currentTime;
    const f = PENTATONIC[Math.max(0, Math.min(PENTATONIC.length - 1, (streak || 1) - 1))];
    [f, f * 1.5].forEach((hz, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = i === 0 ? "triangle" : "sine"; o.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(i === 0 ? 0.16 : 0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g); g.connect(masterGain); o.start(t); o.stop(t + 0.2);
    });
  }

  function playSnip() {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const t = ctx.currentTime;
    [0, 0.055].forEach((off, idx) => {
      const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.045), ctx.sampleRate);
      const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const n = ctx.createBufferSource(); n.buffer = b;
      const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = idx === 0 ? 3600 : 4800; bp.Q.value = 3;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.32, t + off); g.gain.exponentialRampToValueAtTime(0.001, t + off + 0.045);
      n.connect(bp); bp.connect(g); g.connect(masterGain); n.start(t + off);
    });
  }

  function playJackpotFanfare() {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const t = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(f, t + i * 0.065);
      g.gain.setValueAtTime(0.18, t + i * 0.065); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.36);
      o.connect(g); g.connect(masterGain); o.start(t + i * 0.065); o.stop(t + i * 0.065 + 0.38);
    });
  }

  function playSfx(kind) {
    const ctx = ensureAudio(); if (!ctx || S.muted) return;
    const now = ctx.currentTime;
    if (kind === "snip") { playSnip(); return; }
    if (kind === "boom") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(125, now); o.frequency.exponentialRampToValueAtTime(28, now + 0.65);
      g.gain.setValueAtTime(0.95, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.75);
    } else if (kind === "coin") {
      [987.77, 1318.51].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "square"; o.frequency.setValueAtTime(f, now + i * 0.06);
        g.gain.setValueAtTime(0.09, now + i * 0.06); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.16);
        o.connect(g); g.connect(masterGain); o.start(now + i * 0.06); o.stop(now + i * 0.06 + 0.17);
      });
    } else if (kind === "sparkle") {
      [1046, 1318, 1568, 2093].forEach((f, i) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(f, now + i * 0.035);
        g.gain.setValueAtTime(0.11, now + i * 0.035); g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.035 + 0.25);
        o.connect(g); g.connect(masterGain); o.start(now + i * 0.035); o.stop(now + i * 0.035 + 0.26);
      });
    } else if (kind === "stop") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(540, now); o.frequency.exponentialRampToValueAtTime(42, now + 0.42);
      g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.45);
    } else if (kind === "pop") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(320, now); o.frequency.exponentialRampToValueAtTime(860, now + 0.09);
      g.gain.setValueAtTime(0.28, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.12);
    } else if (kind === "airhorn") {
      [415, 523, 622].forEach(f => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "sawtooth"; o.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.12, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.44);
      });
    } else if (kind === "laser") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(1400, now); o.frequency.exponentialRampToValueAtTime(140, now + 0.22);
      g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.25);
    } else if (kind === "scratch") {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "square"; o.frequency.setValueAtTime(600, now); o.frequency.linearRampToValueAtTime(180, now + 0.08); o.frequency.linearRampToValueAtTime(740, now + 0.16);
      g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.19);
    } else if (kind === "cheer") {
      playJackpotFanfare();
    } else {
      playUiClick();
    }
    S.beatPulse = Math.max(S.beatPulse, 0.78);
  }

  function startBeat() {
    ensureAudio();
    stopBeat();
    S.beatPlaying = true;
    const key = S.beatPreset;
    const preset = PRESETS[key] || PRESETS.phonk;
    const stepMs = (60 / preset.bpm / 4) * 1000;
    stepTimer = setInterval(() => {
      if (!ac || S.muted) return;
      const k = S.beatPreset;
      const p = PRESETS[k] || PRESETS.phonk;
      const t = ac.currentTime;
      const s = stepIdx % 16;
      if (p.kicks.includes(s)) triggerKick(t);
      if (p.snares.includes(s)) triggerSnare(t);
      if (p.hats.includes(s)) triggerHat(t);
      if (p.cowbell.includes(s)) triggerCowbell(t, s, k);
      if (s % 2 === 0 && p.bass) triggerBass(t, p.bass[(s >> 1) % p.bass.length]);
      stepIdx++;
    }, stepMs);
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
    if (masterGain && ac) masterGain.gain.setValueAtTime(m ? 0 : 0.44, ac.currentTime);
  }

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
      else { startBeat(); if (window.Psychology) window.Psychology.reward("beat", 16, "Beat drop"); }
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

  window.BeatAudio = {
    startBeat,
    stopBeat,
    setPreset,
    setMuted,
    setKaossFilter,
    playSfx,
    playUiClick,
    playComboNote,
    playSnip,
    playJackpotFanfare,
    renderAudioDock,
    getBpm: () => (PRESETS[S.beatPreset] || PRESETS.phonk).bpm,
    getPresetKeys: () => Object.keys(PRESETS),
    getRecordAudioTrack: () => {
      if (!recDest) return null;
      const tracks = recDest.stream.getAudioTracks();
      return tracks.length ? tracks[0] : null;
    }
  };
})();
