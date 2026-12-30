(function () {
  "use strict";

  const S = window.StudioState;
  const feedCanvas = document.getElementById("feedCanvas");
  const ctx = feedCanvas.getContext("2d");

  let animTime = 0;
  let lastFrame = performance.now();
  let touchStartY = 0;
  let wheelLock = 0;

  function resizeCanvas() {
    const rect = feedCanvas.parentElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    feedCanvas.width = Math.round(rect.width * dpr);
    feedCanvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function getFilteredClips() {
    if (S.feedFilter === "remixes") {
      const remixes = S.clips.filter(c => c.isRemix);
      return remixes.length ? remixes : S.clips;
    }
    return S.clips;
  }

  function getCurrentClip() {
    const list = getFilteredClips();
    if (S.feedIndex >= list.length) S.feedIndex = 0;
    if (S.feedIndex < 0) S.feedIndex = list.length - 1;
    return list[S.feedIndex];
  }

  function drawClipScene(targetCtx, w, h, clip, t, pulse) {
    targetCtx.save();
    const zoom = 1 + pulse * 0.045;
    targetCtx.translate(w / 2, h / 2);
    targetCtx.scale(zoom, zoom);
    targetCtx.translate(-w / 2, -h / 2);

    if (clip.snapshotDataUrl) {
      if (!clip._img) {
        clip._img = new Image();
        clip._img.src = clip.snapshotDataUrl;
      }
      targetCtx.fillStyle = "#0b0d10";
      targetCtx.fillRect(0, 0, w, h);
      if (clip._img.complete && clip._img.naturalWidth) {
        const iw = clip._img.naturalWidth;
        const ih = clip._img.naturalHeight;
        const scale = Math.max(w / iw, h / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        targetCtx.drawImage(clip._img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      }
      // Subtle animated scanner accent
      const scanY = (t * 90) % h;
      targetCtx.fillStyle = "rgba(20, 217, 181, 0.08)";
      targetCtx.fillRect(0, scanY, w, 6);
      targetCtx.restore();
      return;
    }

    const theme = clip.theme || "neon_drift";
    if (theme === "neon_drift") {
      const g = targetCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#0a1119");
      g.addColorStop(0.55, "#152536");
      g.addColorStop(1, "#0b0d10");
      targetCtx.fillStyle = g;
      targetCtx.fillRect(0, 0, w, h);

      // Sun disc
      const sunY = h * 0.36;
      const sunG = targetCtx.createRadialGradient(w * 0.5, sunY, 10, w * 0.5, sunY, w * 0.34);
      sunG.addColorStop(0, "#ff8b4d");
      sunG.addColorStop(0.7, "#ff5a36");
      sunG.addColorStop(1, "rgba(255,90,54,0)");
      targetCtx.fillStyle = sunG;
      targetCtx.beginPath();
      targetCtx.arc(w * 0.5, sunY, w * 0.34, 0, Math.PI * 2);
      targetCtx.fill();

      // Horizon highway perspective
      targetCtx.strokeStyle = "rgba(20, 217, 181, 0.48)";
      targetCtx.lineWidth = 2;
      const hy = h * 0.52;
      for (let i = -5; i <= 5; i++) {
        targetCtx.beginPath();
        targetCtx.moveTo(w * 0.5 + i * 16, hy);
        targetCtx.lineTo(w * 0.5 + i * 115, h);
        targetCtx.stroke();
      }
      for (let j = 0; j < 10; j++) {
        const p = ((j / 10) + t * 0.9) % 1;
        const y = hy + Math.pow(p, 2.2) * (h - hy);
        targetCtx.strokeStyle = `rgba(255, 90, 54, ${0.15 + p * 0.55})`;
        targetCtx.beginPath();
        targetCtx.moveTo(0, y);
        targetCtx.lineTo(w, y);
        targetCtx.stroke();
      }

      // Stylized drift car silhouette
      const carX = w * 0.5 + Math.sin(t * 2.1) * w * 0.08;
      const carY = h * 0.62 + Math.sin(t * 10) * 2.5;
      targetCtx.save();
      targetCtx.translate(carX, carY);
      targetCtx.rotate(Math.sin(t * 2.1) * 0.06);
      // Drift smoke puffs
      for (let k = 0; k < 5; k++) {
        const phase = (t * 2 + k * 0.25) % 1;
        targetCtx.fillStyle = `rgba(243,244,246,${(1 - phase) * 0.28})`;
        targetCtx.beginPath();
        targetCtx.arc(-55 - phase * 65, 28 - phase * 18, 12 + phase * 22, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.fillStyle = "#0b0d10";
      targetCtx.strokeStyle = "#14d9b5";
      targetCtx.lineWidth = 3;
      targetCtx.beginPath();
      targetCtx.moveTo(-78, 12);
      targetCtx.lineTo(-64, -14);
      targetCtx.lineTo(-22, -32);
      targetCtx.lineTo(34, -30);
      targetCtx.lineTo(74, -8);
      targetCtx.lineTo(84, 16);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      // Taillights
      targetCtx.fillStyle = "#ff5a36";
      targetCtx.fillRect(-72, -2, 22, 7);
      targetCtx.fillRect(52, -2, 22, 7);
      // Wheels
      targetCtx.fillStyle = "#1f2937";
      targetCtx.beginPath();
      targetCtx.arc(-46, 20, 14, 0, Math.PI * 2);
      targetCtx.arc(48, 20, 14, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else if (theme === "skate_sunset") {
      const g = targetCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#1c1f24");
      g.addColorStop(0.45, "#b84a32");
      g.addColorStop(0.75, "#f5b942");
      g.addColorStop(1, "#12151a");
      targetCtx.fillStyle = g;
      targetCtx.fillRect(0, 0, w, h);

      // Palms / city skyline
      targetCtx.fillStyle = "#0e1116";
      for (let i = 0; i < 8; i++) {
        const bx = i * (w / 7) - 10;
        const bh = 90 + ((i * 53) % 120);
        targetCtx.fillRect(bx, h * 0.72 - bh, w / 6, bh + h * 0.35);
      }

      // Flying skater cutout sticker
      const sx = w * 0.5 + Math.sin(t * 1.4) * 34;
      const sy = h * 0.48 - Math.abs(Math.sin(t * 2.2)) * 56;
      targetCtx.save();
      targetCtx.translate(sx, sy);
      targetCtx.rotate(Math.sin(t * 2.2) * 0.22);
      targetCtx.fillStyle = "#ffffff";
      targetCtx.beginPath();
      targetCtx.arc(0, -10, 82, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.fillStyle = "#11161d";
      targetCtx.beginPath();
      targetCtx.arc(0, -10, 74, 0, Math.PI * 2);
      targetCtx.fill();
      // Skateboard deck
      targetCtx.fillStyle = "#ff5a36";
      targetCtx.beginPath();
      targetCtx.roundRect(-52, 22, 104, 12, 6);
      targetCtx.fill();
      targetCtx.fillStyle = "#14d9b5";
      targetCtx.beginPath();
      targetCtx.arc(-30, 38, 6, 0, Math.PI * 2);
      targetCtx.arc(30, 38, 6, 0, Math.PI * 2);
      targetCtx.fill();
      // Skater silhouette
      targetCtx.fillStyle = "#f3f4f6";
      targetCtx.beginPath();
      targetCtx.arc(0, -46, 14, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.strokeStyle = "#f3f4f6";
      targetCtx.lineWidth = 10;
      targetCtx.lineCap = "round";
      targetCtx.beginPath();
      targetCtx.moveTo(0, -32);
      targetCtx.lineTo(0, -2);
      targetCtx.lineTo(-22, 20);
      targetCtx.moveTo(0, -2);
      targetCtx.lineTo(24, 18);
      targetCtx.moveTo(0, -22);
      targetCtx.lineTo(-30, -32);
      targetCtx.moveTo(0, -22);
      targetCtx.lineTo(28, -4);
      targetCtx.stroke();
      targetCtx.restore();
    } else if (theme === "synth_cat") {
      const g = targetCtx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#0b141a");
      g.addColorStop(0.55, "#113038");
      g.addColorStop(1, "#0b0d10");
      targetCtx.fillStyle = g;
      targetCtx.fillRect(0, 0, w, h);

      // Equalizer bars behind cat
      const bars = 14;
      const bw = w / bars;
      for (let i = 0; i < bars; i++) {
        const amp = (0.25 + 0.6 * Math.abs(Math.sin(t * 5 + i * 0.7))) * (1 + pulse * 0.5);
        const bh = amp * h * 0.28;
        targetCtx.fillStyle = i % 2 === 0 ? "rgba(20,217,181,0.34)" : "rgba(255,90,54,0.34)";
        targetCtx.fillRect(i * bw + 3, h * 0.65 - bh, bw - 6, bh);
      }

      // Floating cyber cat head
      const cy = h * 0.44 + Math.sin(t * 4) * 14;
      targetCtx.save();
      targetCtx.translate(w * 0.5, cy);
      targetCtx.scale(1 + pulse * 0.08, 1 + pulse * 0.08);
      targetCtx.fillStyle = "#14181f";
      targetCtx.strokeStyle = "#14d9b5";
      targetCtx.lineWidth = 4;
      targetCtx.beginPath();
      targetCtx.arc(0, 0, 68, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.stroke();
      // Ears
      targetCtx.beginPath();
      targetCtx.moveTo(-58, -36);
      targetCtx.lineTo(-48, -94);
      targetCtx.lineTo(-10, -64);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      targetCtx.beginPath();
      targetCtx.moveTo(58, -36);
      targetCtx.lineTo(48, -94);
      targetCtx.lineTo(10, -64);
      targetCtx.closePath();
      targetCtx.fill();
      targetCtx.stroke();
      // Visor sunglasses
      targetCtx.fillStyle = "#ff5a36";
      targetCtx.beginPath();
      targetCtx.roundRect(-48, -18, 96, 26, 8);
      targetCtx.fill();
      targetCtx.fillStyle = "rgba(255,255,255,0.65)";
      targetCtx.fillRect(-38, -13, 24, 5);
      // Mouth
      targetCtx.strokeStyle = "#f3f4f6";
      targetCtx.lineWidth = 3;
      targetCtx.beginPath();
      targetCtx.moveTo(-14, 24);
      targetCtx.quadraticCurveTo(0, 38, 14, 24);
      targetCtx.stroke();
      targetCtx.restore();
    } else if (theme === "parkour_noir") {
      targetCtx.fillStyle = "#0e1217";
      targetCtx.fillRect(0, 0, w, h);
      // Spotlight cone
      const coneG = targetCtx.createRadialGradient(w * 0.5, h * 0.25, 20, w * 0.5, h * 0.55, w * 0.72);
      coneG.addColorStop(0, "rgba(243,244,246,0.22)");
      coneG.addColorStop(1, "rgba(11,13,16,0)");
      targetCtx.fillStyle = coneG;
      targetCtx.fillRect(0, 0, w, h);

      // Rooftop blocks
      targetCtx.fillStyle = "#1c222b";
      targetCtx.fillRect(0, h * 0.66, w * 0.34, h * 0.4);
      targetCtx.fillRect(w * 0.66, h * 0.62, w * 0.36, h * 0.45);
      // Spinning acrobat silhouette
      const progress = (t * 0.55) % 1;
      const ax = w * 0.22 + progress * w * 0.56;
      const ay = h * 0.56 - Math.sin(progress * Math.PI) * 150;
      targetCtx.save();
      targetCtx.translate(ax, ay);
      targetCtx.rotate(progress * Math.PI * 2);
      targetCtx.strokeStyle = "#ff5a36";
      targetCtx.lineWidth = 12;
      targetCtx.lineCap = "round";
      targetCtx.beginPath();
      targetCtx.moveTo(0, -28);
      targetCtx.lineTo(0, 14);
      targetCtx.lineTo(-18, 42);
      targetCtx.moveTo(0, 14);
      targetCtx.lineTo(22, 34);
      targetCtx.moveTo(0, -16);
      targetCtx.lineTo(-26, -32);
      targetCtx.moveTo(0, -16);
      targetCtx.lineTo(26, -6);
      targetCtx.stroke();
      targetCtx.fillStyle = "#f3f4f6";
      targetCtx.beginPath();
      targetCtx.arc(0, -44, 15, 0, Math.PI * 2);
      targetCtx.fill();
      targetCtx.restore();
    } else {
      // boba_pop
      const g = targetCtx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#1c222b");
      g.addColorStop(0.5, "#112b2b");
      g.addColorStop(1, "#2a1915");
      targetCtx.fillStyle = g;
      targetCtx.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        const bx = ((i * 73) % w);
        const by = (h - ((t * 55 + i * 95) % (h + 80)));
        targetCtx.fillStyle = i % 2 === 0 ? "rgba(255,90,54,0.28)" : "rgba(20,217,181,0.26)";
        targetCtx.beginPath();
        targetCtx.arc(bx, by, 14 + (i % 3) * 10, 0, Math.PI * 2);
        targetCtx.fill();
      }
      const cy = h * 0.46 + Math.sin(t * 3.1) * 12;
      targetCtx.save();
      targetCtx.translate(w * 0.5, cy);
      targetCtx.rotate(Math.sin(t * 2) * 0.08);
      targetCtx.fillStyle = "#ffffff";
      targetCtx.beginPath();
      targetCtx.roundRect(-58, -68, 116, 142, 26);
      targetCtx.fill();
      targetCtx.fillStyle = "#f5b942";
      targetCtx.beginPath();
      targetCtx.roundRect(-48, -56, 96, 118, 20);
      targetCtx.fill();
      targetCtx.fillStyle = "#ff5a36";
      targetCtx.fillRect(-10, -108, 20, 62);
      targetCtx.fillStyle = "#14181f";
      for (let b = 0; b < 7; b++) {
        targetCtx.beginPath();
        targetCtx.arc(-28 + (b % 4) * 18, 28 + Math.floor(b / 4) * 18, 8, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.restore();
    }

    // Floating corner watermark tag
    targetCtx.fillStyle = "rgba(243,244,246,0.14)";
    targetCtx.font = "700 11px ui-monospace, monospace";
    targetCtx.fillText("TIKTOF×CUTOUT // 60FPS", 16, h - 134);
    targetCtx.restore();
  }

  function renderMeta() {
    const clip = getCurrentClip();
    document.getElementById("feedAvatar").textContent = clip.avatar || clip.author.slice(1, 2).toUpperCase();
    document.getElementById("feedAuthor").textContent = clip.author;
    document.getElementById("feedBadge").textContent = clip.badge || "LIVE 60";
    document.getElementById("feedCaption").textContent = clip.caption;
    const audioPrefix = S.muted ? "🔇 Muted · " : (S.beatPlaying ? "♪ PLAYING · " : "♪ Tap for Sound · ");
    document.getElementById("feedAudioLine").textContent = audioPrefix + clip.audio;
    document.getElementById("feedLikeCount").textContent = S.formatCount(clip.likes);
    document.getElementById("feedCommentCount").textContent = String(clip.comments.length);
    document.getElementById("btnFeedLike").classList.toggle("liked", !!clip.liked);
    const followBtn = document.getElementById("btnFeedFollow");
    followBtn.textContent = clip.followed ? "✓" : "+";
    followBtn.classList.toggle("followed", !!clip.followed);
  }

  function switchClip(delta) {
    const list = getFilteredClips();
    S.feedIndex = (S.feedIndex + delta + list.length) % list.length;
    animTime = 0;
    S.feedPaused = false;
    document.getElementById("feedPauseIndicator").classList.remove("visible");
    const clip = getCurrentClip();
    if (clip.beatPreset && S.beatPlaying && window.BeatAudio) {
      window.BeatAudio.setPreset(clip.beatPreset);
    }
    renderMeta();
    S.haptic(12);
  }

  function snapshotFeedCanvas() {
    const out = document.createElement("canvas");
    out.width = 360;
    out.height = 640;
    const octx = out.getContext("2d");
    drawClipScene(octx, out.width, out.height, getCurrentClip(), animTime, S.beatPulse);
    return out;
  }

  function spawnHeartBurst(x, y, count) {
    const layer = document.getElementById("heartBurstLayer");
    if (!layer) return;
    const colors = ["#ff5a36", "#ff8a5b", "#14d9b5", "#f5b942", "#f3f4f6"];
    for (let i = 0; i < (count || 8); i++) {
      const h = document.createElement("span");
      h.className = "heart-pop";
      h.textContent = i % 3 === 0 ? "✦" : "♥";
      h.style.left = x + "px";
      h.style.top = y + "px";
      h.style.color = colors[i % colors.length];
      h.style.fontSize = (20 + Math.random() * 20) + "px";
      h.style.setProperty("--dx", ((Math.random() - 0.5) * 140).toFixed(0) + "px");
      h.style.setProperty("--dy", (-70 - Math.random() * 110).toFixed(0) + "px");
      h.style.setProperty("--rot", ((Math.random() - 0.5) * 32).toFixed(0) + "deg");
      h.style.setProperty("--rot2", ((Math.random() - 0.5) * 50).toFixed(0) + "deg");
      layer.appendChild(h);
      setTimeout(() => h.remove(), 950);
    }
  }

  function launchDanmaku(text, accent) {
    if (!S.feedDanmakuOn || S.activeView !== "feed") return;
    const layer = document.getElementById("danmakuLayer");
    if (!layer) return;
    const item = document.createElement("div");
    item.className = "danmaku-item";
    item.textContent = text;
    if (accent) {
      item.style.borderColor = "#14d9b5";
      item.style.color = "#14d9b5";
    }
    const lane = Math.floor(Math.random() * 5);
    item.style.top = (8 + lane * 34) + "px";
    item.style.animationDuration = (5.5 + Math.random() * 2.8).toFixed(2) + "s";
    layer.appendChild(item);
    item.addEventListener("animationend", () => item.remove());
  }

  function openCommentsSheet() {
    const clip = getCurrentClip();
    const list = document.getElementById("commentsSheetList");
    document.getElementById("commentsSheetTitle").textContent = "Comments (" + clip.comments.length + ")";
    list.innerHTML = "";
    clip.comments.forEach(c => {
      const div = document.createElement("div");
      div.className = "comment-item";
      const st = document.createElement("strong");
      st.textContent = c.user;
      const p = document.createElement("span");
      p.textContent = c.text;
      div.appendChild(st);
      div.appendChild(p);
      list.appendChild(div);
    });
    document.getElementById("commentsSheet").classList.add("open");
  }

  function bindFeedEvents() {
    document.getElementById("btnFeedPrev").addEventListener("click", () => switchClip(-1));
    document.getElementById("btnFeedNext").addEventListener("click", () => switchClip(1));
    document.getElementById("btnFeedLike").addEventListener("click", e => {
      const clip = getCurrentClip();
      clip.liked = !clip.liked;
      clip.likes += clip.liked ? 1 : -1;
      renderMeta();
      if (clip.liked) {
        const rect = document.getElementById("feedStage").getBoundingClientRect();
        spawnHeartBurst(rect.width - 42, rect.height - 230, 7);
        if (window.Psychology) window.Psychology.reward("like", 10, "Liked");
      }
      S.haptic(22);
    });
    document.getElementById("btnFeedFollow").addEventListener("click", () => {
      const clip = getCurrentClip();
      clip.followed = !clip.followed;
      renderMeta();
      S.toast(clip.followed ? "Following " + clip.author : "Unfollowed " + clip.author);
    });
    document.getElementById("btnFeedMute").addEventListener("click", () => {
      if (S.muted) {
        S.muted = false;
        if (window.BeatAudio) {
          window.BeatAudio.setMuted(false);
          const clip = getCurrentClip();
          if (clip.beatPreset) window.BeatAudio.setPreset(clip.beatPreset);
          window.BeatAudio.startBeat();
        }
      } else if (!S.beatPlaying) {
        if (window.BeatAudio) {
          const clip = getCurrentClip();
          if (clip.beatPreset) window.BeatAudio.setPreset(clip.beatPreset);
          window.BeatAudio.startBeat();
        }
      } else {
        S.muted = true;
        if (window.BeatAudio) window.BeatAudio.setMuted(true);
      }
      document.getElementById("btnFeedMute").textContent = S.muted ? "🔇" : "🔊";
      renderMeta();
    });
    const audioLine = document.getElementById("feedAudioLine");
    if (audioLine) {
      audioLine.style.cursor = "pointer";
      audioLine.addEventListener("click", () => {
        if (S.muted || !S.beatPlaying) {
          S.muted = false;
          document.getElementById("btnFeedMute").textContent = "🔊";
          if (window.BeatAudio) {
            const clip = getCurrentClip();
            if (clip.beatPreset) window.BeatAudio.setPreset(clip.beatPreset);
            window.BeatAudio.setMuted(false);
            window.BeatAudio.startBeat();
          }
          S.toast("Audio playing!");
        } else {
          S.muted = true;
          document.getElementById("btnFeedMute").textContent = "🔇";
          if (window.BeatAudio) window.BeatAudio.setMuted(true);
        }
        renderMeta();
      });
    }
    document.getElementById("btnFeedDanmaku").addEventListener("click", () => {
      S.feedDanmakuOn = !S.feedDanmakuOn;
      const btn = document.getElementById("btnFeedDanmaku");
      btn.textContent = S.feedDanmakuOn ? "DM ON" : "DM OFF";
      btn.classList.toggle("active", S.feedDanmakuOn);
      if (!S.feedDanmakuOn) document.getElementById("danmakuLayer").innerHTML = "";
    });
    document.getElementById("btnFeedDanmaku").classList.add("active");
    document.getElementById("btnFeedComments").addEventListener("click", openCommentsSheet);
    document.getElementById("commentForm").addEventListener("submit", e => {
      e.preventDefault();
      const input = document.getElementById("commentInput");
      const text = input.value.trim();
      if (!text) return;
      const clip = getCurrentClip();
      clip.comments.unshift({ user: "@you", text });
      input.value = "";
      renderMeta();
      openCommentsSheet();
      launchDanmaku("@you: " + text, true);
      S.haptic(15);
    });

    document.getElementById("btnFeedUpload").addEventListener("click", () => {
      window.__uploadTarget = "feed";
      document.getElementById("globalMediaInput").click();
    });
    document.getElementById("btnFeedShare").addEventListener("click", () => {
      const snap = snapshotFeedCanvas();
      window.StudioIO.downloadDataUrl(snap.toDataURL("image/png"), "tiktof-frame-" + Date.now() + ".png", "image/png");
      S.toast("Saved feed snapshot PNG");
    });

    // Iteration 10 hook (implemented alongside CutOut Studio)
    document.getElementById("btnFeedRemix").addEventListener("click", () => {
      const clip = getCurrentClip();
      const snap = snapshotFeedCanvas();
      if (window.CutoutStudio && typeof window.CutoutStudio.remixFromFeed === "function") {
        window.CutoutStudio.remixFromFeed(clip, snap);
      }
    });

    document.querySelectorAll(".feed-tab-item").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".feed-tab-item").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        S.feedFilter = btn.dataset.feedFilter;
        S.feedIndex = 0;
        renderMeta();
      });
    });

    // Tap to pause, double-tap heart burst, swipe vertically
    const stage = document.getElementById("feedStage");
    let lastTapTime = 0;
    let tapTimer = null;
    stage.addEventListener("pointerdown", e => {
      if (e.target.closest("button")) return;
      touchStartY = e.clientY;
    });
    stage.addEventListener("pointerup", e => {
      if (e.target.closest("button")) return;
      const dy = e.clientY - touchStartY;
      if (Math.abs(dy) > 55) {
        switchClip(dy < 0 ? 1 : -1);
        return;
      }
      const now = Date.now();
      const rect = stage.getBoundingClientRect();
      if (now - lastTapTime < 280) {
        clearTimeout(tapTimer);
        lastTapTime = 0;
        const clip = getCurrentClip();
        if (!clip.liked) {
          clip.liked = true;
          clip.likes += 1;
          renderMeta();
        }
        spawnHeartBurst(e.clientX - rect.left, e.clientY - rect.top, 11);
        if (window.BeatAudio) window.BeatAudio.playSfx("pop");
        S.haptic(28);
      } else {
        lastTapTime = now;
        tapTimer = setTimeout(() => {
          S.feedPaused = !S.feedPaused;
          document.getElementById("feedPauseIndicator").classList.toggle("visible", S.feedPaused);
        }, 250);
      }
    });
    stage.addEventListener("wheel", e => {
      const now = Date.now();
      if (now - wheelLock < 420 || Math.abs(e.deltaY) < 18) return;
      wheelLock = now;
      switchClip(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });

    // Ambient danmaku streamer
    let dmCursor = 0;
    setInterval(() => {
      if (!S.feedDanmakuOn || S.activeView !== "feed" || S.feedPaused) return;
      const clip = getCurrentClip();
      if (!clip.comments.length) return;
      const c = clip.comments[dmCursor % clip.comments.length];
      dmCursor++;
      launchDanmaku(c.text, false);
    }, 2400);
  }

  function loop(now) {
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;
    if (S.activeView === "feed") {
      if (!feedCanvas.width) resizeCanvas();
      if (!S.feedPaused) animTime += dt;
      const w = feedCanvas.clientWidth;
      const h = feedCanvas.clientHeight;
      if (w && h) {
        drawClipScene(ctx, w, h, getCurrentClip(), animTime, S.beatPulse);
        const pct = ((animTime % 10) / 10) * 100;
        document.getElementById("feedProgressFill").style.width = pct.toFixed(1) + "%";
      }
    }
    requestAnimationFrame(loop);
  }

  window.FeedView = {
    resize: resizeCanvas,
    renderMeta,
    getCurrentClip,
    snapshotFeedCanvas,
    switchClip,
    spawnHeartBurst,
    launchDanmaku
  };

  window.addEventListener("resize", resizeCanvas);
  bindFeedEvents();
  resizeCanvas();
  renderMeta();
  requestAnimationFrame(loop);
})();
