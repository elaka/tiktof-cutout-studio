/* Hardware-Accelerated WebCodecs H.264 720x1280 9:16 HD MP4 Renderer
 * Powered by Vanilagy/mp4-muxer (jsDelivr CDN) with deterministic frame-by-frame rendering
 * and automatic fallback to smart MediaRecorder when VideoEncoder is unavailable.
 */
(function () {
  "use strict";

  const S = window.StudioState;
  const MP4_MUXER_CDN = "https://cdn.jsdelivr.net/npm/mp4-muxer/build/mp4-muxer.min.js";
  let muxerPromise = null;
  let rendering = false;

  function loadMp4Muxer() {
    if (window.Mp4Muxer) return Promise.resolve(window.Mp4Muxer);
    if (muxerPromise) return muxerPromise;
    muxerPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = MP4_MUXER_CDN;
      s.async = true;
      s.onload = () => (window.Mp4Muxer ? resolve(window.Mp4Muxer) : reject(new Error("Mp4Muxer global missing")));
      s.onerror = () => reject(new Error("Failed to load mp4-muxer CDN"));
      document.head.appendChild(s);
    });
    return muxerPromise;
  }

  async function renderHdMp4(opts) {
    if (rendering) {
      S.toast("HD MP4 render already in progress...");
      return null;
    }
    const fps = (opts && opts.fps) || 30;
    const width = (opts && opts.width) || 720;
    const height = (opts && opts.height) || 1280;
    const duration = Math.min(10.0, Math.max(3.0, (opts && opts.duration) || Math.min(S.duration || 6.0, 6.0)));
    const onProgress = (opts && opts.onProgress) || (() => {});

    // Check WebCodecs support
    if (typeof VideoEncoder === "undefined" || typeof VideoFrame === "undefined") {
      S.toast("WebCodecs unavailable — falling back to real-time recorder");
      if (window.TimelineStudio) window.TimelineStudio.toggleRecordWebM();
      return null;
    }

    rendering = true;
    try {
      onProgress(0.02, "Loading H.264 MP4 Muxer...");
      const Mp4Muxer = await loadMp4Muxer();

      const target = new Mp4Muxer.ArrayBufferTarget();
      const muxer = new Mp4Muxer.Muxer({
        target,
        video: { codec: "avc", width, height },
        fastStart: "in-memory"
      });

      const encoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (e) => { throw e; }
      });

      const cfg = {
        codec: "avc1.42001f",
        width,
        height,
        bitrate: 4_200_000,
        framerate: fps
      };
      const sup = await VideoEncoder.isConfigSupported(cfg).catch(() => ({ supported: false }));
      if (!sup.supported) {
        cfg.codec = "avc1.42E01E";
      }
      encoder.configure(cfg);

      // Dedicated HD offscreen render canvas
      const hdCanvas = document.createElement("canvas");
      hdCanvas.width = width;
      hdCanvas.height = height;
      const hdCtx = hdCanvas.getContext("2d");

      const totalFrames = Math.floor(duration * fps);
      let simTime = 0;
      const baseDt = 1 / fps;

      for (let i = 0; i < totalFrames; i++) {
        // Respect CapCut Velocity curve during deterministic render!
        const velMul = window.BeatVelocity ? window.BeatVelocity.getVelocityMultiplier(simTime) : 1.0;
        if (window.TimelineStudio && window.TimelineStudio.renderFrame) {
          window.TimelineStudio.renderFrame(simTime % S.duration);
        }
        const tlCanvas = document.getElementById("timelineCanvas");
        hdCtx.clearRect(0, 0, width, height);
        hdCtx.imageSmoothingEnabled = true;
        hdCtx.imageSmoothingQuality = "high";
        if (tlCanvas) hdCtx.drawImage(tlCanvas, 0, 0, width, height);

        // Beat-drop flash punch in HD output
        const flash = window.BeatVelocity ? window.BeatVelocity.getBeatDropFlash(simTime) : 0;
        if (flash > 0.05 && S.velocityOn) {
          hdCtx.fillStyle = `rgba(255, 255, 255, ${(flash * 0.24).toFixed(3)})`;
          hdCtx.fillRect(0, 0, width, height);
        }

        const frame = new VideoFrame(hdCanvas, {
          timestamp: Math.round((i * 1_000_000) / fps),
          duration: Math.round(1_000_000 / fps)
        });
        encoder.encode(frame, { keyFrame: i % fps === 0 });
        frame.close();

        simTime += baseDt * (S.speed || 1.0) * velMul;

        if (i % 6 === 0) {
          onProgress(0.05 + (i / totalFrames) * 0.88, `Encoding HD MP4 ${Math.round((i / totalFrames) * 100)}%`);
          await new Promise((r) => setTimeout(r, 0)); // keep UI responsive
        }
      }

      onProgress(0.95, "Finalizing MP4 container...");
      await encoder.flush();
      encoder.close();
      muxer.finalize();

      const blob = new Blob([target.buffer], { type: "video/mp4" });
      S.lastExportedVideoBlob = blob;
      S.lastExportedVideoMime = "video/mp4";

      const fname = `tiktof-hd720p-${Date.now()}.mp4`;
      if (window.StudioIO) window.StudioIO.downloadBlob(blob, fname, "video/mp4");
      onProgress(1.0, `Done! ${Math.round(blob.size / 1024)} KB H.264 MP4`);
      if (window.BeatAudio) window.BeatAudio.playJackpotFanfare();
      if (window.Psychology) window.Psychology.reward("remix", 40, "HD MP4!");
      S.toast(`🎬 Rendered 720p H.264 MP4 (${Math.round(blob.size / 1024)} KB) — ready for TikTok!`);
      return blob;
    } catch (err) {
      S.toast("WebCodecs fallback → real-time recorder (" + (err && err.message ? err.message : "unsupported") + ")");
      if (window.TimelineStudio) window.TimelineStudio.toggleRecordWebM();
      return null;
    } finally {
      rendering = false;
    }
  }

  window.Mp4Renderer = {
    renderHdMp4,
    isSupported: () => typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined",
    isRendering: () => rendering
  };
})();
