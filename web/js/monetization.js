/* TikTof × CutOut — Revenue, License Key Activation, 40% Affiliate Attribution & Conversion Telemetry */
(function (global) {
  "use strict";

  const STORAGE_KEY = "tiktof_license_v1";
  const AFF_KEY = "tiktof_aff_handle";

  const PLANS = {
    pro_monthly: {
      id: "pro_monthly",
      name: "Creator Pro (Monthly)",
      tier: "pro",
      gbp: 7.99,
      usd: 9.99,
      cadence: "/mo",
      badge: "vs CapCut £21.99/mo"
    },
    founder_lifetime: {
      id: "founder_lifetime",
      name: "Founder Lifetime Pass",
      tier: "pro",
      gbp: 39,
      usd: 49,
      cadence: " once",
      badge: "Save £224/yr · Most Popular"
    },
    agency_whitelabel: {
      id: "agency_whitelabel",
      name: "Agency White-Label (25 Creators)",
      tier: "agency",
      gbp: 149,
      usd: 189,
      cadence: " once",
      badge: "25 /@handle Drops + Commercial"
    },
    brand_sprint: {
      id: "brand_sprint",
      name: "Turnkey Brand / Label Campaign Sprint",
      tier: "agency",
      gbp: 950,
      usd: 1190,
      cadence: " turnkey",
      badge: "Done-For-You in 72h"
    }
  };

  function captureAffiliate() {
    try {
      const sp = new URLSearchParams(location.search || "");
      const hp = new URLSearchParams((location.hash || "").replace(/^#/, ""));
      const pathMatch = (location.pathname || "").match(/^\/(@[a-zA-Z0-9._-]{1,28})\/?$/);
      const raw = sp.get("ref") || hp.get("ref") || sp.get("aff") || (pathMatch ? pathMatch[1] : "");
      if (raw) {
        const clean = raw.trim().replace(/[^@a-zA-Z0-9._-]/g, "").slice(0, 28);
        if (clean) {
          const handle = clean.startsWith("@") ? clean : "@" + clean;
          localStorage.setItem(AFF_KEY, handle);
          return handle;
        }
      }
      return localStorage.getItem(AFF_KEY) || "";
    } catch (e) {
      return "";
    }
  }

  function getAffiliate() {
    try { return localStorage.getItem(AFF_KEY) || ""; } catch (e) { return ""; }
  }

  function getLicense() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && obj.key && obj.tier) return obj;
    } catch (e) {}
    return null;
  }

  function isPro() {
    const lic = getLicense();
    return Boolean(lic && (lic.tier === "pro" || lic.tier === "agency"));
  }

  function isAgency() {
    const lic = getLicense();
    return Boolean(lic && lic.tier === "agency");
  }

  function apiOrigin() {
    if (location.protocol === "http:" || location.protocol === "https:") {
      if (location.hostname !== "htmlpreview.github.io") return location.origin;
    }
    return "https://tiktof-cutout-studio-mtswtr2d5a-ue.a.run.app";
  }

  function track(eventName, meta) {
    try {
      const payload = JSON.stringify({
        event: String(eventName || "view").slice(0, 40),
        path: location.pathname || "/",
        affiliate: getAffiliate(),
        tier: isAgency() ? "agency" : (isPro() ? "pro" : "free"),
        meta: meta || {}
      });
      const url = apiOrigin() + "/api/events";
      if (navigator.sendBeacon) {
        navigator.sendBeacon(url, new Blob([payload], { type: "application/json" }));
      } else {
        fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => {});
      }
    } catch (e) {}
  }

  async function verifyKey(keyStr) {
    const key = String(keyStr || "").trim().toUpperCase();
    if (!key) return { ok: false, error: "Enter a license key" };
    try {
      const res = await fetch(apiOrigin() + "/api/licenses/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key })
      });
      const data = await res.json();
      if (data && data.ok && data.license) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data.license));
        track("license_activated", { tier: data.license.tier, plan: data.license.plan });
        dispatchTierUpdate();
        return { ok: true, license: data.license };
      }
      return { ok: false, error: (data && data.error) || "Invalid license key" };
    } catch (e) {
      return { ok: false, error: "Could not reach license server — try again online." };
    }
  }

  function clearLicense() {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    dispatchTierUpdate();
  }

  async function startCheckout(planId, opts) {
    const plan = PLANS[planId] || PLANS.founder_lifetime;
    const o = opts || {};
    track("checkout_click", { planId: plan.id, currency: o.currency || "GBP" });
    const res = await fetch(apiOrigin() + "/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        planId: plan.id,
        currency: o.currency || "GBP",
        email: o.email || "",
        handle: o.handle || "",
        affiliate: getAffiliate()
      })
    });
    const data = await res.json();
    if (data && data.checkoutUrl) {
      window.location.href = data.checkoutUrl;
      return data;
    }
    return data;
  }

  function dispatchTierUpdate() {
    try {
      window.dispatchEvent(new CustomEvent("tiktof:tierchange", { detail: { license: getLicense(), isPro: isPro(), isAgency: isAgency() } }));
    } catch (e) {}
  }

  function ensureUpgradeModal() {
    let modal = document.getElementById("tiktofUpgradeModal");
    if (modal) return modal;
    modal = document.createElement("div");
    modal.id = "tiktofUpgradeModal";
    modal.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(7,9,12,0.82);backdrop-filter:blur(8px);display:none;align-items:center;justify-content:center;padding:16px;";
    modal.innerHTML = `
      <div style="width:min(100%,460px);background:#13171e;border:1px solid rgba(255,90,54,0.45);border-radius:20px;padding:22px;color:#f3f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;box-shadow:0 24px 60px rgba(0,0,0,0.6);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span style="font-family:ui-monospace,monospace;font-size:11px;font-weight:800;color:#14d9b5;background:rgba(20,217,181,0.14);border:1px solid rgba(20,217,181,0.4);padding:3px 9px;border-radius:999px;">FOUNDER PASS · BEAT CAPCUT £263/YR</span>
          <button type="button" id="ttUpClose" style="background:none;border:1px solid rgba(243,244,246,0.2);color:#f3f4f6;border-radius:8px;padding:4px 9px;cursor:pointer;font-weight:800;">✕</button>
        </div>
        <h3 id="ttUpTitle" style="margin:0 0 6px;font-size:20px;letter-spacing:-0.02em;">Unlock Founder Pro — £39 Once</h3>
        <p id="ttUpDesc" style="margin:0 0 14px;font-size:13px;color:#9ca3af;line-height:1.5;">CapCut Pro costs £21.99/mo (£263.88/yr). Unlock unlimited custom CUT-codes, full 8-stem WAV SFX pack, raw GLSL shaders, 4K export &amp; 40% creator affiliate payouts forever.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
          <a href="${apiOrigin()}/pricing" style="flex:1;text-align:center;background:#ff5a36;color:#0b0d10;font-weight:900;font-size:13px;padding:12px 14px;border-radius:12px;text-decoration:none;">⚡ Get Founder Pass (£39)</a>
          <a href="${apiOrigin()}/agency" style="text-align:center;background:#1b212b;color:#f3f4f6;border:1px solid rgba(243,244,246,0.22);font-weight:800;font-size:13px;padding:12px 14px;border-radius:12px;text-decoration:none;">Agency (£149)</a>
        </div>
        <div style="border-top:1px solid rgba(243,244,246,0.12);padding-top:12px;">
          <div style="font-family:ui-monospace,monospace;font-size:10px;color:#9ca3af;margin-bottom:6px;">ALREADY HAVE A LICENSE KEY?</div>
          <div style="display:flex;gap:6px;">
            <input id="ttLicInp" placeholder="TIKTOF-PRO-XXXX-XXXX-XXXX" style="flex:1;background:#0b0d10;border:1px solid rgba(243,244,246,0.22);color:#f3f4f6;border-radius:10px;padding:9px 10px;font-family:ui-monospace,monospace;font-size:12px;" />
            <button type="button" id="ttLicBtn" style="background:#14d9b5;color:#0b0d10;border:none;border-radius:10px;padding:9px 12px;font-weight:900;font-size:12px;cursor:pointer;">Unlock</button>
          </div>
          <div id="ttLicMsg" style="font-size:12px;margin-top:6px;color:#f5b942;min-height:16px;"></div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    modal.querySelector("#ttUpClose").addEventListener("click", () => { modal.style.display = "none"; });
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.style.display = "none"; });
    modal.querySelector("#ttLicBtn").addEventListener("click", async () => {
      const inp = modal.querySelector("#ttLicInp");
      const msg = modal.querySelector("#ttLicMsg");
      msg.textContent = "Verifying cryptographic signature...";
      const res = await verifyKey(inp.value);
      if (res.ok) {
        msg.style.color = "#14d9b5";
        msg.textContent = `✓ Unlocked ${res.license.tier.toUpperCase()} (${res.license.email || res.license.plan})!`;
        setTimeout(() => { modal.style.display = "none"; }, 900);
      } else {
        msg.style.color = "#ff5a36";
        msg.textContent = res.error;
      }
    });
    return modal;
  }

  function openUpgradeModal(featureLabel) {
    const modal = ensureUpgradeModal();
    if (featureLabel) {
      modal.querySelector("#ttUpTitle").textContent = `Unlock ${featureLabel} — £39 Once`;
    }
    modal.style.display = "flex";
    track("upgrade_modal_open", { feature: featureLabel || "general" });
  }

  captureAffiliate();

  global.TikTofRevenue = {
    PLANS,
    getAffiliate,
    getLicense,
    isPro,
    isAgency,
    verifyKey,
    clearLicense,
    startCheckout,
    track,
    openUpgradeModal
  };
})(window);
