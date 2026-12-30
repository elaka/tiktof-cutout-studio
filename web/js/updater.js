/* Silent In-App Auto-Updater + Creator Referral (?ref=@handle) VIP Unlock Engine */
(function () {
  "use strict";

  const S = window.StudioState;
  const INSTALLED_VERSION_CODE = 259;
  const LATEST_MANIFEST_URLS = [
    "https://cdn.jsdelivr.net/gh/elaka/tiktof-cutout-studio@main/distribution/latest.json",
    "https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/main/distribution/latest.json"
  ];

  // 1. Parse Creator Referral (?ref=@handle or #ref=@handle) for viral social-proof psychology
  function handleCreatorReferral() {
    try {
      const params = new URLSearchParams(window.location.search || "");
      const hashParams = new URLSearchParams((window.location.hash || "").replace(/^#/, ""));
      const ref = (params.get("ref") || hashParams.get("ref") || "").trim().replace(/[^@a-zA-Z0-9._-]/g, "").slice(0, 28);
      if (ref) {
        const handle = ref.startsWith("@") ? ref : "@" + ref;
        S.referredBy = handle;
        try { localStorage.setItem("tiktof_ref_by", handle); } catch (e) {}
        setTimeout(() => {
          if (window.Psychology) window.Psychology.reward("remix", 40, "VIP " + handle);
          S.toast(`🎁 Invited by ${handle} · +40 VIP XP & Pro Seeds Unlocked!`, 3600);
        }, 700);
      }
    } catch (e) {}
  }

  // 2. Check distribution/latest.json silently for newer signed APK
  async function checkForUpdate(manual) {
    for (const url of LATEST_MANIFEST_URLS) {
      try {
        const res = await fetch(url + "?t=" + Math.floor(Date.now() / 60000), { cache: "no-store" });
        if (!res.ok) continue;
        const data = await res.json();
        const remoteCode = Number(data.versionCode || 0);
        if (remoteCode > INSTALLED_VERSION_CODE) {
          showUpdateBanner(data);
          return { updateAvailable: true, data };
        }
        if (manual) {
          S.toast(`✅ Up to date (build ${INSTALLED_VERSION_CODE} · ${data.versionName || "latest"})`);
        }
        return { updateAvailable: false, data };
      } catch (e) {}
    }
    if (manual) S.toast("Offline — cannot reach update server right now");
    return { updateAvailable: false, offline: true };
  }

  function showUpdateBanner(data) {
    const shell = document.getElementById("phoneShell");
    if (!shell || document.getElementById("autoUpdateBanner")) return;
    const bar = document.createElement("div");
    bar.id = "autoUpdateBanner";
    bar.className = "update-banner";
    bar.innerHTML = `
      <span>⬆ Update <strong>${data.versionName || ("build " + data.versionCode)}</strong> ready</span>
      <div class="topbar-actions">
        <button type="button" class="chip-btn primary-teal" id="btnApplyUpdate">Install</button>
        <button type="button" class="chip-btn" id="btnDismissUpdate">✕</button>
      </div>
    `;
    bar.querySelector("#btnApplyUpdate").addEventListener("click", () => {
      const target = data.apkCdnUrl || data.apkRawUrl;
      if (window.TikTokGrowth && target) window.TikTokGrowth.openExternal(target);
      else if (target) window.open(target, "_blank", "noopener");
    });
    bar.querySelector("#btnDismissUpdate").addEventListener("click", () => bar.remove());
    shell.insertBefore(bar, shell.firstChild);
  }

  handleCreatorReferral();
  // Quiet background check 4s after launch (only when online)
  if (typeof navigator !== "undefined" && navigator.onLine !== false) {
    setTimeout(() => { checkForUpdate(false).catch(() => {}); }, 4200);
  }

  window.StudioUpdater = {
    INSTALLED_VERSION_CODE,
    checkForUpdate
  };
})();
