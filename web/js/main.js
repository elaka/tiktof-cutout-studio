(function () {
  "use strict";

  const S = window.StudioState;

  const isAndroid = typeof window.AndroidBridge !== "undefined";
  if (isAndroid) {
    document.documentElement.classList.add("is-android");
  }

  function downloadDataUrl(dataUrl, fileName, mimeType) {
    if (isAndroid && typeof window.AndroidBridge.saveBase64File === "function") {
      window.AndroidBridge.saveBase64File(dataUrl, fileName, mimeType || "application/octet-stream");
      return;
    }
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function downloadBlob(blob, fileName, mimeType) {
    if (isAndroid && typeof window.AndroidBridge.saveBase64File === "function") {
      const reader = new FileReader();
      reader.onloadend = () => {
        window.AndroidBridge.saveBase64File(String(reader.result || ""), fileName, mimeType || blob.type);
      };
      reader.readAsDataURL(blob);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  window.StudioIO = { downloadDataUrl, downloadBlob, isAndroid };

  function go(viewId) {
    S.activeView = viewId;
    if (window.BeatAudio && typeof window.BeatAudio.playUiClick === "function") window.BeatAudio.playUiClick();
    document.querySelectorAll(".view-panel").forEach(p => {
      p.classList.toggle("active", p.id === "view-" + viewId);
    });
    document.querySelectorAll(".bottom-nav .nav-btn").forEach(b => {
      b.classList.toggle("active", b.dataset.view === viewId);
    });
    if (viewId === "feed" && window.FeedView) window.FeedView.resize();
    if (viewId === "cutout" && window.CutoutStudio) {
      window.CutoutStudio.renderStage();
      window.CutoutStudio.renderDock();
    }
    if (viewId === "timeline" && window.TimelineStudio) {
      window.TimelineStudio.renderTracksUI();
      window.TimelineStudio.renderDock();
    }
    if (viewId === "arcade" && window.ArcadeGame) window.ArcadeGame.resize();
  }

  function openSkillsSheet() {
    const body = document.getElementById("skillsSheetBody");
    body.innerHTML = "";
    S.skills.forEach(sk => {
      const card = document.createElement("div");
      card.className = "skill-card";
      card.innerHTML = `
        <div class="skill-card-top">
          <strong>#${String(sk.id).padStart(2, "0")} · ${sk.title}</strong>
          <button type="button" class="chip-btn primary">Try</button>
        </div>
        <div class="skill-repo">Inspired by github.com/${sk.repo}</div>
        <div class="mini-note">${sk.summary}</div>
      `;
      card.querySelector("button").addEventListener("click", () => {
        document.getElementById("skillsSheet").classList.remove("open");
        go(sk.view);
      });
      body.appendChild(card);
    });
    document.getElementById("skillsSheet").classList.add("open");
  }

  function populateDesktopQuickList() {
    const list = document.getElementById("desktopSkillList");
    if (!list) return;
    list.innerHTML = "";
    S.skills.forEach(sk => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "side-skill-btn";
      btn.innerHTML = `<span class="side-skill-num">#${String(sk.id).padStart(2, "0")}</span><span class="side-skill-name">${sk.title}</span><span style="color:var(--teal);font-size:11px;">→</span>`;
      btn.addEventListener("click", () => go(sk.view));
      list.appendChild(btn);
    });
  }

  // Handle photo/video imports cleanly
  document.getElementById("globalMediaInput").addEventListener("change", e => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (file.type.startsWith("image/")) {
        const img = new Image();
        img.onload = () => {
          const maxSide = 420;
          const ratio = Math.min(maxSide / img.width, maxSide / img.height, 1);
          const c = document.createElement("canvas");
          c.width = Math.max(16, Math.round(img.width * ratio));
          c.height = Math.max(16, Math.round(img.height * ratio));
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);

          if (window.__uploadTarget === "feed") {
            S.clips.unshift({
              id: S.uid("upload"),
              author: "@you_upload",
              avatar: "U",
              badge: "IMPORT",
              caption: file.name + " · Imported into TikTof Feed — tap Remix to CutOut!",
              audio: "Original Studio Track",
              beatPreset: S.beatPreset,
              snapshotDataUrl: c.toDataURL("image/png"),
              likes: 1,
              liked: false,
              followed: true,
              isRemix: true,
              comments: [{ user: "@studio_bot", text: "Tap Remix to auto-cut the background!" }]
            });
            S.feedIndex = 0;
            if (window.FeedView) window.FeedView.renderMeta();
            go("feed");
            S.toast("Imported photo into Feed!");
          } else if (window.CutoutStudio) {
            if (window.__uploadTarget === "cutout-replace") {
              window.CutoutStudio.replaceWithCanvas(c, file.name.slice(0, 18));
              S.toast("Cleared previous edits · New image loaded!");
            } else {
              window.CutoutStudio.addLayerFromCanvas(c, file.name.slice(0, 18));
              S.toast("Added photo layer — tap Auto Cut!");
            }
            window.CutoutStudio.setActiveTab("matte");
            go("cutout");
          }
        };
        img.src = dataUrl;
      } else {
        S.toast("Loaded video: " + file.name + " (snapshot frame mode active)");
      }
    };
    reader.readAsDataURL(file);
  });

  // Bind navigation & modals
  document.querySelectorAll(".bottom-nav .nav-btn").forEach(btn => {
    btn.addEventListener("click", () => go(btn.dataset.view));
  });
  document.getElementById("btnOpenSkillsTop").addEventListener("click", openSkillsSheet);
  const deskBtn = document.getElementById("btnOpenSkillsDesktop");
  if (deskBtn) deskBtn.addEventListener("click", openSkillsSheet);

  document.querySelectorAll("[data-close-sheet]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.dataset.closeSheet).classList.remove("open");
    });
  });
  document.querySelectorAll(".sheet-backdrop").forEach(bg => {
    bg.addEventListener("click", e => {
      if (e.target === bg) bg.classList.remove("open");
    });
  });

  // Android hardware back button hook
  window.onStudioBack = function () {
    const openSheet = document.querySelector(".sheet-backdrop.open");
    if (openSheet) {
      openSheet.classList.remove("open");
      return true;
    }
    if (S.activeView !== "feed") {
      go("feed");
      return true;
    }
    return false;
  };

  // Runtime info in AI Studio panel
  const infoEl = document.getElementById("aiDeviceInfo");
  if (infoEl) {
    if (isAndroid && typeof window.AndroidBridge.getAppInfo === "function") {
      infoEl.textContent = "Native Android App · " + window.AndroidBridge.getAppInfo();
    } else {
      infoEl.textContent = "Running in Web / PWA / Google AI Studio mode · Signed Android APK v258.0.0 (20 Skills · MediaPipe Neural AR + DSP Velocity + WebCodecs HD MP4).";
    }
  }

  // Register Service Worker only on HTTP/HTTPS (never inside file:// Android WebView)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.protocol === "http:")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  populateDesktopQuickList();
  window.StudioNav = { go, openSkillsSheet };
})();
