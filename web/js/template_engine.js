/* CapCut-Killer Template Code Flywheel (CUT-XXXX) & 9:16 Remix Outro Card Renderer */
(function (global) {
  "use strict";

  const PRESET_TEMPLATES = [
    {
      code: "CUT-ANIME",
      name: "Anime Freeze-Frame Aura",
      category: "Viral Trend",
      retentionLift: "+2.8x 3s Hold",
      bpm: 132,
      shader: "anime_pop",
      sfx: "anime_impact",
      patternInterrupt: "0.25s Inverted Flash Frame",
      velocityCurve: "2.4x → 0.28x Beat Slam",
      captionStyle: "slam_invert",
      accent: "#ff5a36",
      creatorHandle: "@kaizen_drift",
      uses: 18420,
      hookLines: ["WAIT FOR THE", "FREEZE FRAME", "ANIME AURA", "DROP IT NOW"]
    },
    {
      code: "CUT-DROP1",
      name: "Beat-Drop Velocity Slam",
      category: "CapCut Velocity",
      retentionLift: "+36% Fast Cuts",
      bpm: 140,
      shader: "zoom_burn",
      sfx: "riser_drop_combo",
      patternInterrupt: "Riser + 100ms Silence Gap",
      velocityCurve: "2.6x Ramp → 0.30x Drop",
      captionStyle: "hormozi_pop",
      accent: "#14d9b5",
      creatorHandle: "@velo_cuts",
      uses: 24910,
      hookLines: ["STOP SCROLLING", "WATCH THE BEAT", "VELOCITY SLAM", "LOOP IT AGAIN"]
    },
    {
      code: "CUT-HORMO",
      name: "Hormozi Street Hook",
      category: "Talking Head",
      retentionLift: "+32% Completion",
      bpm: 118,
      shader: "whip_pan",
      sfx: "shutter_slam",
      patternInterrupt: "Proof-First Result Flash",
      velocityCurve: "1.15x Punch Cut",
      captionStyle: "hormozi_pop",
      accent: "#f5b942",
      creatorHandle: "@story_lab",
      uses: 31205,
      hookLines: ["NOBODY TELLS YOU", "THIS 3-SECOND TRICK", "2.8X MORE VIEWS", "TRY CODE CUT-HORMO"]
    },
    {
      code: "CUT-FLIP3",
      name: "3-Second Upside-Down Flip",
      category: "Pattern Interrupt",
      retentionLift: "85% 3s Retention",
      bpm: 128,
      shader: "rgb_split",
      sfx: "glitch_zap",
      patternInterrupt: "0.3s Upside-Down Frame",
      velocityCurve: "2.1x → 0.4x Snap",
      captionStyle: "glitch_flash",
      accent: "#ff5a36",
      creatorHandle: "@hook_director",
      uses: 14880,
      hookLines: ["WHY IS THIS", "UPSIDE DOWN?!", "BECAUSE YOU", "STOPPED SCROLLING"]
    },
    {
      code: "CUT-MICRO",
      name: "90s AI Micro-Drama Split",
      category: "2026 Microdrama",
      retentionLift: "+51% Shares",
      bpm: 108,
      shader: "vhs_glitch",
      sfx: "vinyl_rewind",
      patternInterrupt: "Vinyl Rewind Plot Twist",
      velocityCurve: "0.85x Film Cadence",
      captionStyle: "whip_slide",
      accent: "#f5b942",
      creatorHandle: "@retro90s_ai",
      uses: 19650,
      hookLines: ["LONDON 1996", "SHE SAID YES", "UNTIL THE TAPE", "REWOUND BACK"]
    },
    {
      code: "CUT-LIQUD",
      name: "Liquid Warp Transition",
      category: "Shader FX",
      retentionLift: "+44% Replays",
      bpm: 126,
      shader: "liquid_wave",
      sfx: "whoosh_riser",
      patternInterrupt: "Liquid Lens Melt",
      velocityCurve: "1.9x Fluid Ease",
      captionStyle: "whip_slide",
      accent: "#14d9b5",
      creatorHandle: "@shader_witch",
      uses: 11340,
      hookLines: ["NO CAPCUT PRO", "REAL WEBGL SHADER", "142 KB STUDIO", "STEAL THIS RIG"]
    },
    {
      code: "CUT-CLONE",
      name: "Thermal Clone Trio",
      category: "Neural CutOut",
      retentionLift: "+62% Saves",
      bpm: 136,
      shader: "thermal_aura",
      sfx: "sub_808_drop",
      patternInterrupt: "Triple CutOut Echo",
      velocityCurve: "2.35x → 0.32x Echo",
      captionStyle: "slam_invert",
      accent: "#ff5a36",
      creatorHandle: "@cutout_king",
      uses: 16290,
      hookLines: ["1 PHOTO IN", "3 CLONES OUT", "NEURAL MATTE", "ZERO WATERMARK"]
    },
    {
      code: "CUT-TOKYO",
      name: "Kaleido Night Drift",
      category: "Music Edit",
      retentionLift: "+48% Loop Rate",
      bpm: 144,
      shader: "kaleido_pulse",
      sfx: "cash_ping",
      patternInterrupt: "6-Fold Mirror Beat Flash",
      velocityCurve: "2.5x Strobe Sync",
      captionStyle: "glitch_flash",
      accent: "#14d9b5",
      creatorHandle: "@shibuya_edit",
      uses: 13900,
      hookLines: ["POV: 2AM TOKYO", "BEAT-LOCKED", "SEAMLESS LOOP", "DROP YOUR CLIP"]
    }
  ];

  function toBase64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function fromBase64Url(b64) {
    let s = String(b64 || "").replace(/-/g, "+").replace(/_/g, "/");
    while (s.length % 4) s += "=";
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function shortHash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36).toUpperCase().padStart(5, "0").slice(0, 5);
  }

  function getPreset(code) {
    const norm = String(code || "").trim().toUpperCase();
    return PRESET_TEMPLATES.find((t) => t.code === norm) || null;
  }

  function encodeCustomRecipe(cfg) {
    const clean = {
      name: String(cfg.name || "Custom Director Rig").slice(0, 40),
      bpm: Math.max(70, Math.min(200, Number(cfg.bpm || 130))),
      shader: String(cfg.shader || "liquid_wave"),
      sfx: String(cfg.sfx || "riser_drop_combo"),
      captionStyle: String(cfg.captionStyle || "slam_invert"),
      accent: String(cfg.accent || "#ff5a36"),
      creatorHandle: String(cfg.creatorHandle || "@creator").startsWith("@")
        ? String(cfg.creatorHandle || "@creator").slice(0, 26)
        : "@" + String(cfg.creatorHandle || "creator").slice(0, 25),
      hookLines: Array.isArray(cfg.hookLines) && cfg.hookLines.length
        ? cfg.hookLines.slice(0, 6).map((l) => String(l).slice(0, 32))
        : ["DROP YOUR CLIP", "BEAT LOCKED", "NO WATERMARK", "REMIX THIS RIG"]
    };
    const json = JSON.stringify(clean);
    const code = "CUT-" + shortHash(json);
    const payload = toBase64Url(json);
    try {
      const saved = JSON.parse(localStorage.getItem("tiktof_custom_templates") || "{}");
      saved[code] = Object.assign({ code, payload }, clean);
      localStorage.setItem("tiktof_custom_templates", JSON.stringify(saved));
    } catch (e) {}
    return Object.assign({ code, payload }, clean);
  }

  function decodeRecipe(code, payload) {
    if (payload) {
      try {
        const obj = JSON.parse(fromBase64Url(payload));
        return Object.assign({ code: code || ("CUT-" + shortHash(payload)) }, obj);
      } catch (e) {}
    }
    const preset = getPreset(code);
    if (preset) return preset;
    try {
      const saved = JSON.parse(localStorage.getItem("tiktof_custom_templates") || "{}");
      const norm = String(code || "").trim().toUpperCase();
      if (saved[norm]) return saved[norm];
    } catch (e) {}
    return PRESET_TEMPLATES[0];
  }

  function applyToStudio(recipe) {
    const S = global.StudioState;
    if (!S || !recipe) return false;
    S.activeTemplateCode = recipe.code;
    S.activeTemplate = recipe;
    if (recipe.bpm) S.bpm = recipe.bpm;
    if (recipe.hookLines && recipe.hookLines.length) {
      S.captionText = recipe.hookLines.join(" / ");
    }
    if (global.SfxSynth && recipe.sfx) {
      try { global.SfxSynth.play(recipe.sfx); } catch (e) {}
    }
    if (typeof S.toast === "function") {
      S.toast(`🎬 Loaded ${recipe.code} · ${recipe.name} (${recipe.bpm} BPM)`, 3200);
    }
    return true;
  }

  function renderRemixOutroCard(canvas, opts) {
    const ctx = canvas.getContext("2d");
    const w = canvas.width = opts.width || 720;
    const h = canvas.height = opts.height || 1280;
    const code = String(opts.code || "CUT-ANIME").toUpperCase();
    const handle = String(opts.handle || "@elaka");
    const accent = opts.accent || "#ff5a36";
    const teal = "#14d9b5";
    const shareUrl = opts.shareUrl || (location.origin + "/t/" + encodeURIComponent(code));
    const title = opts.title || "REMIX THIS EXACT EDIT";

    // Dark editorial backdrop with subtle radial spotlight
    ctx.fillStyle = "#0b0d10";
    ctx.fillRect(0, 0, w, h);
    const rad = ctx.createRadialGradient(w * 0.5, h * 0.36, 40, w * 0.5, h * 0.36, w * 0.85);
    rad.addColorStop(0, accent + "33");
    rad.addColorStop(0.6, "#14181f22");
    rad.addColorStop(1, "#0b0d1000");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    // Subtle film grid lines
    ctx.strokeStyle = "rgba(243,244,246,0.05)";
    ctx.lineWidth = 1;
    for (let x = 60; x < w; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 60; y < h; y += 60) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Top pill
    ctx.fillStyle = "rgba(20,217,181,0.14)";
    ctx.strokeStyle = teal;
    ctx.lineWidth = 2;
    roundRect(ctx, w * 0.16, 120, w * 0.68, 56, 28);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = teal;
    ctx.font = "800 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText("TIKTOF × CUTOUT AI STUDIO", w / 2, 156);

    // Headline
    ctx.fillStyle = "#f3f4f6";
    ctx.font = "900 54px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    ctx.fillText(title, w / 2, 265);

    ctx.fillStyle = "#9ca3af";
    ctx.font = "600 26px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    ctx.fillText("Drop 1 clip · Auto Beat-Sync · Zero Watermark", w / 2, 315);

    // Giant Template Code Card
    ctx.fillStyle = "#14181f";
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    roundRect(ctx, 76, 370, w - 152, 180, 26);
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = "800 20px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("TEMPLATE CODE", w / 2, 422);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 76px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(code, w / 2, 510);

    // QR Code Container
    const qrSize = 330;
    const qrX = (w - qrSize) / 2;
    const qrY = 600;
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 28);
    ctx.fill();

    if (global.QrShare && typeof global.QrShare.encode === "function") {
      try {
        const mod = global.QrShare.encode(shareUrl);
        const n = mod.size;
        const cell = qrSize / n;
        ctx.fillStyle = "#0b0d10";
        for (let r = 0; r < n; r++) {
          for (let c = 0; c < n; c++) {
            if (mod.isDark(r, c)) {
              ctx.fillRect(qrX + c * cell, qrY + r * cell, Math.ceil(cell), Math.ceil(cell));
            }
          }
        }
      } catch (e) {}
    } else if (global.QrShare && typeof global.QrShare.renderSvg === "function") {
      // Fallback: draw code pattern indicator synchronously and overlay SVG if needed
      drawQrFallback(ctx, qrX, qrY, qrSize, shareUrl);
    }

    // Creator Drop Footer
    ctx.fillStyle = "#f3f4f6";
    ctx.font = "800 32px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    ctx.fillText("Director Drop by " + handle, w / 2, 1055);

    ctx.fillStyle = teal;
    ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("TAP LINK IN BIO · FREE 142 KB APK & WEB", w / 2, 1105);

    // Bottom progress bar (1s Outro aesthetic)
    ctx.fillStyle = "rgba(243,244,246,0.14)";
    roundRect(ctx, 90, 1165, w - 180, 14, 7);
    ctx.fill();
    ctx.fillStyle = accent;
    roundRect(ctx, 90, 1165, (w - 180) * 0.82, 14, 7);
    ctx.fill();
  }

  function drawQrFallback(ctx, x, y, size, url) {
    // Parse SVG rects from QrShare.renderSvg synchronously onto Canvas2D
    try {
      const svg = global.QrShare.renderSvg(url, size, "#0b0d10", "#ffffff");
      const vbMatch = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
      const vb = vbMatch ? Number(vbMatch[1]) : 33;
      const scale = size / vb;
      const rectRe = /<rect[^>]*x="([\d.]+)"[^>]*y="([\d.]+)"[^>]*width="([\d.]+)"[^>]*height="([\d.]+)"[^>]*fill="#0b0d10"/g;
      ctx.fillStyle = "#0b0d10";
      let m;
      while ((m = rectRe.exec(svg)) !== null) {
        ctx.fillRect(x + Number(m[1]) * scale, y + Number(m[2]) * scale, Math.ceil(Number(m[3]) * scale), Math.ceil(Number(m[4]) * scale));
      }
      // Also support <path d="M..."> style SVGs
      const pathMatch = svg.match(/<path[^>]*d="([^"]+)"/);
      if (pathMatch) {
        const p2d = new Path2D(pathMatch[1]);
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.fillStyle = "#0b0d10";
        ctx.fill(p2d);
        ctx.restore();
      }
    } catch (e) {}
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Auto-apply ?t=CODE or #t=CODE when loaded inside Studio
  function bootFromUrl() {
    try {
      const sp = new URLSearchParams(location.search || "");
      const hp = new URLSearchParams((location.hash || "").replace(/^#/, ""));
      const code = sp.get("t") || hp.get("t");
      const payload = sp.get("d") || hp.get("d");
      if (code && global.StudioState) {
        const rec = decodeRecipe(code, payload);
        setTimeout(() => applyToStudio(rec), 450);
      }
    } catch (e) {}
  }

  bootFromUrl();

  global.TemplateEngine = {
    PRESET_TEMPLATES,
    getPreset,
    encodeCustomRecipe,
    decodeRecipe,
    applyToStudio,
    renderRemixOutroCard
  };
})(window);
