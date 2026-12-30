/* Procedural Web Audio TikTok Transition & Beat-Slam SFX Synthesizer + Real WAV Exporter */
(function (global) {
  "use strict";

  const SFX_CATALOG = [
    { id: "whoosh_riser", name: "Whoosh Riser", dur: 0.9, tag: "Transition" },
    { id: "sub_808_drop", name: "808 Sub Slam", dur: 0.75, tag: "Beat Drop" },
    { id: "glitch_zap", name: "Glitch Stutter Zap", dur: 0.45, tag: "Interrupt" },
    { id: "shutter_slam", name: "Camera Shutter Hit", dur: 0.35, tag: "Cut Punch" },
    { id: "vinyl_rewind", name: "90s Vinyl Rewind", dur: 0.7, tag: "Microdrama" },
    { id: "anime_impact", name: "Anime Aura Flash", dur: 0.85, tag: "Freeze Frame" },
    { id: "cash_ping", name: "Hook Alert Ping", dur: 0.5, tag: "Retention" },
    { id: "riser_drop_combo", name: "1.4s Riser → Silence → Slam", dur: 1.4, tag: "Viral Combo" }
  ];

  let liveCtx = null;
  function getAudioCtx() {
    if (!liveCtx) {
      const AC = global.AudioContext || global.webkitAudioContext;
      if (AC) liveCtx = new AC();
    }
    if (liveCtx && liveCtx.state === "suspended") {
      liveCtx.resume().catch(() => {});
    }
    return liveCtx;
  }

  function makeNoiseBuffer(ctx, dur) {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
    }
    return buf;
  }

  function scheduleSfx(ctx, id, t0) {
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.85, t0);
    master.connect(ctx.destination);

    if (id === "whoosh_riser") {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.9);
      const flt = ctx.createBiquadFilter();
      flt.type = "bandpass";
      flt.Q.setValueAtTime(3.2, t0);
      flt.frequency.setValueAtTime(160, t0);
      flt.frequency.exponentialRampToValueAtTime(4200, t0 + 0.62);
      flt.frequency.exponentialRampToValueAtTime(280, t0 + 0.88);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, t0);
      g.gain.exponentialRampToValueAtTime(0.95, t0 + 0.60);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.88);
      src.connect(flt).connect(g).connect(master);
      src.start(t0); src.stop(t0 + 0.9);
    } else if (id === "sub_808_drop") {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(165, t0);
      osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.14);
      osc.frequency.exponentialRampToValueAtTime(32, t0 + 0.72);
      const g = ctx.createGain();
      g.gain.setValueAtTime(1.0, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.74);
      osc.connect(g).connect(master);
      osc.start(t0); osc.stop(t0 + 0.75);
    } else if (id === "glitch_zap") {
      for (let i = 0; i < 6; i++) {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? "sawtooth" : "square";
        const ti = t0 + i * 0.06;
        osc.frequency.setValueAtTime(220 + ((i * 397) % 1400), ti);
        osc.frequency.exponentialRampToValueAtTime(90, ti + 0.05);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.45, ti);
        g.gain.exponentialRampToValueAtTime(0.001, ti + 0.055);
        osc.connect(g).connect(master);
        osc.start(ti); osc.stop(ti + 0.06);
      }
    } else if (id === "shutter_slam") {
      const src = ctx.createBufferSource();
      src.buffer = makeNoiseBuffer(ctx, 0.12);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(1800, t0);
      const g1 = ctx.createGain();
      g1.gain.setValueAtTime(0.9, t0);
      g1.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
      src.connect(hp).connect(g1).connect(master);
      src.start(t0); src.stop(t0 + 0.08);
      scheduleSfx(ctx, "sub_808_drop", t0 + 0.02);
    } else if (id === "vinyl_rewind") {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(180, t0);
      osc.frequency.exponentialRampToValueAtTime(1400, t0 + 0.42);
      osc.frequency.exponentialRampToValueAtTime(120, t0 + 0.68);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.55, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.7);
      osc.connect(g).connect(master);
      osc.start(t0); osc.stop(t0 + 0.7);
    } else if (id === "anime_impact") {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(980, t0);
      osc.frequency.exponentialRampToValueAtTime(55, t0 + 0.32);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.75, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.6);
      osc.connect(g).connect(master);
      osc.start(t0); osc.stop(t0 + 0.65);
      // Shimmer bell
      const bell = ctx.createOscillator();
      bell.type = "sine";
      bell.frequency.setValueAtTime(1760, t0 + 0.04);
      const gb = ctx.createGain();
      gb.gain.setValueAtTime(0.32, t0 + 0.04);
      gb.gain.exponentialRampToValueAtTime(0.001, t0 + 0.8);
      bell.connect(gb).connect(master);
      bell.start(t0 + 0.04); bell.stop(t0 + 0.84);
    } else if (id === "cash_ping") {
      [1046.5, 1318.5, 1568.0].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        const ti = t0 + idx * 0.055;
        osc.frequency.setValueAtTime(freq, ti);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.35, ti);
        g.gain.exponentialRampToValueAtTime(0.001, ti + 0.32);
        osc.connect(g).connect(master);
        osc.start(ti); osc.stop(ti + 0.34);
      });
    } else {
      // riser_drop_combo: 0.72s riser -> 0.10s tension silence -> 808 slam
      scheduleSfx(ctx, "whoosh_riser", t0);
      scheduleSfx(ctx, "sub_808_drop", t0 + 0.82);
      scheduleSfx(ctx, "shutter_slam", t0 + 0.82);
    }
  }

  function play(id) {
    const ctx = getAudioCtx();
    if (!ctx) return false;
    scheduleSfx(ctx, id || "riser_drop_combo", ctx.currentTime + 0.01);
    return true;
  }

  function encodeWav(audioBuffer) {
    const numChannels = 1;
    const sampleRate = audioBuffer.sampleRate;
    const samples = audioBuffer.getChannelData(0);
    const buf = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buf);
    function writeStr(off, s) {
      for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
    }
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * 2, true);
    view.setUint16(32, numChannels * 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, samples.length * 2, true);
    let offset = 44;
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
    return new Blob([buf], { type: "audio/wav" });
  }

  async function renderWavBlob(id) {
    const item = SFX_CATALOG.find((x) => x.id === id) || SFX_CATALOG[0];
    const OAC = global.OfflineAudioContext || global.webkitOfflineAudioContext;
    const sampleRate = 44100;
    const offCtx = new OAC(1, Math.ceil(sampleRate * (item.dur + 0.15)), sampleRate);
    scheduleSfx(offCtx, item.id, 0.02);
    const rendered = await offCtx.startRendering();
    return encodeWav(rendered);
  }

  async function downloadWav(id) {
    const blob = await renderWavBlob(id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tiktof-${id || "sfx"}.wav`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1000);
    return blob.size;
  }

  global.SfxSynth = { SFX_CATALOG, play, renderWavBlob, downloadWav };
})(window);
