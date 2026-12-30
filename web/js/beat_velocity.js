/* Real DSP Spectral-Flux Beat-Drop Detector & CapCut-Style Velocity Edit Engine
 * Inspired by chrisguttandin/web-audio-beat-detector & vegadelalyra/JSBeatDetector on GitHub.
 */
(function () {
  "use strict";

  const S = window.StudioState;

  let customAudioBuffer = null;
  let customAudioName = "";
  let customSource = null;
  let customGain = null;
  let waveformPeaks = []; // 160 normalized amplitude bars
  let beatPeaks = [];     // detected beat-drop timestamps (seconds)
  let detectedBpm = 130;
  let velocityEnabled = false;

  // Real DSP Onset & Autocorrelation BPM Detector on any AudioBuffer
  function analyzeAudioBufferDSP(audioBuffer) {
    const sr = audioBuffer.sampleRate;
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const maxSamples = Math.min(ch0.length, Math.floor(sr * 30)); // analyze up to 30s

    // 1. Build 160-bar visual waveform
    const bars = 160;
    const barSize = Math.max(1, Math.floor(maxSamples / bars));
    const wf = new Array(bars);
    let wfMax = 0.001;
    for (let b = 0; b < bars; b++) {
      let peak = 0;
      const start = b * barSize;
      const end = Math.min(maxSamples, start + barSize);
      for (let i = start; i < end; i += 4) {
        const v = Math.abs(ch1 ? (ch0[i] + ch1[i]) * 0.5 : ch0[i]);
        if (v > peak) peak = v;
      }
      wf[b] = peak;
      if (peak > wfMax) wfMax = peak;
    }
    for (let b = 0; b < bars; b++) wf[b] = wf[b] / wfMax;

    // 2. Low-pass 1-pole filter (~180Hz) to isolate kick/bass transients + frame energy
    const hop = 1024;
    const frames = Math.floor(maxSamples / hop);
    const energy = new Float32Array(frames);
    const rc = 1 / (2 * Math.PI * 190);
    const dt = 1 / sr;
    const alpha = dt / (rc + dt);
    let lp = 0;

    for (let f = 0; f < frames; f++) {
      let sum = 0;
      const base = f * hop;
      for (let k = 0; k < hop; k++) {
        const s = ch1 ? (ch0[base + k] + ch1[base + k]) * 0.5 : ch0[base + k];
        lp += alpha * (s - lp);
        sum += lp * lp;
      }
      energy[f] = Math.sqrt(sum / hop);
    }

    // 3. Half-wave rectified spectral-flux onset envelope
    const flux = new Float32Array(frames);
    for (let f = 1; f < frames; f++) {
      const diff = energy[f] - energy[f - 1];
      flux[f] = diff > 0 ? diff : 0;
    }

    // 4. Adaptive moving-average threshold peak picker (min spacing 260ms)
    const win = 18;
    const minFramesBetween = Math.max(4, Math.floor((0.26 * sr) / hop));
    const peaks = [];
    let lastPeak = -minFramesBetween;
    for (let f = 2; f < frames - 2; f++) {
      let mean = 0, cnt = 0;
      for (let j = Math.max(0, f - win); j < Math.min(frames, f + win); j++) {
        mean += flux[j];
        cnt++;
      }
      mean /= Math.max(1, cnt);
      const thresh = mean * 1.65 + 0.004;
      if (flux[f] > thresh && flux[f] >= flux[f - 1] && flux[f] >= flux[f + 1] && (f - lastPeak) >= minFramesBetween) {
        peaks.push(Number(((f * hop) / sr).toFixed(3)));
        lastPeak = f;
      }
    }

    // 5. Estimate BPM via inter-onset-interval histogram (70..175 BPM)
    let bpm = 130;
    if (peaks.length >= 3) {
      const buckets = {};
      for (let i = 1; i < peaks.length; i++) {
        let dtSec = peaks[i] - peaks[i - 1];
        if (dtSec <= 0.15) continue;
        let cand = 60 / dtSec;
        while (cand < 72) cand *= 2;
        while (cand > 174) cand /= 2;
        const bin = Math.round(cand / 2) * 2;
        buckets[bin] = (buckets[bin] || 0) + 1;
      }
      let bestBin = 130, bestCnt = 0;
      Object.keys(buckets).forEach((k) => {
        if (buckets[k] > bestCnt) { bestCnt = buckets[k]; bestBin = Number(k); }
      });
      bpm = bestBin;
    }

    waveformPeaks = wf;
    beatPeaks = peaks;
    detectedBpm = bpm;
    S.detectedBpm = bpm;
    S.beatPeaks = peaks;
    S.customTrackName = customAudioName;

    drawWaveformOverlay();
    return { bpm, peaks, waveform: wf, duration: audioBuffer.duration };
  }

  async function loadAudioArrayBuffer(arrayBuffer, name) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error("WebAudio unavailable");
    const tmp = new AC();
    try {
      const decoded = await tmp.decodeAudioData(arrayBuffer.slice(0));
      customAudioBuffer = decoded;
      customAudioName = name || "Imported Track";
      const stats = analyzeAudioBufferDSP(decoded);
      S.duration = Math.min(15.0, Math.max(6.0, Number(decoded.duration.toFixed(1))));
      if (window.TimelineStudio) {
        window.TimelineStudio.renderTracksUI();
        window.TimelineStudio.renderDock();
      }
      S.toast(`🎵 DSP Analyzed "${customAudioName}": ${stats.bpm} BPM · ${stats.peaks.length} beat drops!`);
      if (window.Psychology) window.Psychology.reward("beat", 30, stats.bpm + " BPM");
      return stats;
    } finally {
      try { tmp.close(); } catch (e) {}
    }
  }

  async function loadAudioFile(file) {
    if (!file) return null;
    const buf = await file.arrayBuffer();
    return loadAudioArrayBuffer(buf, file.name.slice(0, 26));
  }

  // Synthesize a real playable OfflineAudioContext demo track so users can test DSP Velocity immediately with 1 click!
  async function generateDemoBeatBufferForDSP() {
    const sr = 44100;
    const dur = 10.0;
    const bpm = window.BeatAudio ? window.BeatAudio.getBpm() : 130;
    const off = new OfflineAudioContext(1, Math.floor(sr * dur), sr);
    const beatSec = 60 / bpm;

    for (let t = 0; t < dur - 0.1; t += beatSec) {
      const osc = off.createOscillator();
      const g = off.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(165, t);
      osc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
      g.gain.setValueAtTime(0.95, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g); g.connect(off.destination);
      osc.start(t); osc.stop(t + 0.24);
    }
    const rendered = await off.startRendering();
    customAudioBuffer = rendered;
    customAudioName = `Synth ${bpm} BPM (DSP)`;
    return analyzeAudioBufferDSP(rendered);
  }

  function startCustomAudioPlayback(offsetSec) {
    stopCustomAudioPlayback();
    if (!customAudioBuffer || !window.BeatAudio || !window.BeatAudio.getAudioContext) return false;
    const ctx = window.BeatAudio.getAudioContext();
    const bus = window.BeatAudio.getMixInput();
    if (!ctx || !bus) return false;
    try {
      customGain = ctx.createGain();
      customGain.gain.value = 0.88;
      customSource = ctx.createBufferSource();
      customSource.buffer = customAudioBuffer;
      customSource.loop = true;
      customSource.connect(customGain);
      customGain.connect(bus);
      const off = (offsetSec || 0) % Math.max(0.1, customAudioBuffer.duration);
      customSource.start(0, off);
      return true;
    } catch (e) {
      return false;
    }
  }

  function stopCustomAudioPlayback() {
    try {
      if (customSource) { customSource.stop(); customSource.disconnect(); customSource = null; }
      if (customGain) { customGain.disconnect(); customGain = null; }
    } catch (e) {}
  }

  // CapCut-style Velocity Speed Ramp around detected beat drops
  function getVelocityMultiplier(t) {
    if (!velocityEnabled) return 1.0;
    const peaks = beatPeaks.length ? beatPeaks : buildGridPeaks();
    let nearestDist = 999;
    let signedDist = 999;
    for (let i = 0; i < peaks.length; i++) {
      const d = t - peaks[i];
      if (Math.abs(d) < nearestDist) {
        nearestDist = Math.abs(d);
        signedDist = d;
      }
    }
    // Just BEFORE beat drop (-0.18s..0s): 2.35x speed rush
    if (signedDist < 0 && signedDist > -0.18) return 2.35;
    // RIGHT ON beat drop (0s..+0.14s): dramatic 0.32x slow-mo freeze
    if (signedDist >= 0 && signedDist < 0.14) return 0.32;
    return 1.0;
  }

  function getBeatDropFlash(t) {
    const peaks = beatPeaks.length ? beatPeaks : buildGridPeaks();
    for (let i = 0; i < peaks.length; i++) {
      const d = t - peaks[i];
      if (d >= 0 && d < 0.14) return 1 - d / 0.14;
    }
    return 0;
  }

  function buildGridPeaks() {
    const bpm = window.BeatAudio ? window.BeatAudio.getBpm() : 130;
    const step = 60 / bpm;
    const arr = [];
    for (let t = 0; t < S.duration; t += step * 2) arr.push(t);
    return arr;
  }

  function snapCaptionsToBeatDrops() {
    const peaks = beatPeaks.length >= 3 ? beatPeaks : buildGridPeaks();
    const n = Math.max(1, S.captions.length);
    const stride = Math.max(1, Math.floor(peaks.length / n));
    S.captions.forEach((seg, i) => {
      const start = i === 0 ? 0 : (peaks[Math.min(peaks.length - 1, i * stride)] || (i * (S.duration / n)));
      const next = (i === n - 1) ? S.duration : (peaks[Math.min(peaks.length - 1, (i + 1) * stride)] || ((i + 1) * (S.duration / n)));
      seg.start = Number(start.toFixed(2));
      seg.end = Number(Math.max(start + 0.5, next).toFixed(2));
    });
    if (window.TimelineStudio) {
      window.TimelineStudio.renderTracksUI();
      window.TimelineStudio.renderFrame(S.playhead);
    }
    S.toast(`⚡ Snapped ${n} captions to ${peaks.length} DSP beat drops!`);
  }

  function toggleVelocityMode(force) {
    velocityEnabled = typeof force === "boolean" ? force : !velocityEnabled;
    S.velocityOn = velocityEnabled;
    if (velocityEnabled && !beatPeaks.length) {
      generateDemoBeatBufferForDSP().catch(() => {});
    }
    if (window.BeatAudio) window.BeatAudio.playUiClick();
    S.toast(velocityEnabled ? "⚡ CapCut Velocity Beat-Drop Curve ON!" : "Velocity Curve OFF");
    return velocityEnabled;
  }

  function drawWaveformOverlay() {
    const lane = document.getElementById("tlBeatTrack");
    if (!lane) return;
    let cv = lane.querySelector("canvas.beat-wave-canvas");
    if (!cv) {
      cv = document.createElement("canvas");
      cv.className = "beat-wave-canvas";
      cv.width = 320; cv.height = 18;
      lane.insertBefore(cv, lane.firstChild);
    }
    const g = cv.getContext("2d");
    g.clearRect(0, 0, cv.width, cv.height);
    if (!waveformPeaks.length) return;

    const bw = cv.width / waveformPeaks.length;
    g.fillStyle = "rgba(20, 217, 181, 0.58)";
    for (let i = 0; i < waveformPeaks.length; i++) {
      const h = Math.max(2, waveformPeaks[i] * cv.height);
      g.fillRect(i * bw, (cv.height - h) / 2, Math.max(1, bw - 0.5), h);
    }
    // Draw glowing coral beat-drop markers
    g.fillStyle = "#ff5a36";
    beatPeaks.forEach((pt) => {
      if (pt > S.duration) return;
      const x = (pt / S.duration) * cv.width;
      g.fillRect(x - 1, 0, 2, cv.height);
    });
  }

  window.BeatVelocity = {
    loadAudioFile,
    loadAudioArrayBuffer,
    analyzeAudioBufferDSP,
    generateDemoBeatBufferForDSP,
    startCustomAudioPlayback,
    stopCustomAudioPlayback,
    getVelocityMultiplier,
    getBeatDropFlash,
    snapCaptionsToBeatDrops,
    toggleVelocityMode,
    drawWaveformOverlay,
    isVelocityOn: () => velocityEnabled,
    hasCustomAudio: () => Boolean(customAudioBuffer),
    getCustomAudioName: () => customAudioName,
    getDetectedBpm: () => detectedBpm,
    getBeatPeaks: () => beatPeaks
  };
})();
