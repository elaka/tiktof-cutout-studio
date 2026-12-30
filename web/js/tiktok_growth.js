(function () {
  "use strict";

  const S = window.StudioState;

  const PUBLIC_URLS = {
    pagesHub: "https://htmlpreview.github.io/?https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/v258.0/index.html",
    pagesWeb: "https://htmlpreview.github.io/?https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/v258.0/web/index.html",
    apkPages: "https://cdn.jsdelivr.net/gh/elaka/tiktof-cutout-studio@v258.0/TikTof-CutOut-Studio.apk",
    apkRaw: "https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/main/TikTof-CutOut-Studio.apk",
    zipRaw: "https://cdn.jsdelivr.net/gh/elaka/tiktof-cutout-studio@v258.0/dist/google-ai-studio-bundle.zip",
    release: "https://github.com/elaka/tiktof-cutout-studio/releases/tag/v258.0",
    repo: "https://github.com/elaka/tiktof-cutout-studio"
  };

  const VIRAL_TEMPLATES = [
    {
      id: "tpl-stop-scroll",
      title: "STOP Scrolling CutOut Reveal",
      category: "POV & Hooks",
      hookFormula: "Pattern Interrupt · 0.8s",
      beat: "phonk",
      fx: "glitch",
      motion: "bounce",
      captionStyle: "hormozi",
      scenes: [
        { start: 0.0, end: 3.0, text: "STOP scrolling look at this edge" },
        { start: 3.0, end: 6.5, text: "ONE tap sliced the whole room" },
        { start: 6.5, end: 10.0, text: "COMMENT drop if you want the app" }
      ],
      postCaption: "Wait till the beat drops on that 1-tap cutout",
      hashtags: "#tiktof #cutoutstudio #editingtutorial #capcut #fyp"
    },
    {
      id: "tpl-pov-editor",
      title: "POV: Phone Editor Replaces PC",
      category: "POV & Hooks",
      hookFormula: "Bold Contrast Claim",
      beat: "ukg",
      fx: "clean",
      motion: "zoom",
      captionStyle: "split_pill",
      scenes: [
        { start: 0.0, end: 3.3, text: "POV you ditched heavy PC editors" },
        { start: 3.3, end: 6.6, text: "THIS 90KB studio runs offline" },
        { start: 6.6, end: 10.0, text: "SAVE this before everyone finds it" }
      ],
      postCaption: "POV: Your whole TikTok sticker + beat studio fits inside one tiny APK",
      hashtags: "#pov #videoediting #androidapps #creators #viral"
    },
    {
      id: "tpl-3-mistakes",
      title: "3 CutOut Mistakes Killing Views",
      category: "POV & Hooks",
      hookFormula: "Loss Aversion Listicle",
      beat: "lofi",
      fx: "warm",
      motion: "float",
      captionStyle: "boxed",
      scenes: [
        { start: 0.0, end: 3.3, text: "3 cutout mistakes ruining your hook" },
        { start: 3.3, end: 6.6, text: "KEEP text inside the safe zone" },
        { start: 6.6, end: 10.0, text: "ADD die-cut borders that pop" }
      ],
      postCaption: "Turn on Safe-Zone HUD before exporting your next edit",
      hashtags: "#tiktoktips #contentcreator #editinghacks #fyp #growthtips"
    },
    {
      id: "tpl-before-after",
      title: "Raw Photo → Viral Sticker",
      category: "Beat Drops",
      hookFormula: "Transformation Reveal",
      beat: "hyperpop",
      fx: "halftone",
      motion: "spin",
      captionStyle: "hormozi",
      scenes: [
        { start: 0.0, end: 3.2, text: "WATCH this boring photo transform" },
        { start: 3.2, end: 6.4, text: "WAIT for the halftone beat drop" },
        { start: 6.4, end: 10.0, text: "RATE this edit 1 to 10 below" }
      ],
      postCaption: "From plain snapshot to bouncing vinyl sticker in 3 seconds",
      hashtags: "#beforeandafter #stickeredit #hyperpop #cutout #fyp"
    },
    {
      id: "tpl-phonk-apex",
      title: "Phonk 130 BPM Beat Sync",
      category: "Beat Drops",
      hookFormula: "High-Energy Sync Cut",
      beat: "phonk",
      fx: "vhs",
      motion: "shake",
      captionStyle: "neon_glow",
      scenes: [
        { start: 0.0, end: 3.1, text: "TURN your volume up right now" },
        { start: 3.1, end: 6.5, text: "SYNC every bar to the cowbell" },
        { start: 6.5, end: 10.0, text: "REMIX this beat in one tap" }
      ],
      postCaption: "130 BPM Phonk cowbell + VHS scanlines hits different",
      hashtags: "#phonk #beatsync #edit #vhs #viraledit"
    },
    {
      id: "tpl-matrix-drop",
      title: "Cyber Matrix Loop Drop",
      category: "Beat Drops",
      hookFormula: "Seamless Visual Loop",
      beat: "synthwave",
      fx: "matrix",
      motion: "zoom",
      captionStyle: "neon_glow",
      scenes: [
        { start: 0.0, end: 3.3, text: "ENTER the cutout studio matrix" },
        { start: 3.3, end: 6.7, text: "GEMINI 4 scripts + synth beats" },
        { start: 6.7, end: 10.0, text: "WATCH how cleanly this loops" }
      ],
      postCaption: "Zero cloud lag. Pure neon Matrix shader live on canvas.",
      hashtags: "#cyberpunk #synthwave #aiedit #matrix #tiktokart"
    },
    {
      id: "tpl-thermal-reveal",
      title: "Thermal Cam Sticker Flex",
      category: "Beat Drops",
      hookFormula: "Visual Curiosity Spike",
      beat: "trap",
      fx: "thermal",
      motion: "bounce",
      captionStyle: "impact",
      scenes: [
        { start: 0.0, end: 3.3, text: "WAIT why does thermal look insane" },
        { start: 3.3, end: 6.6, text: "DROP a trap sub under this" },
        { start: 6.6, end: 10.0, text: "TRY this filter on your selfie" }
      ],
      postCaption: "Infrared thermal shader + 140 BPM Trap boom",
      hashtags: "#thermal #filter #trap #editing #fypシ"
    },
    {
      id: "tpl-product-promo",
      title: "3-Second Product Promo",
      category: "Promo & Duet",
      hookFormula: "Problem → Demo → CTA",
      beat: "afro",
      fx: "clean",
      motion: "bounce",
      captionStyle: "split_pill",
      scenes: [
        { start: 0.0, end: 3.0, text: "NEED viral product cutouts fast" },
        { start: 3.0, end: 6.5, text: "MAGIC wand + vinyl outline pops" },
        { start: 6.5, end: 10.0, text: "TAP share straight to TikTok" }
      ],
      postCaption: "Instant clean product stickers for TikTok Shop promos",
      hashtags: "#tiktokshop #ugc #productpromo #smallbusiness #aistudio"
    },
    {
      id: "tpl-duet-react",
      title: "Split-Screen Duet Reaction",
      category: "Promo & Duet",
      hookFormula: "Dual-Focus Retention",
      beat: "ukg",
      fx: "noir",
      motion: "float",
      captionStyle: "boxed",
      scenes: [
        { start: 0.0, end: 3.3, text: "REACT to any clip side-by-side" },
        { start: 3.3, end: 6.6, text: "PUT yourself inside the cutout" },
        { start: 6.6, end: 10.0, text: "DUET this with your best sticker" }
      ],
      postCaption: "Duet this frame with your craziest CutOut sticker",
      hashtags: "#duet #remix #reaction #ukg #tiktokremix"
    },
    {
      id: "tpl-arcade-flex",
      title: "Beat-Cut Slicer Challenge",
      category: "Promo & Duet",
      hookFormula: "Gamified Comment Bait",
      beat: "chiptune",
      fx: "pixelate",
      motion: "shake",
      captionStyle: "hormozi",
      scenes: [
        { start: 0.0, end: 3.3, text: "CAN you beat my slice score" },
        { start: 3.3, end: 6.6, text: "30 seconds on the 160 BPM beat" },
        { start: 6.6, end: 10.0, text: "MINT your trophy sticker live" }
      ],
      postCaption: "Beat-Cut Slicer challenge! Drop your high score in the comments",
      hashtags: "#challenge #arcade #chiptune #gaming #fyp"
    },
    {
      id: "tpl-ai-duo-story",
      title: "AI Duo Voiceover Hook",
      category: "Promo & Duet",
      hookFormula: "Two-Speaker Curiosity Loop",
      beat: "lofi",
      fx: "warm",
      motion: "zoom",
      captionStyle: "typewriter",
      scenes: [
        { start: 0.0, end: 3.2, text: "HOLD up how did you make that" },
        { start: 3.2, end: 6.6, text: "GEMINI 3.8 Flash TTS voiced both" },
        { start: 6.6, end: 10.0, text: "MIXED right into the MP4 export" }
      ],
      postCaption: "Two-speaker expressive AI voiceover built straight into the timeline",
      hashtags: "#aivoice #gemini #storytelling #tiktokcreator #tech"
    },
    {
      id: "tpl-unpopular-opinion",
      title: "Unpopular Creator Take",
      category: "POV & Hooks",
      hookFormula: "Debate & Comment Trigger",
      beat: "trap",
      fx: "noir",
      motion: "float",
      captionStyle: "outline",
      scenes: [
        { start: 0.0, end: 3.3, text: "UNPOPULAR take on viral edits" },
        { start: 3.3, end: 6.6, text: "AUDIO energy beats 4K cameras" },
        { start: 6.6, end: 10.0, text: "AGREE or disagree in comments" }
      ],
      postCaption: "Do you agree? Crisp rhythm + bold captions beat slow 4K clips every time",
      hashtags: "#unpopularopinion #creator #editing #viral #tiktok"
    }
  ];

  let deferredInstallPrompt = null;
  let activeHookCat = "All";
  let activeQrTarget = "apkPages";

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById("btnQrInstallPwa");
    if (btn) btn.textContent = "📲 Install App (1-Tap)";
  });

  function copyCaptionAndHashtags(customText) {
    const text = (customText || S.viralPostCaption || "Made with TikTof × CutOut AI Studio #tiktof #cutoutstudio #fyp").trim();
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.copyText === "function") {
        window.AndroidBridge.copyText(text);
        S.haptic(16);
        S.toast("Copied caption + hashtags!");
        return true;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
        S.haptic(16);
        S.toast("Copied caption + hashtags!");
        return true;
      }
    } catch (e) {}
    return fallbackCopy(text);
  }

  function fallbackCopy(text) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      document.execCommand("copy");
      ta.remove();
      S.toast("Copied caption + hashtags!");
      return true;
    } catch (e) {
      S.toast("Copy unavailable — select text manually");
      return false;
    }
  }

  function toggleSafeZone(force) {
    S.safeZoneOn = typeof force === "boolean" ? force : !S.safeZoneOn;
    document.querySelectorAll(".tiktok-safezone-overlay").forEach((el) => {
      el.classList.toggle("visible", S.safeZoneOn);
    });
    document.querySelectorAll("[data-safezone-toggle]").forEach((btn) => {
      btn.classList.toggle("active", S.safeZoneOn);
      btn.setAttribute("aria-pressed", String(S.safeZoneOn));
    });
    if (window.BeatAudio) window.BeatAudio.playUiClick();
    S.toast(S.safeZoneOn ? "TikTok Safe-Zone HUD ON (not exported)" : "Safe-Zone HUD OFF");
    return S.safeZoneOn;
  }

  function openExternal(url) {
    if (!url) return;
    if (window.AndroidBridge && typeof window.AndroidBridge.openExternalUrl === "function") {
      window.AndroidBridge.openExternalUrl(url);
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function applyTemplate(tplId) {
    const tpl = VIRAL_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    S.captions = tpl.scenes.map((sc) => ({ start: sc.start, end: sc.end, text: sc.text }));
    S.captionStyle = tpl.captionStyle;
    S.fxMode = tpl.fx;
    S.motionPreset = tpl.motion;
    S.beatPreset = tpl.beat;
    S.viralPostCaption = `${tpl.postCaption} ${tpl.hashtags}`.trim();

    if (window.BeatAudio) {
      window.BeatAudio.setPreset(tpl.beat, S.beatPlaying);
      window.BeatAudio.playUiClick();
    }
    if (window.TimelineStudio) {
      window.TimelineStudio.renderTracksUI();
      window.TimelineStudio.renderDock();
      window.TimelineStudio.renderFrame(S.playhead || 0);
    }
    if (window.Psychology) {
      window.Psychology.reward("fx", 22, tpl.title.slice(0, 14));
    }
    const sheet = document.getElementById("hooksSheet");
    if (sheet) sheet.classList.remove("open");
    window.StudioNav.go("timeline");
    S.haptic(22);
    S.toast(`Applied "${tpl.title}" · ${tpl.beat.toUpperCase()} + ${tpl.captionStyle}`);
  }

  function renderHooksSheet() {
    const body = document.getElementById("hooksSheetBody");
    if (!body) return;
    body.innerHTML = "";

    const cats = ["All", "POV & Hooks", "Beat Drops", "Promo & Duet"];
    const pills = document.createElement("div");
    pills.className = "pill-toggle-row";
    cats.forEach((cat) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip-btn" + (activeHookCat === cat ? " active" : "");
      b.textContent = cat;
      b.addEventListener("click", () => {
        activeHookCat = cat;
        renderHooksSheet();
      });
      pills.appendChild(b);
    });
    body.appendChild(pills);

    const activeCapBox = document.createElement("div");
    activeCapBox.className = "hook-active-cap";
    activeCapBox.innerHTML = `<div class="mini-note">Active Post Caption & Hashtags</div><div class="hook-cap-text"></div><button type="button" class="chip-btn primary-teal" id="btnCopyActiveHashtags">Copy Caption + #Tags</button>`;
    activeCapBox.querySelector(".hook-cap-text").textContent = S.viralPostCaption;
    activeCapBox.querySelector("#btnCopyActiveHashtags").addEventListener("click", () => copyCaptionAndHashtags(S.viralPostCaption));
    body.appendChild(activeCapBox);

    const list = VIRAL_TEMPLATES.filter((t) => activeHookCat === "All" || t.category === activeHookCat);
    list.forEach((tpl) => {
      const card = document.createElement("div");
      card.className = "skill-card";
      card.innerHTML = `
        <div class="skill-card-top">
          <strong>${tpl.title}</strong>
          <button type="button" class="chip-btn primary">Use</button>
        </div>
        <div class="skill-repo">${tpl.hookFormula} · ${tpl.beat.toUpperCase()} · ${tpl.fx} · ${tpl.captionStyle}</div>
        <div class="mini-note">"${tpl.scenes[0].text}"</div>
        <div class="hook-tags-line">${tpl.hashtags}</div>
      `;
      card.querySelector("button").addEventListener("click", () => applyTemplate(tpl.id));
      body.appendChild(card);
    });
  }

  function openHooksSheet() {
    renderHooksSheet();
    const sheet = document.getElementById("hooksSheet");
    if (sheet) sheet.classList.add("open");
    if (window.BeatAudio) window.BeatAudio.playUiClick();
  }

  function renderInstallQrSheet() {
    const body = document.getElementById("installQrSheetBody");
    if (!body) return;
    body.innerHTML = "";

    const url = PUBLIC_URLS[activeQrTarget] || PUBLIC_URLS.apkPages;

    const toggleRow = document.createElement("div");
    toggleRow.className = "pill-toggle-row";
    [
      { key: "apkPages", label: "Direct .APK (CDN)" },
      { key: "pagesWeb", label: "Live Web Studio" }
    ].forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip-btn" + (activeQrTarget === opt.key ? " active" : "");
      b.textContent = opt.label;
      b.addEventListener("click", () => {
        activeQrTarget = opt.key;
        renderInstallQrSheet();
      });
      toggleRow.appendChild(b);
    });
    body.appendChild(toggleRow);

    const qrWrap = document.createElement("div");
    qrWrap.className = "qr-card";
    const qrBox = document.createElement("div");
    qrBox.className = "qr-svg-box";
    qrBox.id = "qrSvgContainer";
    try {
      qrBox.innerHTML = window.QrShare
        ? window.QrShare.renderSvg(url, 212, "#0b0d10", "#ffffff")
        : "QR unavailable";
    } catch (e) {
      qrBox.textContent = "QR Error: " + e.message;
    }
    const qrLabel = document.createElement("div");
    qrLabel.className = "qr-url-label";
    qrLabel.textContent = url;
    const qrHint = document.createElement("div");
    qrHint.className = "mini-note";
    qrHint.textContent = activeQrTarget === "apkPages"
      ? "Direct HTTPS download for signed TikTof-CutOut-Studio.apk (v257.1.0, proper Android APK MIME)."
      : "Opens the self-contained single-file web studio directly in any mobile browser.";
    qrWrap.appendChild(qrBox);
    qrWrap.appendChild(qrLabel);
    qrWrap.appendChild(qrHint);
    body.appendChild(qrWrap);

    const actions = document.createElement("div");
    actions.className = "qr-actions-grid";
    actions.innerHTML = `
      <a class="btn-block btn-coral qr-link-btn" href="${PUBLIC_URLS.apkRaw}" target="_blank" rel="noopener">⬇ Download Signed .APK</a>
      <button type="button" class="btn-block btn-teal" id="btnQrInstallPwa">${deferredInstallPrompt ? "📲 Install App (1-Tap)" : "📲 Add to Home Screen"}</button>
      <a class="btn-block btn-surface qr-link-btn" href="${PUBLIC_URLS.zipRaw}" target="_blank" rel="noopener">⬇ AI Studio .ZIP</a>
      <button type="button" class="btn-block btn-surface" id="btnQrShareLink">📤 Share App Link</button>
    `;
    actions.querySelector("#btnQrInstallPwa").addEventListener("click", async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice.catch(() => null);
        if (choice && choice.outcome === "accepted") S.toast("Installing TikTof CutOut Studio!");
        deferredInstallPrompt = null;
        return;
      }
      S.toast("Chrome/Edge: Menu ⋮ → Install App · Safari: Share → Add to Home Screen", 3600);
    });
    actions.querySelector("#btnQrShareLink").addEventListener("click", () => shareAppLink(url));
    body.appendChild(actions);

    const copyRow = document.createElement("div");
    copyRow.className = "row-gap";
    copyRow.innerHTML = `<input type="text" class="text-input" readonly value="${url}" /><button type="button" class="chip-btn primary" style="flex:0 0 auto;height:36px;">Copy</button>`;
    copyRow.querySelector("input").addEventListener("click", (e) => e.target.select());
    copyRow.querySelector("button").addEventListener("click", () => copyCaptionAndHashtags(url));
    body.appendChild(copyRow);
  }

  function openInstallQrSheet() {
    renderInstallQrSheet();
    const sheet = document.getElementById("installQrSheet");
    if (sheet) sheet.classList.add("open");
    if (window.BeatAudio) window.BeatAudio.playUiClick();
  }

  function shareAppLink(url) {
    const targetUrl = url || PUBLIC_URLS.pagesHub;
    const msg = "Make viral TikTok cutouts, beats & Gemini AI hooks free — TikTof × CutOut Studio v257.0";
    if (window.AndroidBridge && typeof window.AndroidBridge.shareAppLink === "function") {
      window.AndroidBridge.shareAppLink(targetUrl, msg);
      return;
    }
    if (navigator.share) {
      navigator.share({ title: "TikTof × CutOut AI Studio", text: msg, url: targetUrl }).catch(() => {});
      return;
    }
    copyCaptionAndHashtags(targetUrl);
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onloadend = () => resolve(String(r.result || ""));
      r.onerror = () => reject(new Error("Blob read failed"));
      r.readAsDataURL(blob);
    });
  }

  function dataUrlToBlob(dataUrl, fallbackMime) {
    const parts = String(dataUrl).split(",");
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = (mimeMatch && mimeMatch[1]) || fallbackMime || "image/png";
    const bin = atob(parts[1] || "");
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  async function shareMediaToTikTok(opts) {
    const fileName = opts.fileName || "tiktof-edit-" + Date.now() + ".png";
    const mimeType = opts.mimeType || "image/png";
    const caption = (opts.caption || S.viralPostCaption || "").trim();

    if (caption) copyCaptionAndHashtags(caption);

    // 1. Native Android APK Direct-to-TikTok Share Intent
    if (window.AndroidBridge && typeof window.AndroidBridge.shareToTikTok === "function") {
      const dataUrl = opts.dataUrl || (opts.blob ? await blobToDataUrl(opts.blob) : "");
      if (dataUrl) {
        window.AndroidBridge.shareToTikTok(dataUrl, fileName, mimeType, caption);
        if (window.Psychology) window.Psychology.reward("remix", 28, "TikTok!");
        return true;
      }
    }

    // 2. Web Share API Level 2 (mobile browsers sharing real File directly to TikTok)
    const blob = opts.blob || (opts.dataUrl ? dataUrlToBlob(opts.dataUrl, mimeType) : null);
    if (blob && typeof File !== "undefined" && navigator.share && navigator.canShare) {
      try {
        const file = new File([blob], fileName, { type: mimeType });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: "TikTof × CutOut Edit", text: caption });
          if (window.Psychology) window.Psychology.reward("remix", 28, "Shared!");
          return true;
        }
      } catch (err) {
        if (err && err.name === "AbortError") return false;
      }
    }

    // 3. Desktop fallback: download file + caption already copied
    if (window.StudioIO) {
      if (opts.dataUrl) window.StudioIO.downloadDataUrl(opts.dataUrl, fileName, mimeType);
      else if (blob) window.StudioIO.downloadBlob(blob, fileName, mimeType);
    }
    S.toast("Saved file + copied caption! Upload on TikTok");
    return false;
  }

  function bindUi() {
    document.querySelectorAll("[data-open-hooks]").forEach((btn) => {
      btn.addEventListener("click", openHooksSheet);
    });
    document.querySelectorAll("[data-open-qr]").forEach((btn) => {
      btn.addEventListener("click", openInstallQrSheet);
    });
    document.querySelectorAll("[data-safezone-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => toggleSafeZone());
    });
  }

  bindUi();

  window.TikTokGrowth = {
    PUBLIC_URLS,
    VIRAL_TEMPLATES,
    toggleSafeZone,
    openHooksSheet,
    applyTemplate,
    openInstallQrSheet,
    copyCaptionAndHashtags,
    shareMediaToTikTok,
    shareAppLink,
    openExternal
  };
})();
