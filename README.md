# TikTof × CutOut AI Studio (`v258.0.0`)

## ⬇ Verified Live Downloads (`HTTP/2 200` Right Now)
- **Direct Signed Android `.APK` (`142 KB`, `application/vnd.android.package-archive`, Camera+Mic AR)**: [Download APK (jsDelivr CDN)](https://cdn.jsdelivr.net/gh/elaka/tiktof-cutout-studio@v258.0/TikTof-CutOut-Studio.apk)
- **Direct APK Mirror (GitHub Raw)**: [TikTof-CutOut-Studio.apk](https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/main/TikTof-CutOut-Studio.apk)
- **Launch Live Web Studio in Browser (No Install)**: [Open Web Studio v258.0](https://htmlpreview.github.io/?https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/v258.0/web/index.html)
- **Google AI Studio Bundle (`.ZIP`, `116 KB`)**: [google-ai-studio-bundle.zip](https://cdn.jsdelivr.net/gh/elaka/tiktof-cutout-studio@v258.0/dist/google-ai-studio-bundle.zip)
- **GitHub Release**: [v258.0](https://github.com/elaka/tiktof-cutout-studio/releases/tag/v258.0)

**Package:** `com.kais.tiktofcutout` · **Version:** `258.0.0` (`versionCode=259`) · **Min SDK:** 26 (Android 8.0+) · **Target SDK:** 35  
**Permissions:** `INTERNET`, `VIBRATE`, `CAMERA`, `RECORD_AUDIO` · **Signature:** `apksigner` **v2 + v3 Verified**  
**SHA-256:** `c195e88628a6a95567306694b0b3203bfe7ce05d25615df8ec455f73180ae376`

## Real Open-Source & Google AI Engineering Inside `v258.0` (20 Skills)
1. **On-Device MediaPipe Neural AI CutOut & 468-Point Face AR** (`google-ai-edge/mediapipe`, `web/js/neural_vision.js`):
   - Real TFLite `ImageSegmenter` (`selfie_segmenter.tflite`, GPU/WASM) soft-alpha subject matting + edge-aware offline fallback
   - Real 468-landmark `FaceLandmarker` (`face_landmarker.task`) + 52 facial blendshape triggers (jaw-open triggers beat drops & shout overlays; live AR visor/crown/laser/halo on camera or selfies)
2. **Real DSP Spectral-Flux Beat-Drop Detector & CapCut Velocity Engine** (`chrisguttandin/web-audio-beat-detector`, `web/js/beat_velocity.js`):
   - Drop any MP3/WAV/M4A (or Lyria 4 AI track) → low-pass energy onset + spectral-flux peak picker + BPM estimator → live waveform + coral beat-drop markers on Timeline + `2.35x → 0.32x` beat-drop velocity curve + flash punch
3. **Hardware WebCodecs 720×1280 H.264 `.MP4` Renderer** (`Vanilagy/mp4-muxer`, `web/js/mp4_renderer.js`):
   - Deterministic frame-by-frame `VideoEncoder` (`avc1.42001f`) + ISO-BMFF MP4 muxing producing real TikTok-native `.MP4` files with zero dropped frames
4. **Autonomous 5-Stage Multi-Model Google AI Director** (`google-gemini/gemini-skills`, `web/js/ai_director.js` + `web/js/ai_studio.js`):
   - Uses official Dec 2026 `v1beta/interactions` (`Api-Revision: 2026-05-20`) across **Gemini 4 Carbon/Neon/Helium/3.8 Flash/3.5 Lite**, **Nano Banana 3** (native RGBA PNG & layer restyle), **Gemini 3.8 Flash TTS** (130-language Solo & 2-Speaker Duo `.WAV`), **Lyria 4 / 3 Clip** (48kHz stereo music + auto-DSP), **Gemini Transcribe 1** (mic/audio word-level Hormozi captions), and **Gemini Omni 1.2 Flash** (9:16 AI B-roll)
   - Plus zero-key 1-tap launchers for **AI Studio**, **Gemini App**, and **Google Flow**
5. **Automated GitHub Actions CI/CD** (`.github/workflows/release-apk.yml`):
   - Automatically runs the 255-seed audit, builds & verifies the signed APK, and uploads binary release assets on tag push
