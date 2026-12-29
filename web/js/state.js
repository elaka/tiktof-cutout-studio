(function () {
  "use strict";

  const GITHUB_SKILLS = [
    { id: 1, title: "9:16 Vertical Swipe Feed", repo: "salvadordeveloper/flutter-tiktok", view: "feed", summary: "Full-bleed 60fps procedural & uploaded short-video deck with vertical swipe, tap-to-pause, and progress rail." },
    { id: 2, title: "Heart Burst Physics & Danmaku", repo: "sondnpt00343/tiktok-ui", view: "feed", summary: "Double-tap spring heart explosions with Android haptics and live floating bullet comments." },
    { id: 3, title: "Auto-Salience CutOut Matting", repo: "imgly/background-removal-js", view: "cutout", summary: "Border-color sampling, center-salience weighting, RGB distance keying, and alpha-edge feathering." },
    { id: 4, title: "Magic Wand, Chroma & Brush", repo: "Suvink/cut-it-out", view: "cutout", summary: "Connected flood-fill Magic Wand, 1-tap green/blue chroma key, plus erase/restore touch brush with Undo." },
    { id: 5, title: "Die-Cut Sticker & Multi-Layer", repo: "addyosmani/bg-remove", view: "cutout", summary: "Alpha-dilation vinyl contour outline, drop shadow, scenic backdrops, drag/scale/rotate, and blend modes." },
    { id: 6, title: "Multi-Track Scrubbable Timeline", repo: "Augani/openreel-video", view: "timeline", summary: "4-track visual timeline (Scene, CutOut, Text, Beat) with speed ramp (0.5x–2.0x) and keyframe motion presets." },
    { id: 7, title: "Real-Time Cinema & Glitch FX", repo: "walterlow/freecut", view: "timeline", summary: "Live RGB Glitch, VHS Scanlines, Halftone Dots, Kodak Warm LUT, Noir Contrast, and 8-Bit Pixelate shaders." },
    { id: 8, title: "Word-Synced Karaoke Captions", repo: "heygen-com/hyperframes", view: "timeline", summary: "Timed kinetic captions with per-word highlight styles (Impact Pop, Boxed, Outline, Typewriter)." },
    { id: 9, title: "WebAudio Beat Synth & SFX Pads", repo: "AIEraDev/Clypra", view: "timeline", summary: "Procedural step-sequencer (Phonk, Lo-Fi, Hyperpop, Trap), 6 live SFX pads, and FFT audio-reactive zoom." },
    { id: 10, title: "CutOut Remix / Duet Loop", repo: "LanSoSdk/LanSoEditor_advance", view: "feed", summary: "1-tap Remix any Feed clip into CutOut Studio (Split Duet, PiP Corner, Foreground Sticker) & publish back." },
    { id: 11, title: "Google AI Studio Co-Pilot", repo: "google-gemini/gemini-skills", view: "ai", summary: "Gemini 2.5 Flash + offline creative engine for viral scripts, Prompt-to-CutOut stickers, and TTS voiceover." },
    { id: 12, title: "Beat-Cut Slicer & WebM Export", repo: "0xsline/OpenChatCut", view: "arcade", summary: "30s rhythm slicing game that mints trophy stickers, plus real PNG sticker & WebM video recording export." }
  ];

  const DEFAULT_CLIPS = [
    {
      id: "clip-neon-drift",
      author: "@kaizen_drift",
      avatar: "K",
      badge: "PHONK 130",
      caption: "Midnight apex drift — double-tap to pop hearts or hit Remix to cut out the car silhouette #drift #cutout",
      audio: "Phonk Cowbell Drift · 130 BPM",
      beatPreset: "phonk",
      theme: "neon_drift",
      likes: 18420,
      liked: false,
      followed: false,
      isRemix: false,
      comments: [
        { user: "@maya.fx", text: "That alpha rim light is crazy clean" },
        { user: "@jun_cuts", text: "Remixed this with a samurai cat sticker!" },
        { user: "@vfx_rio", text: "130bpm cowbell hits right on the turn" }
      ]
    },
    {
      id: "clip-skate-pop",
      author: "@ollie_studio",
      avatar: "O",
      badge: "LOFI 86",
      caption: "Golden hour kickflip frozen into a vinyl die-cut sticker pack #skate #sticker",
      audio: "Lo-Fi Vinyl Chill · 86 BPM",
      beatPreset: "lofi",
      theme: "skate_sunset",
      likes: 9314,
      liked: false,
      followed: false,
      isRemix: false,
      comments: [
        { user: "@sk8_nina", text: "White die-cut stroke makes it pop off" },
        { user: "@tape_lab", text: "Kodak Warm LUT fits so well" }
      ]
    },
    {
      id: "clip-synth-cat",
      author: "@arcade_cat",
      avatar: "A",
      badge: "HYPER 150",
      caption: "8-bit horizon run with beat-synced zoom punch & halftone FX #arcade #retro",
      audio: "Hyperpop Arcade · 150 BPM",
      beatPreset: "hyperpop",
      theme: "synth_cat",
      likes: 27105,
      liked: false,
      followed: false,
      isRemix: false,
      comments: [
        { user: "@pixel_dev", text: "Beat-Cut Slicer minted my high score!" },
        { user: "@nova.ai", text: "Put RGB Glitch at 45% on this" }
      ]
    },
    {
      id: "clip-parkour-cut",
      author: "@kuro_motion",
      avatar: "M",
      badge: "TRAP 140",
      caption: "Rooftop silhouette flip — tap Remix for Split-Screen Duet mode #parkour #duet",
      audio: "Trap Sub Boom · 140 BPM",
      beatPreset: "trap",
      theme: "parkour_noir",
      likes: 12608,
      liked: false,
      followed: false,
      isRemix: false,
      comments: [
        { user: "@edit_zoe", text: "Duets on this clip are hilarious" },
        { user: "@sub_bass", text: "That audio-reactive pulse is smooth" }
      ]
    },
    {
      id: "clip-boba-pop",
      author: "@sticker_pop",
      avatar: "B",
      badge: "CUTOUT 60",
      caption: "Turn any subject into a glossy bouncing sticker in one tap #foodpop #cutout",
      audio: "Hyperpop Arcade · 150 BPM",
      beatPreset: "hyperpop",
      theme: "boba_pop",
      likes: 15890,
      liked: false,
      followed: false,
      isRemix: false,
      comments: [
        { user: "@boba_club", text: "Exported transparent PNG straight to Downloads" },
        { user: "@kai_ui", text: "Love the tactile coral accent UI" }
      ]
    }
  ];

  const DEFAULT_CAPTIONS = [
    { start: 0.0, end: 3.3, text: "STOP scrolling watch this cutout pop" },
    { start: 3.3, end: 6.6, text: "ONE tap removes the whole background" },
    { start: 6.6, end: 10.0, text: "DROP a beat and export your edit" }
  ];

  let savedKey = "";
  try {
    savedKey = localStorage.getItem("tiktof_gemini_key") || "";
  } catch (e) {}

  window.StudioState = {
    activeView: "feed",
    feedFilter: "foryou",
    feedIndex: 0,
    feedPaused: false,
    feedDanmakuOn: true,
    muted: false,
    clips: JSON.parse(JSON.stringify(DEFAULT_CLIPS)),
    skills: GITHUB_SKILLS,

    // CutOut Studio state
    cutoutBackdrop: "sunset", // transparent | sunset | tokyo | paper | coral | noir
    cutoutTool: "move", // move | wand | erase | restore
    cutoutTolerance: 36,
    cutoutFeather: 2,
    cutoutBrushSize: 22,
    cutoutStrokeWidth: 8,
    cutoutStrokeColor: "#FFFFFF",
    cutoutShadow: true,
    cutoutDuetMode: "none", // none | split | pip
    cutoutDuetBgCanvas: null,
    cutoutLayers: [],
    selectedLayerId: null,
    cutoutCustomStickers: [],

    // Timeline / FX / Captions state
    duration: 10.0,
    playhead: 0.0,
    playing: true,
    speed: 1.0,
    fxMode: "clean", // clean | glitch | vhs | halftone | warm | noir | pixelate
    fxIntensity: 0.65,
    motionPreset: "bounce", // none | bounce | zoom | float | spin | shake
    captionStyle: "impact", // impact | boxed | outline | typewriter
    captions: JSON.parse(JSON.stringify(DEFAULT_CAPTIONS)),
    beatPreset: "phonk",
    beatPlaying: false,
    audioReactive: true,
    beatPulse: 0,

    // AI Studio state
    geminiApiKey: savedKey,
    lastGeneratedScript: null,
    lastGeneratedStickerSvg: null,
    lastGeneratedStickerName: "AI Sticker",

    // Arcade state
    arcadeBest: Number((function () { try { return localStorage.getItem("tiktof_arcade_best") || 0; } catch (e) { return 0; } })()),
    lastArcadeScore: 0,

    listeners: {},
    on(event, fn) {
      if (!this.listeners[event]) this.listeners[event] = [];
      this.listeners[event].push(fn);
    },
    emit(event, payload) {
      (this.listeners[event] || []).forEach(fn => {
        try { fn(payload); } catch (err) { console.error(err); }
      });
    },
    formatCount(n) {
      if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
      if (n >= 1000) return (n / 1000).toFixed(1) + "K";
      return String(n);
    },
    haptic(ms) {
      try {
        if (window.AndroidBridge && typeof window.AndroidBridge.vibrate === "function") {
          window.AndroidBridge.vibrate(ms || 20);
        } else if (navigator.vibrate) {
          navigator.vibrate(ms || 20);
        }
      } catch (e) {}
    },
    toast(msg, durationMs) {
      const el = document.getElementById("toast");
      if (!el) return;
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(window.__toastTimer);
      window.__toastTimer = setTimeout(() => el.classList.remove("show"), durationMs || 2400);
    },
    uid(prefix) {
      return (prefix || "id") + "_" + Math.random().toString(36).slice(2, 9);
    }
  };
})();
