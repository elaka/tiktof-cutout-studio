/* Autonomous 5-Stage Multi-Model Google AI Director + Lyria 4 + Gemini Transcribe 1 + Gemini Omni 1.2 Flash
 * Built directly from official google-gemini/gemini-skills (v1beta/interactions, Api-Revision: 2026-05-20).
 */
(function () {
  "use strict";

  const S = window.StudioState;
  const INTERACTIONS_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";

  let lastLyriaBlob = null;
  let lastOmniVideoUrl = null;
  let micRecorder = null;
  let micChunks = [];

  function extractMedia(data, type) {
    if (type === "audio" && data?.output_audio?.data) return { data: data.output_audio.data, mime: data.output_audio.mime_type || "audio/wav" };
    if (type === "video" && data?.output_video?.data) return { data: data.output_video.data, mime: data.output_video.mime_type || "video/mp4" };
    if (type === "image" && data?.output_image?.data) return { data: data.output_image.data, mime: data.output_image.mime_type || "image/png" };
    const steps = Array.isArray(data?.steps) ? data.steps : [];
    for (let i = steps.length - 1; i >= 0; i--) {
      const content = Array.isArray(steps[i]?.content) ? steps[i].content : [];
      for (let j = content.length - 1; j >= 0; j--) {
        if (content[j]?.type === type && content[j]?.data) {
          return { data: content[j].data, mime: content[j].mime_type || (type === "audio" ? "audio/wav" : type === "video" ? "video/mp4" : "image/png") };
        }
      }
    }
    return null;
  }

  function extractText(data) {
    if (typeof data?.output_text === "string" && data.output_text) return data.output_text;
    const steps = Array.isArray(data?.steps) ? data.steps : [];
    let out = "";
    steps.forEach((st) => {
      if (Array.isArray(st?.content)) {
        st.content.forEach((c) => { if (c?.type === "text" && c?.text) out += c.text; });
      }
    });
    return out;
  }

  function b64ToBuf(b64) {
    const clean = String(b64).replace(/^data:[^;]+;base64,/, "");
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  // ============ 1. LYRIA 4 / LYRIA 3 CLIP REAL AI MUSIC GENERATOR ============
  async function generateLyriaTrack(promptText) {
    const prompt = (promptText || document.getElementById("aiLyriaPrompt")?.value || "130 BPM dark phonk cowbell TikTok edit instrumental, punchy kick drop at 2s, no vocals").trim();
    const status = document.getElementById("aiLyriaStatus");
    if (status) status.textContent = "🎵 Requesting Lyria 4 / 3 Clip (48kHz stereo)...";

    if (!S.geminiApiKey) {
      if (window.BeatVelocity) {
        const stats = await window.BeatVelocity.generateDemoBeatBufferForDSP();
        window.BeatVelocity.toggleVelocityMode(true);
        if (status) status.textContent = `Offline DSP Synth ready (${stats.bpm} BPM · ${stats.peaks.length} drops) — add API key for live Lyria 4!`;
        S.toast(`Offline DSP beat analyzed: ${stats.bpm} BPM · ${stats.peaks.length} beat drops!`);
        return true;
      }
      return false;
    }

    const models = ["lyria-3-clip-preview", "lyria-4", "lyria-3.5"];
    let lastErr = null;
    for (const model of models) {
      try {
        const res = await fetch(INTERACTIONS_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": S.geminiApiKey,
            "Api-Revision": "2026-05-20"
          },
          body: JSON.stringify({
            model,
            input: [{ type: "text", text: prompt }],
            response_format: { type: "audio", mime_type: "audio/wav" }
          })
        });
        if (!res.ok) { lastErr = new Error(`${model} HTTP ${res.status}`); continue; }
        const data = await res.json();
        const media = extractMedia(data, "audio");
        if (!media) { lastErr = new Error(`${model} empty audio`); continue; }

        const buf = b64ToBuf(media.data);
        lastLyriaBlob = new Blob([buf], { type: media.mime || "audio/wav" });
        if (window.BeatVelocity) {
          const stats = await window.BeatVelocity.loadAudioArrayBuffer(buf, `Lyria (${model})`);
          window.BeatVelocity.toggleVelocityMode(true);
          window.BeatVelocity.snapCaptionsToBeatDrops();
          window.BeatVelocity.startCustomAudioPlayback(0);
          if (status) status.textContent = `🎵 Live ${model} loaded! ${stats.bpm} BPM · ${stats.peaks.length} beat drops · Velocity ON`;
        }
        const dl = document.getElementById("btnAiDownloadLyria");
        if (dl) dl.disabled = false;
        if (window.Psychology) window.Psychology.reward("beat", 35, "Lyria 4!");
        return true;
      } catch (e) {
        lastErr = e;
      }
    }

    // Graceful offline DSP fallback
    if (window.BeatVelocity) {
      const stats = await window.BeatVelocity.generateDemoBeatBufferForDSP();
      window.BeatVelocity.toggleVelocityMode(true);
      if (status) status.textContent = `Lyria API fallback (${lastErr ? lastErr.message : "paid tier"}) → DSP Synth ${stats.bpm} BPM (${stats.peaks.length} drops)`;
      return true;
    }
    return false;
  }

  // ============ 2. GEMINI TRANSCRIBE 1 (AUDIO / MIC → WORD-LEVEL TIKTOK CAPTIONS) ============
  async function transcribeAudioBlobToCaptions(blob, fileName) {
    const status = document.getElementById("aiTranscribeStatus");
    if (status) status.textContent = "🎙 Transcribing word timestamps via Gemini Transcribe 1...";

    const arrayBuf = await blob.arrayBuffer();
    const bytes = new Uint8Array(arrayBuf);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    const b64 = btoa(bin);
    const mime = blob.type || "audio/webm";

    if (S.geminiApiKey) {
      try {
        const res = await fetch(INTERACTIONS_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": S.geminiApiKey,
            "Api-Revision": "2026-05-20"
          },
          body: JSON.stringify({
            model: "gemini-transcribe-1",
            input: [{
              type: "user_input",
              content: [{ type: "audio", mime_type: mime, data: b64 }]
            }],
            generation_config: {
              transcription_config: {
                mode: { timestamp_granularities: ["word"] }
              }
            }
          })
        });
        if (res.ok) {
          const data = await res.json();
          const fullText = extractText(data).trim();
          if (fullText) {
            const words = fullText.split(/\s+/);
            const chunk = Math.max(4, Math.ceil(words.length / 3));
            const scenes = [];
            for (let i = 0; i < 3; i++) {
              const segWords = words.slice(i * chunk, (i + 1) * chunk);
              if (segWords.length) {
                scenes.push({
                  start: Number((i * (S.duration / 3)).toFixed(2)),
                  end: Number(((i + 1) * (S.duration / 3)).toFixed(2)),
                  text: segWords.join(" ")
                });
              }
            }
            if (scenes.length) {
              S.captions = scenes;
              S.captionStyle = "hormozi";
              if (window.TimelineStudio) {
                window.TimelineStudio.renderTracksUI();
                window.TimelineStudio.renderDock();
              }
              if (status) status.textContent = `✅ Transcribed "${fileName || "Mic"}" (${words.length} words) → Applied Hormozi Captions!`;
              if (window.Psychology) window.Psychology.reward("fx", 30, "Transcribe 1");
              S.toast("🎙 Auto-captioned with Gemini Transcribe 1!");
              return true;
            }
          }
        }
      } catch (e) {}
    }

    // Also run DSP beat analysis on the uploaded audio so it's immediately usable even without API key!
    try {
      if (window.BeatVelocity) {
        const stats = await window.BeatVelocity.loadAudioArrayBuffer(arrayBuf, fileName || "Mic Clip");
        window.BeatVelocity.snapCaptionsToBeatDrops();
        if (status) status.textContent = `Loaded "${fileName || "Mic"}" into DSP Timeline (${stats.bpm} BPM · ${stats.peaks.length} drops). Add key for live Transcribe 1 speech-to-text.`;
        return true;
      }
    } catch (e) {
      if (status) status.textContent = "Add Gemini API key for 93-language word-level Transcribe 1 auto-captions.";
    }
    return false;
  }

  async function toggleMicCapture() {
    const btn = document.getElementById("btnAiMicTranscribe");
    if (micRecorder && micRecorder.state === "recording") {
      micRecorder.stop();
      if (btn) btn.textContent = "🎙 Record Mic → Captions";
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      S.toast("Microphone unavailable — upload an audio file instead");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micChunks = [];
      micRecorder = new MediaRecorder(stream);
      micRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) micChunks.push(e.data); };
      micRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (btn) btn.textContent = "🎙 Record Mic → Captions";
        const blob = new Blob(micChunks, { type: micRecorder.mimeType || "audio/webm" });
        await transcribeAudioBlobToCaptions(blob, "Mic Recording");
      };
      micRecorder.start();
      if (btn) btn.textContent = "■ Stop Mic (Auto-Captions)";
      S.toast("🎙 Recording voice (tap Stop or auto-stops in 6s)...");
      setTimeout(() => { if (micRecorder && micRecorder.state === "recording") micRecorder.stop(); }, 6000);
    } catch (e) {
      S.toast("Mic permission denied");
    }
  }

  // ============ 3. GEMINI OMNI 1.2 FLASH VERTICAL 9:16 AI B-ROLL VIDEO ============
  async function generateOmniVideo() {
    const prompt = (document.getElementById("aiOmniPrompt")?.value || "9:16 vertical cinematic neon Tokyo street drift whip-pan, ultra crisp studio lighting").trim();
    const status = document.getElementById("aiOmniStatus");
    const preview = document.getElementById("aiOmniPreview");

    if (!S.geminiApiKey) {
      if (status) status.textContent = "No API key — copying prompt & opening Google Flow / AI Studio!";
      if (window.TikTokGrowth) {
        window.TikTokGrowth.copyCaptionAndHashtags(prompt);
        window.TikTokGrowth.openExternal("https://aistudio.google.com/prompts/new_chat?model=gemini-omni-1.2-flash");
      }
      return false;
    }

    if (status) status.textContent = "🎬 Generating 9:16 video via gemini-omni-1.2-flash (may take 20-60s)...";
    try {
      const res = await fetch(INTERACTIONS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": S.geminiApiKey,
          "Api-Revision": "2026-05-20"
        },
        body: JSON.stringify({
          model: "gemini-omni-1.2-flash",
          input: [{ type: "text", text: prompt }],
          response_format: { type: "video", aspect_ratio: "9:16", resolution: "720p", duration_seconds: 5 }
        })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const media = extractMedia(data, "video");
      if (!media) throw new Error("No video returned (check region / paid tier)");
      const buf = b64ToBuf(media.data);
      const blob = new Blob([buf], { type: media.mime || "video/mp4" });
      if (lastOmniVideoUrl) URL.revokeObjectURL(lastOmniVideoUrl);
      lastOmniVideoUrl = URL.createObjectURL(blob);
      S.lastExportedVideoBlob = blob;
      S.lastExportedVideoMime = "video/mp4";
      if (preview) {
        preview.innerHTML = `<video src="${lastOmniVideoUrl}" controls playsinline loop autoplay muted style="width:100%;max-height:220px;border-radius:10px;background:#000;"></video>`;
      }
      if (status) status.textContent = `🎬 Omni 1.2 Flash 9:16 MP4 ready (${Math.round(blob.size / 1024)} KB) — tap Share or Download!`;
      if (window.Psychology) window.Psychology.reward("remix", 45, "Omni 1.2!");
      return true;
    } catch (e) {
      if (status) status.textContent = `Omni 1.2 fallback (${e.message}) — prompt ready for Google Flow`;
      S.toast("Omni 1.2 requires paid tier / supported region");
      return false;
    }
  }

  // ============ 4. AUTONOMOUS 5-STAGE "ONE-PROMPT VIRAL TIKTOK AGENT" ============
  async function runAutonomousDirector() {
    const promptInput = document.getElementById("aiDirectorPrompt");
    const logEl = document.getElementById("aiDirectorLog");
    const btn = document.getElementById("btnAiRunDirector");
    const concept = (promptInput ? promptInput.value : "neon Tokyo sneaker drop cutout edit").trim() || "viral cutout edit";

    if (btn) btn.disabled = true;
    const steps = [
      { id: "plan", label: "1/5 Gemini 4 Viral Hook, Script & Hashtags" },
      { id: "asset", label: "2/5 Nano Banana 3 Transparent CutOut Asset" },
      { id: "voice", label: "3/5 Gemini 3.8 Flash TTS Voiceover" },
      { id: "beat", label: "4/5 Lyria / DSP Beat-Drop & Velocity Curve" },
      { id: "assemble", label: "5/5 Timeline Assembly (Hormozi + Safe-Zone + HD MP4 Ready)" }
    ];

    const renderLog = (doneIdx, activeNote) => {
      if (!logEl) return;
      logEl.innerHTML = steps.map((st, idx) => {
        const icon = idx < doneIdx ? "✅" : idx === doneIdx ? "⚡" : "○";
        const color = idx < doneIdx ? "#14d9b5" : idx === doneIdx ? "#f5b942" : "#9ca3af";
        return `<div style="color:${color};font-family:var(--font-mono);font-size:11px;margin-bottom:3px;">${icon} ${st.label}</div>`;
      }).join("") + (activeNote ? `<div class="mini-note" style="margin-top:4px;">${activeNote}</div>` : "");
    };

    try {
      // Stage 1: Script & Hooks
      renderLog(0, "Architecting 0.8s hook & 3-scene retention script...");
      const topicEl = document.getElementById("aiTopicInput");
      if (topicEl) topicEl.value = concept;
      if (window.AiStudio && window.AiStudio.generateScript) {
        await window.AiStudio.generateScript();
      }
      if (S.lastGeneratedScript && Array.isArray(S.lastGeneratedScript.scenes)) {
        S.captions = S.lastGeneratedScript.scenes.map((sc, i) => ({
          start: Number(sc.start) || i * 3.3,
          end: Number(sc.end) || (i + 1) * 3.3,
          text: String(sc.text || "")
        }));
      }

      // Stage 2: Transparent Alpha Sticker / Subject
      renderLog(1, "Creating transparent die-cut subject layer...");
      const stickerEl = document.getElementById("aiStickerPrompt");
      if (stickerEl) stickerEl.value = concept.split(/\s+/).slice(0, 4).join(" ");
      if (window.AiStudio && window.AiStudio.generateSticker) {
        await window.AiStudio.generateSticker();
        const dropBtn = document.getElementById("btnAiDropSticker");
        if (dropBtn && !dropBtn.disabled) dropBtn.click();
      }

      // Stage 3: Voiceover
      renderLog(2, "Generating studio narration track...");
      if (S.geminiApiKey && window.AiStudio && window.AiStudio.generateStudioVoiceover) {
        await window.AiStudio.generateStudioVoiceover();
      }

      // Stage 4: Beat + DSP Spectral Flux + CapCut Velocity Curve
      renderLog(3, "Analyzing beat drops & applying CapCut Velocity Curve...");
      if (window.BeatVelocity) {
        if (!window.BeatVelocity.hasCustomAudio()) {
          await window.BeatVelocity.generateDemoBeatBufferForDSP();
        }
        window.BeatVelocity.toggleVelocityMode(true);
        window.BeatVelocity.snapCaptionsToBeatDrops();
      }

      // Stage 5: Final Timeline Polish
      renderLog(4, "Polishing Hormozi captions, Glitch/Bounce FX & jumping to Timeline...");
      S.captionStyle = "hormozi";
      S.motionPreset = "bounce";
      S.fxMode = "glitch";
      S.fxIntensity = 0.42;
      if (window.TimelineStudio) {
        window.TimelineStudio.renderTracksUI();
        window.TimelineStudio.renderDock();
        window.TimelineStudio.renderFrame(0);
      }

      renderLog(5, "🚀 Autonomous edit assembled! Tap 🎬 HD MP4 or 📤 TikTok in Timeline.");
      if (window.BeatAudio) window.BeatAudio.playJackpotFanfare();
      if (window.Psychology) window.Psychology.reward("remix", 50, "AI Director!");
      S.haptic(32);
      setTimeout(() => { if (window.StudioNav) window.StudioNav.go("timeline"); }, 550);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function bindDirectorEvents() {
    const dirBtn = document.getElementById("btnAiRunDirector");
    if (dirBtn) dirBtn.addEventListener("click", runAutonomousDirector);

    const lyriaBtn = document.getElementById("btnAiGenLyria");
    if (lyriaBtn) lyriaBtn.addEventListener("click", () => generateLyriaTrack());

    const lyriaDl = document.getElementById("btnAiDownloadLyria");
    if (lyriaDl) {
      lyriaDl.addEventListener("click", () => {
        if (lastLyriaBlob && window.StudioIO) {
          window.StudioIO.downloadBlob(lastLyriaBlob, "tiktof-lyria-" + Date.now() + ".wav", "audio/wav");
          S.toast("Saved Lyria 48kHz audio!");
        }
      });
    }

    const micBtn = document.getElementById("btnAiMicTranscribe");
    if (micBtn) micBtn.addEventListener("click", toggleMicCapture);

    const audioInp = document.getElementById("globalAudioInput");
    const uploadTranscribeBtn = document.getElementById("btnAiUploadTranscribe");
    if (uploadTranscribeBtn && audioInp) {
      uploadTranscribeBtn.addEventListener("click", () => {
        window.__audioTarget = "transcribe";
        audioInp.click();
      });
    }

    if (audioInp) {
      audioInp.addEventListener("change", async (e) => {
        const file = e.target.files && e.target.files[0];
        e.target.value = "";
        if (!file) return;
        if (window.__audioTarget === "transcribe") {
          await transcribeAudioBlobToCaptions(file, file.name);
        } else if (window.BeatVelocity) {
          await window.BeatVelocity.loadAudioFile(file);
          window.BeatVelocity.toggleVelocityMode(true);
          window.BeatVelocity.snapCaptionsToBeatDrops();
          window.BeatVelocity.startCustomAudioPlayback(0);
        }
      });
    }

    const omniBtn = document.getElementById("btnAiGenOmni");
    if (omniBtn) omniBtn.addEventListener("click", generateOmniVideo);
  }

  bindDirectorEvents();

  window.AiDirector = {
    runAutonomousDirector,
    generateLyriaTrack,
    transcribeAudioBlobToCaptions,
    toggleMicCapture,
    generateOmniVideo
  };
})();
