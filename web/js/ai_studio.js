(function () {
  "use strict";

  const S = window.StudioState;

  const TEXT_MODELS = [
    { id: "auto", label: "Auto Best (4 Carbon → 3.5 Lite)" },
    { id: "gemini-4-carbon", label: "Gemini 4 Carbon (Flagship)" },
    { id: "gemini-4-neon", label: "Gemini 4 Neon (Fast Frontier)" },
    { id: "gemini-helium", label: "Gemini Helium (High-Speed)" },
    { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash (Balanced)" },
    { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite (Ultra Fast)" }
  ];
  const TEXT_CASCADE = ["gemini-4-carbon", "gemini-4-neon", "gemini-helium", "gemini-3.8-flash", "gemini-3.5-flash-lite"];

  const IMAGE_MODELS = [
    { id: "gemini-nano-banana-3", label: "Nano Banana 3 (Native RGBA Alpha)" },
    { id: "gemini-3-pro-image", label: "Nano Banana Pro (Studio 4K)" },
    { id: "gemini-nano-banana-2.1", label: "Nano Banana 2.1 (Fast Edit)" },
    { id: "gemini-3.1-flash-lite-image", label: "Nano Banana 2 Lite (Ultra Fast)" }
  ];
  const IMAGE_CASCADE = ["gemini-nano-banana-3", "gemini-3-pro-image", "gemini-nano-banana-2.1", "gemini-3.1-flash-lite-image"];

  const TTS_CASCADE = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"];

  let lastGeneratedWavBlob = null;
  let lastGeneratedImageDataUrl = null;
  let lastCriticResult = null;
  let lastActiveModelUsed = "";

  function updateModeBadge(customLabel) {
    const badge = document.getElementById("aiModeBadge");
    if (!badge) return;
    if (customLabel) {
      badge.textContent = customLabel;
      return;
    }
    if (S.geminiApiKey) {
      const count = Array.isArray(S.unlockedModels) ? S.unlockedModels.length : 0;
      badge.textContent = count > 0
        ? `Gemini Ready (${count} models)`
        : "Gemini Multi-Model Ready";
    } else {
      badge.textContent = "Offline Creative Engine";
    }
  }

  function renderUnlockedChips() {
    const box = document.getElementById("aiUnlockedModels");
    if (!box) return;
    box.innerHTML = "";
    const interesting = [
      "gemini-4-carbon", "gemini-4-neon", "gemini-helium",
      "gemini-3.8-flash", "gemini-3.5-flash-lite",
      "gemini-nano-banana-3", "gemini-3-pro-image",
      "gemini-3.8-flash-tts", "gemini-omni-1.2-flash", "lyria-4"
    ];
    if (!S.unlockedModels || !S.unlockedModels.length) {
      box.innerHTML = `<span class="mini-note">Add a Google AI Studio key to auto-detect unlocked Gemini 4, Nano Banana 3, 3.8 TTS &amp; Lyria 4 models — or use the 1-tap subscriber launchers below.</span>`;
      return;
    }
    interesting.forEach((m) => {
      const ok = S.unlockedModels.includes(m);
      const chip = document.createElement("span");
      chip.className = "model-pill" + (ok ? " live" : "");
      chip.textContent = (ok ? "● " : "○ ") + m.replace("gemini-", "");
      box.appendChild(chip);
    });
  }

  async function probeUnlockedModels() {
    if (!S.geminiApiKey) {
      S.unlockedModels = [];
      renderUnlockedChips();
      updateModeBadge();
      return [];
    }
    try {
      const url = "https://generativelanguage.googleapis.com/v1beta/models?key=" + encodeURIComponent(S.geminiApiKey);
      const res = await fetch(url);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const names = (data.models || []).map((m) => String(m.name || "").replace(/^models\//, ""));
      S.unlockedModels = names;
      renderUnlockedChips();
      updateModeBadge(`Gemini Live (${names.length})`);
      S.toast(`Detected ${names.length} unlocked Google models!`);
      return names;
    } catch (e) {
      updateModeBadge("Key Saved (Probe Offline)");
      renderUnlockedChips();
      S.toast("Model probe failed (" + e.message + ") — will still cascade on demand");
      return [];
    }
  }

  function orderCascade(selected, cascade) {
    const out = [];
    if (selected && selected !== "auto") out.push(selected);
    cascade.forEach((m) => { if (!out.includes(m)) out.push(m); });
    if (Array.isArray(S.unlockedModels) && S.unlockedModels.length) {
      const live = out.filter((m) => S.unlockedModels.includes(m));
      const rest = out.filter((m) => !S.unlockedModels.includes(m));
      return live.concat(rest);
    }
    return out;
  }

  async function callGenerateContentCascade(parts, preferredModel) {
    if (!S.geminiApiKey) throw new Error("NO_KEY");
    const candidates = orderCascade(preferredModel || S.geminiTextModel, TEXT_CASCADE);
    let lastErr = new Error("No models available");
    for (const model of candidates) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(S.geminiApiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts }] })
        });
        if (!res.ok) {
          lastErr = new Error(`${model} HTTP ${res.status}`);
          continue;
        }
        const data = await res.json();
        const txt = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
        if (!txt) {
          lastErr = new Error(`${model} empty`);
          continue;
        }
        lastActiveModelUsed = model;
        updateModeBadge(`Live: ${model}`);
        return { text: txt, model };
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  }

  function extractInteractionBlock(data, type) {
    // Support both SDK-style convenience properties and raw REST steps[]
    if (type === "audio" && data?.output_audio?.data) return data.output_audio.data;
    if (type === "image" && data?.output_image?.data) return data.output_image.data;
    const steps = Array.isArray(data?.steps) ? data.steps : [];
    for (let i = steps.length - 1; i >= 0; i--) {
      const st = steps[i];
      const content = Array.isArray(st?.content) ? st.content : [];
      for (let j = content.length - 1; j >= 0; j--) {
        if (content[j]?.type === type && content[j]?.data) return content[j].data;
      }
    }
    return null;
  }

  function base64ToArrayBuffer(b64) {
    const clean = String(b64).replace(/^data:[^;]+;base64,/, "");
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  // ============ Google Subscription 1-Tap Launchers (Zero API Key) ============
  function buildSubscriberPrompt(kind) {
    const topic = (document.getElementById("aiTopicInput")?.value || "viral cutout edit").trim();
    const sticker = (document.getElementById("aiStickerPrompt")?.value || "cyber samurai cat").trim();
    if (kind === "flow") {
      return `Create a 9:16 vertical TikTok video (10s, 3 scenes) using Google Flow / Gemini Omni Flash for: "${topic}". Scene 1 (0-3s): pattern-interrupt zoom reveal. Scene 2 (3-7s): crisp alpha-cutout subject popping on beat (${S.beatPreset.toUpperCase()}). Scene 3 (7-10s): looping CTA transition. Suggest matching Lyria 4 instrumental prompt.`;
    }
    if (kind === "gemini_app") {
      return `You are a viral TikTok creative director. Write 3 punchy 5-word karaoke caption lines (0-3.3s, 3.3-6.6s, 6.6-10s), a bold post caption, and 5 hashtags for: "${topic}". Include a prompt idea for a transparent die-cut sticker: "${sticker}".`;
    }
    return `Act as TikTof × CutOut AI Studio director. Return JSON {"hookScore":92,"scenes":[{"start":0,"end":3.3,"text":"..."},{"start":3.3,"end":6.6,"text":"..."},{"start":6.6,"end":10,"text":"..."}],"postCaption":"...","hashtags":["#..."]} for: "${topic}".`;
  }

  function launchSubscriberTool(kind) {
    const prompt = buildSubscriberPrompt(kind);
    if (window.TikTokGrowth) window.TikTokGrowth.copyCaptionAndHashtags(prompt);
    const model = S.geminiTextModel === "auto" ? "gemini-4-carbon" : S.geminiTextModel;
    const urlMap = {
      aistudio: `https://aistudio.google.com/prompts/new_chat?model=${encodeURIComponent(model)}`,
      gemini_app: "https://gemini.google.com/app",
      flow: "https://labs.google/fx/tools/flow"
    };
    const target = urlMap[kind] || urlMap.aistudio;
    S.toast(`Prompt copied! Paste into ${kind === "flow" ? "Google Flow" : kind === "gemini_app" ? "Gemini App" : "AI Studio"}`);
    if (window.TikTokGrowth) window.TikTokGrowth.openExternal(target);
  }

  // ============ Skill A: Viral Hook, 3-Scene Script & Hashtag Architect ============
  function buildOfflineScript(topic) {
    const clean = (topic || "cutout remix").trim();
    const upper = clean.split(/\s+/).slice(0, 3).join(" ").toUpperCase();
    const tag1 = "#" + (clean.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 14) || "tiktof");
    return {
      source: "Offline Engine",
      hookScore: 84,
      scenes: [
        { start: 0.0, end: 3.2, text: `WAIT watch this ${upper} cutout` },
        { start: 3.2, end: 6.5, text: `ONE tap slices clean alpha edges` },
        { start: 6.5, end: 10.0, text: `SYNC the beat and drop it live` }
      ],
      postCaption: `One-tap alpha cutout + ${S.beatPreset.toUpperCase()} drop for ${clean}`,
      hashtags: [tag1, "#tiktof", "#cutoutstudio", "#fyp", "#aistudio"]
    };
  }

  async function generateScript() {
    const topic = document.getElementById("aiTopicInput").value.trim() || "cutout remix";
    const out = document.getElementById("aiScriptOutput");
    out.textContent = "Generating 3-scene viral hook...";
    let result = null;

    if (S.geminiApiKey) {
      try {
        const prompt = `Return ONLY valid JSON {"hookScore":90,"scenes":[{"start":0,"end":3.2,"text":"..."},{"start":3.2,"end":6.5,"text":"..."},{"start":6.5,"end":10,"text":"..."}],"postCaption":"...","hashtags":["#..."]}. Short punchy 5-7 word TikTok voiceover/caption lines optimized for retention on: ${topic}`;
        const res = await callGenerateContentCascade([{ text: prompt }], S.geminiTextModel);
        const match = res.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed.scenes) && parsed.scenes.length) {
            result = {
              source: res.model,
              hookScore: Number(parsed.hookScore) || 88,
              scenes: parsed.scenes.slice(0, 3),
              postCaption: String(parsed.postCaption || topic),
              hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags : ["#tiktof", "#cutout"]
            };
          }
        }
      } catch (e) {
        S.toast("Gemini fallback → Offline Engine (" + e.message + ")");
      }
    }
    if (!result) result = buildOfflineScript(topic);
    S.lastGeneratedScript = result;
    S.viralPostCaption = `${result.postCaption || ""} ${(result.hashtags || []).join(" ")}`.trim();

    out.textContent = "";
    const meta = document.createElement("div");
    meta.style.color = "#14d9b5";
    meta.style.fontFamily = "var(--font-mono)";
    meta.style.fontSize = "11px";
    meta.style.marginBottom = "4px";
    meta.textContent = `SOURCE: ${result.source} · HOOK SCORE: ${result.hookScore || 85}/100`;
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
    const copyBtn = document.getElementById("btnAiCopyCaption");
    if (copyBtn) copyBtn.disabled = false;
    if (window.Psychology) window.Psychology.reward("fx", 16, "AI Script");
  }

  // ============ Skill B: Gemini 3.8 Flash TTS Studio Voiceover ============
  function speakFallback(text) {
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
        u.rate = 1.06;
        window.speechSynthesis.speak(u);
        S.toast("Speaking script voiceover...");
        return;
      }
    } catch (e) {}
    S.toast("TTS unavailable on this device");
  }

  async function generateStudioVoiceover() {
    const mode = S.geminiTtsMode || "duo";
    const sc = S.lastGeneratedScript;
    const lines = sc && Array.isArray(sc.scenes) && sc.scenes.length
      ? sc.scenes.map((x) => String(x.text || "")).filter(Boolean)
      : S.captions.map((x) => String(x.text || "")).filter(Boolean);
    const fullText = lines.join(". ");
    const status = document.getElementById("aiTtsStatus");
    if (status) status.textContent = "Synthesizing voiceover...";

    if (!S.geminiApiKey) {
      if (status) status.textContent = "Offline fallback → device TTS (add key for Gemini 3.8 Flash TTS .WAV)";
      speakFallback(fullText);
      return;
    }

    const candidates = orderCascade(S.geminiTtsModel, TTS_CASCADE);
    let lastErr = null;
    for (const model of candidates) {
      try {
        const content = mode === "duo" && lines.length >= 2
          ? lines.map((line, i) => ({
              type: "text",
              text: line,
              annotations: [{
                type: "speech_metadata",
                speaker: i % 2 === 0 ? "Host" : "Hype",
                style: i % 2 === 0 ? "energetic TikTok hook narrator, crisp pacing" : "excited reaction co-host, punchy"
              }]
            }))
          : [{
              type: "text",
              text: fullText,
              annotations: [{ type: "speech_metadata", style: "energetic viral TikTok creator, crisp and confident" }]
            }];

        const speechConfig = mode === "duo" && lines.length >= 2
          ? { speakers: [{ speaker: "Host", voice: "Kore" }, { speaker: "Hype", voice: "Puck" }] }
          : [{ voice: "Kore" }];

        const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": S.geminiApiKey
          },
          body: JSON.stringify({
            model,
            input: [{ type: "user_input", content }],
            response_format: { type: "audio" },
            generation_config: { speech_config: speechConfig }
          })
        });
        if (!res.ok) {
          lastErr = new Error(`${model} HTTP ${res.status}`);
          continue;
        }
        const data = await res.json();
        const b64 = extractInteractionBlock(data, "audio");
        if (!b64) {
          lastErr = new Error(`${model} missing audio`);
          continue;
        }
        const buf = base64ToArrayBuffer(b64);
        lastGeneratedWavBlob = new Blob([buf], { type: "audio/wav" });
        if (window.BeatAudio && window.BeatAudio.loadAndPlayVoiceoverWav) {
          await window.BeatAudio.loadAndPlayVoiceoverWav(buf.slice(0), true);
        }
        const dlBtn = document.getElementById("btnAiDownloadWav");
        if (dlBtn) dlBtn.disabled = false;
        if (status) status.textContent = `Ready · ${model} (${Math.round(lastGeneratedWavBlob.size / 1024)} KB WAV) · Auto-mixed into Timeline export!`;
        updateModeBadge(`TTS: ${model}`);
        S.toast("Studio WAV loaded & playing! Mixed into Timeline export");
        if (window.Psychology) window.Psychology.reward("beat", 24, "3.8 TTS");
        return;
      } catch (e) {
        lastErr = e;
      }
    }
    if (status) status.textContent = `API fallback (${lastErr ? lastErr.message : "offline"}) → device TTS`;
    speakFallback(fullText);
  }

  // ============ Skill C: Nano Banana 3 Native RGBA Sticker / CutOut ============
  function buildOfflineStickerSvg(prompt) {
    const p = (prompt || "cyber sticker").toLowerCase();
    const isCat = p.includes("cat") || p.includes("neko") || p.includes("samurai");
    const isCrown = p.includes("crown") || p.includes("gold") || p.includes("king");
    const isSkate = p.includes("skate") || p.includes("board") || p.includes("flame") || p.includes("fire");
    const isBolt = p.includes("bolt") || p.includes("volt") || p.includes("flash") || p.includes("electric");
    const isHeart = p.includes("heart") || p.includes("love") || p.includes("pink");
    const isMic = p.includes("mic") || p.includes("music") || p.includes("beat") || p.includes("dj");
    const isGhost = p.includes("ghost") || p.includes("skull") || p.includes("spook");
    const isRocket = p.includes("rocket") || p.includes("space") || p.includes("moon");

    const accent = isCrown ? "#f5b942" : isSkate || isHeart ? "#ff5a36" : "#14d9b5";
    const accent2 = isCat || isRocket ? "#ff5a36" : isBolt ? "#f5b942" : "#ff5a36";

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
        <circle cx="80" cy="148" r="10" fill="#ff5a36"/><circle cx="120" cy="142" r="12" fill="#14d9b5"/><circle cx="160" cy="148" r="10" fill="#ff5a36"/>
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
    if (isHeart) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <path d="M120 206 C42 152 24 108 32 72 C40 40 78 28 104 54 L120 72 L136 54 C162 28 200 40 208 72 C216 108 198 152 120 206 Z" fill="#ff5a36" stroke="#ffffff" stroke-width="11" stroke-linejoin="round"/>
        <path d="M68 82 C68 68 80 58 92 62" fill="none" stroke="#f5b942" stroke-width="8" stroke-linecap="round"/>
      </svg>`;
    }
    if (isMic) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <rect x="82" y="34" width="76" height="114" rx="38" fill="#14d9b5" stroke="#ffffff" stroke-width="10"/>
        <path d="M58 118 C58 162 84 186 120 186 C156 186 182 162 182 118" fill="none" stroke="#f5b942" stroke-width="12" stroke-linecap="round"/>
        <line x1="120" y1="186" x2="120" y2="214" stroke="#ffffff" stroke-width="12" stroke-linecap="round"/>
        <line x1="88" y1="214" x2="152" y2="214" stroke="#ff5a36" stroke-width="12" stroke-linecap="round"/>
      </svg>`;
    }
    if (isGhost) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <path d="M58 198 L58 106 C58 58 86 30 120 30 C154 30 182 58 182 106 L182 198 L158 178 L138 198 L120 178 L102 198 L82 178 Z" fill="#f3f4f6" stroke="#14d9b5" stroke-width="9" stroke-linejoin="round"/>
        <circle cx="96" cy="108" r="13" fill="#0b0d10"/><circle cx="144" cy="108" r="13" fill="#0b0d10"/>
        <ellipse cx="120" cy="142" rx="14" ry="10" fill="#ff5a36"/>
      </svg>`;
    }
    if (isRocket) {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">
        <g transform="rotate(32 120 120)">
          <path d="M120 22 C156 62 162 122 152 168 L88 168 C78 122 84 62 120 22 Z" fill="#f3f4f6" stroke="#0b0d10" stroke-width="8"/>
          <path d="M88 136 L58 178 L92 168 Z M152 136 L182 178 L148 168 Z" fill="#ff5a36" stroke="#ffffff" stroke-width="6"/>
          <circle cx="120" cy="96" r="20" fill="#14d9b5" stroke="#0b0d10" stroke-width="6"/>
          <path d="M98 168 L120 218 L142 168 Z" fill="#f5b942"/>
        </g>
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
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = size || 240;
        c.height = size || 240;
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c);
      };
      img.onerror = () => reject(new Error("SVG render failed"));
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgStr);
    });
  }

  function dataUrlToCanvas(dataUrl, maxSize) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const side = maxSize || 380;
        const r = Math.min(side / img.width, side / img.height, 1);
        const c = document.createElement("canvas");
        c.width = Math.max(16, Math.round(img.width * r));
        c.height = Math.max(16, Math.round(img.height * r));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        resolve(c);
      };
      img.onerror = () => reject(new Error("PNG decode failed"));
      img.src = dataUrl;
    });
  }

  async function generateSticker() {
    const prompt = document.getElementById("aiStickerPrompt").value.trim() || "cyber samurai cat";
    const useRef = Boolean(document.getElementById("aiStickerUseLayer")?.checked);
    const preview = document.getElementById("aiStickerPreview");
    const status = document.getElementById("aiStickerStatus");
    preview.textContent = "...";
    if (status) status.textContent = "Generating transparent asset...";
    lastGeneratedImageDataUrl = null;
    S.lastGeneratedStickerSvg = null;
    S.lastGeneratedStickerName = prompt.slice(0, 14);

    if (S.geminiApiKey) {
      // 1. Try Nano Banana 3 Native Alpha RGBA Generation / Layer Restyle
      const candidates = orderCascade(S.geminiImageModel, IMAGE_CASCADE);
      const inputParts = [{
        type: "text",
        text: useRef
          ? `Restyle this cutout subject into a crisp die-cut TikTok sticker: ${prompt}. Clean silhouette edges, transparent background.`
          : `Clean die-cut vinyl sticker asset of ${prompt}, crisp silhouette edges, vibrant flat colors, transparent background.`
      }];
      if (useRef && window.CutoutStudio) {
        const layer = window.CutoutStudio.getSelectedLayer();
        if (layer && layer.workCanvas) {
          const b64 = layer.workCanvas.toDataURL("image/png").split(",")[1];
          inputParts.push({ type: "image", mime_type: "image/png", data: b64 });
        }
      }

      for (const model of candidates) {
        try {
          const body = {
            model,
            input: inputParts,
            response_format: model === "gemini-nano-banana-3"
              ? { type: "image", mime_type: "image/png", background: "transparent" }
              : { type: "image", mime_type: "image/png" }
          };
          const res = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": S.geminiApiKey,
              "Api-Revision": "2026-05-20"
            },
            body: JSON.stringify(body)
          });
          if (!res.ok) continue;
          const data = await res.json();
          const b64 = extractInteractionBlock(data, "image");
          if (b64) {
            lastGeneratedImageDataUrl = "data:image/png;base64," + b64;
            const canvas = await dataUrlToCanvas(lastGeneratedImageDataUrl, 220);
            preview.innerHTML = "";
            canvas.style.width = "88px";
            canvas.style.height = "88px";
            preview.appendChild(canvas);
            document.getElementById("btnAiDropSticker").disabled = false;
            if (status) status.textContent = `Live: ${model} (Native RGBA PNG)`;
            updateModeBadge(`IMG: ${model}`);
            S.toast(`Generated sticker with ${model}!`);
            if (window.Psychology) window.Psychology.reward("cutout", 24, "Nano Banana");
            return;
          }
        } catch (e) {}
      }

      // 2. Fallback to text Gemini SVG
      try {
        const raw = await callGenerateContentCascade([{
          text: `Return ONLY a clean minimal flat vector <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">...</svg> with no script tags, transparent background, bold white die-cut stroke around a fun sticker of: ${prompt}`
        }], S.geminiTextModel);
        const match = raw.text.match(/<svg[\s\S]*?<\/svg>/i);
        if (match && !/<script|onload|onerror/i.test(match[0])) {
          S.lastGeneratedStickerSvg = match[0];
          if (status) status.textContent = `Fallback SVG via ${raw.model}`;
        }
      } catch (e) {}
    }

    // 3. Offline Vector Composer (8+ archetypes)
    if (!S.lastGeneratedStickerSvg) {
      S.lastGeneratedStickerSvg = buildOfflineStickerSvg(prompt);
      if (status) status.textContent = "Offline Vector Composer (transparent SVG)";
    }
    try {
      const canvas = await svgToCanvas(S.lastGeneratedStickerSvg, 220);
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

  // ============ Skill D: Multimodal Vision Frame Critic & Omni/Lyria Storyboarder ============
  function computeOfflineVisionScore(canvas) {
    const w = 90, h = 160;
    const tmp = document.createElement("canvas");
    tmp.width = w; tmp.height = h;
    const g = tmp.getContext("2d");
    g.drawImage(canvas, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;

    let lumSum = 0, lumSq = 0, satSum = 0, centerEnergy = 0, rightRailBusy = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = d[i] / 255, gr = d[i + 1] / 255, b = d[i + 2] / 255;
        const lum = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
        lumSum += lum;
        lumSq += lum * lum;
        const mx = Math.max(r, gr, b), mn = Math.min(r, gr, b);
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        satSum += sat;
        if (x > w * 0.2 && x < w * 0.8 && y > h * 0.18 && y < h * 0.72) centerEnergy += sat + Math.abs(lum - 0.5);
        if (x > w * 0.78 && y > h * 0.35 && y < h * 0.88) rightRailBusy += sat;
      }
    }
    const n = w * h;
    const mean = lumSum / n;
    const contrast = Math.sqrt(Math.max(0, lumSq / n - mean * mean));
    const vibrancy = satSum / n;
    const centerNorm = centerEnergy / (n * 0.32);
    const railNorm = rightRailBusy / (n * 0.11);

    const score = Math.round(Math.max(48, Math.min(98, 52 + contrast * 78 + vibrancy * 36 + centerNorm * 14 - Math.max(0, railNorm - 0.55) * 18)));
    const safeVerdict = railNorm > 0.62 ? "Right icon rail is busy — shift cutout left 6%" : "Safe-Zone clean — subject avoids TikTok UI icons";
    const topic = (document.getElementById("aiTopicInput")?.value || "cutout reveal").trim();
    return {
      source: "Local Pixel Audit",
      score,
      contrastPct: Math.round(contrast * 100),
      vibrancyPct: Math.round(vibrancy * 100),
      safeVerdict,
      hookFix: score < 76
        ? "Boost rim contrast with white die-cut stroke + Hormozi caption style for higher 0.8s stop-rate."
        : "Strong scroll-stop contrast! Add a 130 BPM beat zoom pop on Frame 1.",
      omniPrompt: `Gemini Omni 1.2 Flash (10s 9:16): Seamless kinetic whip-pan reveal of ${topic}, crisp studio rim light, bold foreground cutout separating from neon parallax background.`,
      lyriaPrompt: `Lyria 4 (48kHz stereo, 12s loop): Punchy ${S.beatPreset} groove at ${window.BeatAudio ? window.BeatAudio.getBpm() : 130} BPM, crisp cowbell transient on beat 1, tight sub bass.`
    };
  }

  async function runVisionCritic() {
    const out = document.getElementById("aiCriticOutput");
    if (!out) return;
    out.textContent = "Analyzing live frame pixels & safe-zones...";

    const canvas = (S.activeView === "cutout" ? document.getElementById("cutoutCanvas") : document.getElementById("timelineCanvas"))
      || document.getElementById("timelineCanvas") || document.getElementById("cutoutCanvas");
    if (!canvas) {
      out.textContent = "No canvas ready.";
      return;
    }

    const offline = computeOfflineVisionScore(canvas);
    let finalRes = offline;

    if (S.geminiApiKey) {
      try {
        const b64 = canvas.toDataURL("image/png").split(",")[1];
        const prompt = `Analyze this 9:16 TikTok frame. Return ONLY JSON {"score":88,"safeVerdict":"...","hookFix":"...","omniPrompt":"...","lyriaPrompt":"..."} focusing on scroll-stop contrast, right-rail UI safe zones, a Gemini Omni 1.2 Flash 10s video prompt, and a Lyria 4 music prompt.`;
        const res = await callGenerateContentCascade([
          { text: prompt },
          { inline_data: { mime_type: "image/png", data: b64 } }
        ], S.geminiTextModel);
        const match = res.text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          finalRes = Object.assign({}, offline, parsed, { source: res.model });
        }
      } catch (e) {
        S.toast("Vision API fallback → Local Pixel Audit");
      }
    }

    lastCriticResult = finalRes;
    out.textContent = "";
    const head = document.createElement("div");
    head.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-family:var(--font-mono);font-size:11px;";
    head.innerHTML = `<span style="color:#14d9b5;">${finalRes.source}</span><strong style="color:${finalRes.score >= 78 ? "#14d9b5" : "#f5b942"};font-size:13px;">SCORE ${finalRes.score}/100</strong>`;
    out.appendChild(head);

    [
      `Safe-Zone: ${finalRes.safeVerdict}`,
      `Fix: ${finalRes.hookFix}`,
      `Omni 1.2: ${finalRes.omniPrompt}`,
      `Lyria 4: ${finalRes.lyriaPrompt}`
    ].forEach((line) => {
      const div = document.createElement("div");
      div.style.cssText = "font-size:11px;margin-bottom:4px;line-height:1.38;";
      div.textContent = line;
      out.appendChild(div);
    });

    const copyBtn = document.getElementById("btnAiCopyStoryboard");
    if (copyBtn) copyBtn.disabled = false;
    if (window.Psychology) window.Psychology.reward("fx", 18, `Score ${finalRes.score}`);
  }

  function bindAiEvents() {
    const keyInput = document.getElementById("aiApiKeyInput");
    if (S.geminiApiKey && keyInput) keyInput.value = S.geminiApiKey;

    const textSel = document.getElementById("aiTextModelSelect");
    if (textSel) {
      textSel.innerHTML = TEXT_MODELS.map((m) => `<option value="${m.id}" ${S.geminiTextModel === m.id ? "selected" : ""}>${m.label}</option>`).join("");
      textSel.addEventListener("change", () => { S.geminiTextModel = textSel.value; });
    }
    const imgSel = document.getElementById("aiImageModelSelect");
    if (imgSel) {
      imgSel.innerHTML = IMAGE_MODELS.map((m) => `<option value="${m.id}" ${S.geminiImageModel === m.id ? "selected" : ""}>${m.label}</option>`).join("");
      imgSel.addEventListener("change", () => { S.geminiImageModel = imgSel.value; });
    }
    const ttsModeSel = document.getElementById("aiTtsModeSelect");
    if (ttsModeSel) {
      ttsModeSel.value = S.geminiTtsMode || "duo";
      ttsModeSel.addEventListener("change", () => { S.geminiTtsMode = ttsModeSel.value; });
    }

    updateModeBadge();
    renderUnlockedChips();

    document.getElementById("btnAiSaveKey").addEventListener("click", () => {
      S.geminiApiKey = keyInput.value.trim();
      try { localStorage.setItem("tiktof_gemini_key", S.geminiApiKey); } catch (e) {}
      if (S.geminiApiKey) probeUnlockedModels();
      else { S.unlockedModels = []; renderUnlockedChips(); updateModeBadge(); S.toast("Switched to Offline Creative Engine"); }
    });

    const probeBtn = document.getElementById("btnAiProbeModels");
    if (probeBtn) probeBtn.addEventListener("click", probeUnlockedModels);

    document.getElementById("btnAiClearKey").addEventListener("click", () => {
      keyInput.value = "";
      S.geminiApiKey = "";
      S.unlockedModels = [];
      try { localStorage.removeItem("tiktof_gemini_key"); } catch (e) {}
      renderUnlockedChips();
      updateModeBadge();
      S.toast("Cleared API key — using Offline Engine");
    });

    document.querySelectorAll("[data-sub-launch]").forEach((btn) => {
      btn.addEventListener("click", () => launchSubscriberTool(btn.dataset.subLaunch));
    });

    document.getElementById("btnAiGenScript").addEventListener("click", generateScript);
    document.getElementById("btnAiSpeakScript").addEventListener("click", generateStudioVoiceover);

    const dlWav = document.getElementById("btnAiDownloadWav");
    if (dlWav) {
      dlWav.addEventListener("click", () => {
        if (lastGeneratedWavBlob && window.StudioIO) {
          window.StudioIO.downloadBlob(lastGeneratedWavBlob, "tiktof-voiceover-" + Date.now() + ".wav", "audio/wav");
          S.toast("Saved Gemini 3.8 Flash TTS WAV!");
        }
      });
    }

    const copyCap = document.getElementById("btnAiCopyCaption");
    if (copyCap) {
      copyCap.addEventListener("click", () => {
        if (window.TikTokGrowth) window.TikTokGrowth.copyCaptionAndHashtags(S.viralPostCaption);
      });
    }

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
      if (!window.CutoutStudio) return;
      let canvas = null;
      if (lastGeneratedImageDataUrl) {
        canvas = await dataUrlToCanvas(lastGeneratedImageDataUrl, 340);
      } else if (S.lastGeneratedStickerSvg) {
        canvas = await svgToCanvas(S.lastGeneratedStickerSvg, 260);
      }
      if (!canvas) return;
      window.CutoutStudio.registerCustomSticker(S.lastGeneratedStickerName, canvas);
      window.CutoutStudio.addLayerFromCanvas(canvas, S.lastGeneratedStickerName, { x: 180, y: 240, scale: 0.78 });
      window.CutoutStudio.setActiveTab("layers");
      window.StudioNav.go("cutout");
      S.haptic(24);
      S.toast("Dropped AI sticker onto CutOut stage!");
    });

    const criticBtn = document.getElementById("btnAiRunCritic");
    if (criticBtn) criticBtn.addEventListener("click", runVisionCritic);
    const copySb = document.getElementById("btnAiCopyStoryboard");
    if (copySb) {
      copySb.addEventListener("click", () => {
        if (lastCriticResult && window.TikTokGrowth) {
          window.TikTokGrowth.copyCaptionAndHashtags(`${lastCriticResult.omniPrompt}\n\n${lastCriticResult.lyriaPrompt}`);
        }
      });
    }

    document.getElementById("btnAiSkillsModal").addEventListener("click", () => {
      window.StudioNav.openSkillsSheet();
    });
  }

  bindAiEvents();
  window.AiStudio = {
    generateScript,
    generateSticker,
    generateStudioVoiceover,
    runVisionCritic,
    probeUnlockedModels,
    speakText: speakFallback,
    updateModeBadge
  };
})();
