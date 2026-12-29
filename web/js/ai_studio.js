(function () {
  "use strict";

  const S = window.StudioState;

  function updateModeBadge() {
    const badge = document.getElementById("aiModeBadge");
    if (!badge) return;
    badge.textContent = S.geminiApiKey ? "Gemini 2.5 Flash Ready" : "Offline Creative Engine";
  }

  async function callGemini(prompt) {
    if (!S.geminiApiKey) throw new Error("NO_KEY");
    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(S.geminiApiKey);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    const txt = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
    if (!txt) throw new Error("Empty Gemini response");
    return txt;
  }

  function buildOfflineScript(topic) {
    const clean = (topic || "cutout remix").trim();
    const upper = clean.split(/\s+/).slice(0, 3).join(" ").toUpperCase();
    const tag1 = "#" + clean.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 14) || "#tiktof";
    return {
      source: "Offline Engine",
      scenes: [
        { start: 0.0, end: 3.3, text: `WAIT watch this ${upper} cutout` },
        { start: 3.3, end: 6.6, text: `ONE tap slices clean alpha edges` },
        { start: 6.6, end: 10.0, text: `SYNC the beat and drop it live` }
      ],
      hashtags: [tag1, "#tiktof", "#cutoutstudio", "#aistudio", "#remix"]
    };
  }

  function buildOfflineStickerSvg(prompt) {
    const p = (prompt || "cyber sticker").toLowerCase();
    const isCat = p.includes("cat") || p.includes("neko") || p.includes("samurai");
    const isCrown = p.includes("crown") || p.includes("gold") || p.includes("king");
    const isSkate = p.includes("skate") || p.includes("board") || p.includes("flame") || p.includes("fire");
    const isBolt = p.includes("bolt") || p.includes("volt") || p.includes("flash") || p.includes("electric");

    const accent = isCrown ? "#f5b942" : isSkate ? "#ff5a36" : "#14d9b5";
    const accent2 = isCat ? "#ff5a36" : isBolt ? "#f5b942" : "#ff5a36";

    if (isCat) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <path d="M52 108 L44 34 L100 72 L140 72 L196 34 L188 108 C196 156 168 198 120 198 C72 198 44 156 52 108 Z" fill="#14181f" stroke="#ffffff" stroke-width="10" stroke-linejoin="round"/>
        <path d="M62 84 L58 50 L88 74 Z" fill="${accent2}"/>
        <path d="M178 84 L182 50 L152 74 Z" fill="${accent2}"/>
        <rect x="64" y="102" width="112" height="32" rx="10" fill="${accent}"/>
        <rect x="76" y="110" width="32" height="8" rx="4" fill="#0b0d10" opacity="0.65"/>
        <path d="M104 158 Q120 174 136 158" fill="none" stroke="#f3f4f6" stroke-width="6" stroke-linecap="round"/>
        <path d="M36 138 L78 144 M38 156 L78 152 M204 138 L162 144 M202 156 L162 152" stroke="#14d9b5" stroke-width="5" stroke-linecap="round"/>
        <rect x="64" y="54" width="112" height="16" rx="6" fill="${accent2}"/>
      </svg>`;
    }
    if (isCrown) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <path d="M34 176 L26 76 L82 118 L120 48 L158 118 L214 76 L206 176 Z" fill="#f5b942" stroke="#ffffff" stroke-width="10" stroke-linejoin="round"/>
        <rect x="34" y="160" width="172" height="28" rx="8" fill="#d9941e" stroke="#ffffff" stroke-width="6"/>
        <circle cx="80" cy="148" r="10" fill="#ff5a36"/>
        <circle cx="120" cy="142" r="12" fill="#14d9b5"/>
        <circle cx="160" cy="148" r="10" fill="#ff5a36"/>
      </svg>`;
    }
    if (isSkate) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <g transform="rotate(-18 120 120)">
          <path d="M22 100 Q120 34 218 100 L196 122 Q120 74 44 122 Z" fill="#f5b942" opacity="0.88"/>
          <rect x="24" y="102" width="192" height="44" rx="22" fill="#ff5a36" stroke="#ffffff" stroke-width="10"/>
          <circle cx="68" cy="158" r="14" fill="#14d9b5" stroke="#ffffff" stroke-width="5"/>
          <circle cx="172" cy="158" r="14" fill="#14d9b5" stroke="#ffffff" stroke-width="5"/>
          <text x="120" y="131" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="22" fill="#0b0d10">OLLIE</text>
        </g>
      </svg>`;
    }
    if (isBolt) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <polygon points="138,20 48,136 116,136 102,220 192,104 124,104" fill="#14d9b5" stroke="#ffffff" stroke-width="11" stroke-linejoin="round"/>
      </svg>`;
    }
    const label = (prompt || "POP").toUpperCase().replace(/[^A-Z0-9 ]/g, "").slice(0, 8) || "POP";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
      <path d="M120 18 L149 74 L212 80 L166 124 L179 188 L120 156 L61 188 L74 124 L28 80 L91 74 Z" fill="${accent2}" stroke="#ffffff" stroke-width="10" stroke-linejoin="round"/>
      <circle cx="120" cy="116" r="52" fill="#14181f" stroke="${accent}" stroke-width="8"/>
      <text x="120" y="124" text-anchor="middle" font-family="sans-serif" font-weight="900" font-size="21" fill="#f3f4f6">${label}</text>
    </svg>`;
  }

  function svgToCanvas(svgStr, size) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const encoded = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = size || 240;
        c.height = size || 240;
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c);
      };
      img.onerror = () => reject(new Error("SVG render failed"));
      img.src = encoded;
    });
  }

  function speakText(text) {
    const clean = (text || "").trim();
    if (!clean) return;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.speak === "function") {
        window.AndroidBridge.speak(clean);
        S.toast("Speaking via Android TTS...");
        return;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        u.rate = 1.05;
        window.speechSynthesis.speak(u);
        S.toast("Speaking script voiceover...");
        return;
      }
    } catch (e) {}
    S.toast("TTS unavailable on this device");
  }

  async function generateScript() {
    const topic = document.getElementById("aiTopicInput").value.trim() || "cutout remix";
    const out = document.getElementById("aiScriptOutput");
    out.textContent = "Generating 3-scene viral hook...";
    let result = null;
    if (S.geminiApiKey) {
      try {
        const raw = await callGemini(
          `Return ONLY valid JSON {"scenes":[{"start":0,"end":3.3,"text":"..."},{"start":3.3,"end":6.6,"text":"..."},{"start":6.6,"end":10,"text":"..."}],"hashtags":["#..."]}. Short punchy 5-7 word TikTok voiceover/caption lines for: ${topic}`
        );
        const match = raw.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed.scenes) && parsed.scenes.length) {
            result = { source: "Gemini 2.5 Flash", scenes: parsed.scenes.slice(0, 3), hashtags: parsed.hashtags || [] };
          }
        }
      } catch (e) {
        S.toast("Gemini fallback -> Offline Engine (" + e.message + ")");
      }
    }
    if (!result) result = buildOfflineScript(topic);
    S.lastGeneratedScript = result;

    out.textContent = "";
    const meta = document.createElement("div");
    meta.style.color = "#14d9b5";
    meta.style.fontFamily = "var(--font-mono)";
    meta.style.fontSize = "11px";
    meta.style.marginBottom = "4px";
    meta.textContent = "SOURCE: " + result.source;
    out.appendChild(meta);

    result.scenes.forEach((sc, i) => {
      const p = document.createElement("div");
      p.style.marginBottom = "4px";
      p.textContent = `Scene ${i + 1} (${Number(sc.start).toFixed(1)}–${Number(sc.end).toFixed(1)}s): ${sc.text}`;
      out.appendChild(p);
    });
    if (result.hashtags && result.hashtags.length) {
      const h = document.createElement("div");
      h.style.color = "#f5b942";
      h.style.marginTop = "4px";
      h.textContent = result.hashtags.join(" ");
      out.appendChild(h);
    }
    document.getElementById("btnAiApplyCaptions").disabled = false;
  }

  async function generateSticker() {
    const prompt = document.getElementById("aiStickerPrompt").value.trim() || "cyber samurai cat";
    const preview = document.getElementById("aiStickerPreview");
    preview.textContent = "...";
    let svg = null;
    if (S.geminiApiKey) {
      try {
        const raw = await callGemini(
          `Return ONLY a clean minimal flat vector <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">...</svg> with no script tags, transparent background, bold white die-cut stroke around a fun sticker of: ${prompt}`
        );
        const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
        if (match && !/<script|onload|onerror/i.test(match[0])) {
          svg = match[0];
        }
      } catch (e) {
        S.toast("Using offline vector composer");
      }
    }
    if (!svg) svg = buildOfflineStickerSvg(prompt);
    S.lastGeneratedStickerSvg = svg;
    S.lastGeneratedStickerName = prompt.slice(0, 14);

    try {
      const canvas = await svgToCanvas(svg, 220);
      preview.innerHTML = "";
      canvas.style.width = "88px";
      canvas.style.height = "88px";
      preview.appendChild(canvas);
      document.getElementById("btnAiDropSticker").disabled = false;
      S.toast("Generated transparent sticker!");
    } catch (e) {
      preview.textContent = "Error";
    }
  }

  function bindAiEvents() {
    const keyInput = document.getElementById("aiApiKeyInput");
    if (S.geminiApiKey) keyInput.value = S.geminiApiKey;
    updateModeBadge();

    document.getElementById("btnAiSaveKey").addEventListener("click", () => {
      S.geminiApiKey = keyInput.value.trim();
      try { localStorage.setItem("tiktof_gemini_key", S.geminiApiKey); } catch (e) {}
      updateModeBadge();
      S.toast(S.geminiApiKey ? "Gemini 2.5 Flash key saved locally" : "Switched to Offline Creative Engine");
    });

    document.getElementById("btnAiClearKey").addEventListener("click", () => {
      keyInput.value = "";
      S.geminiApiKey = "";
      try { localStorage.removeItem("tiktof_gemini_key"); } catch (e) {}
      updateModeBadge();
      S.toast("Cleared API key — using Offline Engine");
    });

    document.getElementById("btnAiGenScript").addEventListener("click", generateScript);
    document.getElementById("btnAiSpeakScript").addEventListener("click", () => {
      const sc = S.lastGeneratedScript;
      const text = sc ? sc.scenes.map(x => x.text).join(". ") : S.captions.map(x => x.text).join(". ");
      speakText(text);
    });

    document.getElementById("btnAiApplyCaptions").addEventListener("click", () => {
      if (!S.lastGeneratedScript) return;
      S.captions = S.lastGeneratedScript.scenes.map((sc, i) => ({
        start: Number(sc.start) || i * 3.3,
        end: Number(sc.end) || (i + 1) * 3.3,
        text: String(sc.text || "")
      }));
      if (window.TimelineStudio) {
        window.TimelineStudio.renderTracksUI();
        window.TimelineStudio.setActiveTab("captions");
      }
      window.StudioNav.go("timeline");
      S.toast("Applied AI captions to Timeline!");
    });

    document.getElementById("btnAiGenSticker").addEventListener("click", generateSticker);
    document.getElementById("btnAiDropSticker").addEventListener("click", async () => {
      if (!S.lastGeneratedStickerSvg || !window.CutoutStudio) return;
      const canvas = await svgToCanvas(S.lastGeneratedStickerSvg, 220);
      window.CutoutStudio.registerCustomSticker(S.lastGeneratedStickerName, canvas);
      window.CutoutStudio.addLayerFromCanvas(canvas, S.lastGeneratedStickerName, { x: 180, y: 240, scale: 0.78 });
      window.CutoutStudio.setActiveTab("layers");
      window.StudioNav.go("cutout");
      S.haptic(24);
      S.toast("Dropped AI sticker onto CutOut stage!");
    });

    document.getElementById("btnAiSkillsModal").addEventListener("click", () => {
      window.StudioNav.openSkillsSheet();
    });
  }

  bindAiEvents();
  window.AiStudio = {
    generateScript,
    generateSticker,
    speakText,
    updateModeBadge
  };
})();
