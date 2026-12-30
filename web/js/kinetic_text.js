/* Seamless-Loop Beat-Synced Kinetic Typography Engine (inspired by tiktok-edit-kit) */
(function (global) {
  "use strict";

  const STYLES = {
    slam_invert: { label: "Slam + Flash Invert", accent: "#ff5a36", flash: true, shake: 14 },
    hormozi_pop: { label: "Hormozi Bold Pop", accent: "#f5b942", flash: false, shake: 7 },
    whip_slide: { label: "Whip-Slide Kinetic", accent: "#14d9b5", flash: false, shake: 9 },
    glitch_flash: { label: "RGB Glitch Slam", accent: "#ff5a36", flash: true, shake: 18 }
  };

  function create(canvas, opts) {
    const ctx = canvas.getContext("2d");
    const cfg = Object.assign({
      bpm: 132,
      style: "slam_invert",
      lines: ["STOP SCROLLING", "WATCH THIS BEAT", "ZERO WATERMARK", "SEAMLESS LOOP"],
      sound: false
    }, opts || {});

    let lastBeatIdx = -1;
    let running = false;
    let rafId = 0;
    let startMs = performance.now();

    function drawFrame(nowMs) {
      const elapsedSec = ((nowMs - startMs) / 1000);
      const beatSec = 60 / Math.max(60, Math.min(200, Number(cfg.bpm || 132)));
      const lines = cfg.lines && cfg.lines.length ? cfg.lines : ["BEAT LOCKED"];
      const totalBeats = lines.length * 2; // 2 beats per phrase for seamless 4/8 bar loop
      const loopDur = totalBeats * beatSec;
      const loopT = ((elapsedSec % loopDur) + loopDur) % loopDur;
      const beatFloat = loopT / beatSec;
      const phraseIdx = Math.floor(beatFloat / 2) % lines.length;
      const phraseProg = (beatFloat % 2) / 2; // 0..1 within this phrase

      const st = STYLES[cfg.style] || STYLES.slam_invert;
      const impact = Math.max(0, 1 - phraseProg * 6.5); // strong impulse on beat landing

      if (phraseIdx !== lastBeatIdx) {
        lastBeatIdx = phraseIdx;
        if (cfg.sound && global.SfxSynth) {
          try { global.SfxSynth.play(phraseIdx === lines.length - 1 ? "sub_808_drop" : "shutter_slam"); } catch (e) {}
        }
      }

      const w = canvas.width;
      const h = canvas.height;

      // Impact flash invert on first 70ms of beat
      const invert = st.flash && phraseProg < 0.08;
      ctx.fillStyle = invert ? "#f3f4f6" : "#0b0d10";
      ctx.fillRect(0, 0, w, h);

      // Subtle radial beat pulse glow
      const rg = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.72);
      rg.addColorStop(0, st.accent + (impact > 0.3 ? "55" : "22"));
      rg.addColorStop(1, "rgba(11,13,16,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);

      // Beat-synced progress seam ring at bottom
      const barW = (w - 48) * (loopT / loopDur);
      ctx.fillStyle = "rgba(243,244,246,0.14)";
      ctx.fillRect(24, h - 22, w - 48, 6);
      ctx.fillStyle = st.accent;
      ctx.fillRect(24, h - 22, barW, 6);

      // Camera impact shake + scale slam + whip-out exit
      const sx = (Math.sin(nowMs * 0.09) * st.shake * impact);
      const sy = (Math.cos(nowMs * 0.11) * st.shake * impact);
      const exitX = phraseProg > 0.84 ? ((phraseProg - 0.84) / 0.16) * w * 0.9 : 0;
      const scale = 1 + impact * 0.22;

      const text = String(lines[phraseIdx] || "").toUpperCase();
      const words = text.split(/\s+/).filter(Boolean);

      ctx.save();
      ctx.translate(w / 2 + sx + exitX, h / 2 + sy);
      ctx.scale(scale, scale);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const fontSize = Math.max(28, Math.min(54, Math.floor(w / Math.max(7, text.length * 0.52))));
      ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif`;

      // RGB glitch offset for glitch_flash
      if (cfg.style === "glitch_flash" && impact > 0.15) {
        ctx.fillStyle = "rgba(20,217,181,0.75)";
        ctx.fillText(text, -6 * impact, 0);
        ctx.fillStyle = "rgba(255,90,54,0.75)";
        ctx.fillText(text, 6 * impact, 0);
      }

      if (words.length >= 2) {
        const half = Math.ceil(words.length / 2);
        const topLine = words.slice(0, half).join(" ");
        const botLine = words.slice(half).join(" ");
        ctx.fillStyle = invert ? "#0b0d10" : "#ffffff";
        ctx.fillText(topLine, 0, -fontSize * 0.62);
        ctx.fillStyle = invert ? "#ff5a36" : st.accent;
        ctx.fillText(botLine, 0, fontSize * 0.62);
      } else {
        ctx.fillStyle = invert ? "#0b0d10" : st.accent;
        ctx.fillText(text, 0, 0);
      }
      ctx.restore();

      // Top HUD pill (loop indicator)
      ctx.fillStyle = invert ? "rgba(11,13,16,0.75)" : "rgba(243,244,246,0.12)";
      ctx.fillRect(20, 18, 178, 28);
      ctx.fillStyle = invert ? "#ffffff" : "#14d9b5";
      ctx.font = "800 12px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.fillText(`LOOP ${cfg.bpm} BPM · BAR ${phraseIdx + 1}/${lines.length}`, 30, 36);
    }

    function tick(now) {
      if (!running) return;
      drawFrame(now);
      rafId = requestAnimationFrame(tick);
    }

    return {
      cfg,
      setConfig(next) { Object.assign(cfg, next || {}); },
      start() {
        if (running) return;
        running = true;
        startMs = performance.now();
        lastBeatIdx = -1;
        rafId = requestAnimationFrame(tick);
      },
      stop() {
        running = false;
        if (rafId) cancelAnimationFrame(rafId);
      },
      renderOnce() { drawFrame(performance.now()); }
    };
  }

  global.KineticText = { STYLES, create };
})(window);
