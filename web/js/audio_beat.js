(function () {
  "use strict";

  const S = window.StudioState;
  const PRESETS = {
    phonk: { name: "Phonk Cowbell", bpm: 130, kicks: [0, 4, 8, 11, 14], snares: [4, 12], hats: [2, 6, 10, 14, 15], cowbell: [0, 3, 6, 8, 10, 13] },
    lofi: { name: "Lo-Fi Vinyl", bpm: 86, kicks: [0, 6, 8, 13], snares: [4, 12], hats: [0, 2, 4, 6, 8, 10, 12, 14], cowbell: [] },
    hyperpop: { name: "Hyperpop Arcade", bpm: 150, kicks: [0, 2, 4, 8, 10, 12, 14], snares: [4, 12, 15], hats: [1, 3, 5, 7, 9, 11, 13, 15], cowbell: [0, 4, 7, 11] },
    trap: { name: "Trap Sub Boom", bpm: 140, kicks: [0, 7, 10], snares: [4, 12], hats: [0, 2, 4, 6, 7, 8, 9, 10, 12, 14], cowbell: [0, 10] }
  };

  let ac = null;
  let masterGain = null;
  let recDest = null;
  let stepTimer = null;
  let stepIdx = 0;

  function ensureAudio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      masterGain = ac.createGain();
      masterGain.gain.value = S.muted ? 0 : 0.42;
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

  function triggerKick(time) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);
    g.gain.setValueAtTime(0.95, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    osc.connect(g); g.connect(masterGain);
    osc.start(time); osc.stop(time + 0.23);
    S.beatPulse = 1.0;
  }

  function triggerSnare(time) {
    const bufSize = ac.sampleRate * 0.11;
    const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ac.createBufferSource();
    noise.buffer = buf;
    const hp = ac.createBiquadFilter();
    hp.type = "highpass"; hp.frequency.value = 1200;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.36, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    noise.connect(hp); hp.connect(g); g.connect(masterGain);
    noise.start(time);
  }

  function triggerHat(time) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(6400, time);
    g.gain.setValueAtTime(0.04, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.035);
    osc.connect(g); g.connect(masterGain);
    osc.start(time); osc.stop(time + 0.04);
  }

  function triggerCowbell(time, step) {
    const notes = [587, 659, 523, 698, 587, 784];
    const freq = notes[step % notes.length];
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.18, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    osc.connect(g); g.connect(masterGain);
    osc.start(time); osc.stop(time + 0.15);
  }

  function playSfx(kind) {
    const ctx = ensureAudio();
    if (!ctx || S.muted) return;
    const now = ctx.currentTime;
    if (kind === "pop") {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.setValueAtTime(320, now); o.frequency.exponentialRampToValueAtTime(860, now + 0.09);
      g.gain.setValueAtTime(0.28, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.12);
    } else if (kind === "airhorn") {
      [415, 523, 622].forEach(f => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = "sawtooth"; o.frequency.setValueAtTime(f, now);
        g.gain.setValueAtTime(0.12, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.44);
      });
    } else if (kind === "laser") {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = "sawtooth"; o.frequency.setValueAtTime(1400, now); o.frequency.exponentialRampToValueAtTime(140, now + 0.22);
      g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.25);
    } else if (kind === "whoosh") {
      const b = ctx.createBuffer(1, ctx.sampleRate * 0.26, ctx.sampleRate);
      const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const n = ctx.createBufferSource(); n.buffer = b;
      const flt = ctx.createBiquadFilter(); flt.type = "bandpass";
      flt.frequency.setValueAtTime(240, now); flt.frequency.exponentialRampToValueAtTime(2400, now + 0.25);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.32, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      n.connect(flt); flt.connect(g); g.connect(masterGain); n.start(now);
    } else if (kind === "scratch") {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = "square";
      o.frequency.setValueAtTime(600, now);
      o.frequency.linearRampToValueAtTime(180, now + 0.08);
      o.frequency.linearRampToValueAtTime(740, now + 0.16);
      g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(g); g.connect(masterGain); o.start(now); o.stop(now + 0.19);
    } else if (kind === "cheer") {
      [523, 659, 784, 1046].forEach((f, idx) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = "triangle"; o.frequency.setValueAtTime(f, now + idx * 0.045);
        g.gain.setValueAtTime(0.14, now + idx * 0.045); g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.25);
        o.connect(g); g.connect(masterGain); o.start(now + idx * 0.045); o.stop(now + idx * 0.045 + 0.26);
      });
    }
    S.beatPulse = Math.max(S.beatPulse, 0.75);
  }

  function startBeat() {
    ensureAudio();
    stopBeat();
    S.beatPlaying = true;
    const preset = PRESETS[S.beatPreset] || PRESETS.phonk;
    const stepMs = (60 / preset.bpm / 4) * 1000;
    stepTimer = setInterval(() => {
      if (!ac || S.muted) return;
      const p = PRESETS[S.beatPreset] || PRESETS.phonk;
      const t = ac.currentTime;
      const s = stepIdx % 16;
      if (p.kicks.includes(s)) triggerKick(t);
      if (p.snares.includes(s)) triggerSnare(t);
      if (p.hats.includes(s)) triggerHat(t);
      if (p.cowbell.includes(s)) triggerCowbell(t, s);
      stepIdx++;
    }, stepMs);
  }

  function stopBeat() {
    S.beatPlaying = false;
    if (stepTimer) {
      clearInterval(stepTimer);
      stepTimer = null;
    }
  }

  function setPreset(id) {
    if (!PRESETS[id]) return;
    S.beatPreset = id;
    if (S.beatPlaying) startBeat();
    if (window.TimelineStudio) window.TimelineStudio.renderTracksUI();
  }

  function setMuted(m) {
    if (masterGain && ac) masterGain.gain.setValueAtTime(m ? 0 : 0.42, ac.currentTime);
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
        renderAudioDockRefresh(container);
      });
      pRow.appendChild(b);
    });
    container.appendChild(pRow);

    const sfxGrid = document.createElement("div");
    sfxGrid.className = "sfx-grid";
    const pads = [
      { id: "airhorn", label: "📯 Airhorn" },
      { id: "scratch", label: "💿 Scratch" },
      { id: "whoosh", label: "💨 Whoosh" },
      { id: "pop", label: "🫧 Pop" },
      { id: "laser", label: "⚡ Laser" },
      { id: "cheer", label: "✨ Chime" }
    ];
    pads.forEach(pad => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sfx-pad";
      btn.textContent = pad.label;
      btn.addEventListener("click", () => {
        playSfx(pad.id);
        S.haptic(14);
      });
      sfxGrid.appendChild(btn);
    });
    container.appendChild(sfxGrid);

    top.querySelector("#btnBeatToggle").addEventListener("click", () => {
      if (S.beatPlaying) stopBeat();
      else startBeat();
      renderAudioDockRefresh(container);
    });
    top.querySelector("#chkReactive").addEventListener("change", e => {
      S.audioReactive = e.target.checked;
    });
  }

  function renderAudioDockRefresh(container) {
    container.innerHTML = "";
    renderAudioDock(container);
  }

  // Smooth pulse decay loop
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
    playSfx,
    renderAudioDock,
    getBpm: () => (PRESETS[S.beatPreset] || PRESETS.phonk).bpm,
    getRecordAudioTrack: () => {
      if (!recDest) return null;
      const tracks = recDest.stream.getAudioTracks();
      return tracks.length ? tracks[0] : null;
    }
  };
})();
