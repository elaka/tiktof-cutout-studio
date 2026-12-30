"use strict";

const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? "0.0.0.0" : "127.0.0.1";
const LICENSE_SECRET = process.env.LICENSE_SIGNING_SECRET || "tiktof-cutout-studio-founder-hmac-v1-2026";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".apk": "application/vnd.android.package-archive",
  ".jar": "application/java-archive",
  ".zip": "application/zip",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".wasm": "application/wasm",
  ".mp4": "video/mp4",
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg"
};

const ALLOWED_ROOT_FILES = new Set([
  "index.html",
  "suite.html",
  "pricing.html",
  "agency.html",
  "affiliates.html",
  "gtm.html",
  "TikTof-CutOut-Studio.apk"
]);

const ALLOWED_PREFIXES = [
  "/web/",
  "/assets/",
  "/fastlane/",
  "/fdroid/",
  "/distribution/",
  "/dist/"
];

const SUITE_ROUTES = new Set([
  "/showcase",
  "/trends",
  "/templates",
  "/shaders",
  "/sfx",
  "/kinetic",
  "/hooks",
  "/director",
  "/kit"
]);

const PLANS = {
  pro_monthly: { id: "pro_monthly", name: "Creator Pro Monthly", tier: "pro", gbp: 7.99, usd: 9.99, mode: "subscription", envLink: "CHECKOUT_URL_PRO" },
  founder_lifetime: { id: "founder_lifetime", name: "Founder Lifetime Pass", tier: "pro", gbp: 39, usd: 49, mode: "payment", envLink: "CHECKOUT_URL_LIFETIME" },
  agency_whitelabel: { id: "agency_whitelabel", name: "Agency White-Label (25 Creators)", tier: "agency", gbp: 149, usd: 189, mode: "payment", envLink: "CHECKOUT_URL_AGENCY" },
  brand_sprint: { id: "brand_sprint", name: "Turnkey Brand / Label Sprint", tier: "agency", gbp: 950, usd: 1190, mode: "payment", envLink: "CHECKOUT_URL_SPRINT" }
};

const LIVE_TEMPLATES = new Map([
  ["CUT-ANIME", { code: "CUT-ANIME", name: "Anime Freeze-Frame Aura", bpm: 132, shader: "anime_pop", sfx: "anime_impact", creatorHandle: "@kaizen_drift" }],
  ["CUT-DROP1", { code: "CUT-DROP1", name: "Beat-Drop Velocity Slam", bpm: 140, shader: "zoom_burn", sfx: "riser_drop_combo", creatorHandle: "@velo_cuts" }],
  ["CUT-HORMO", { code: "CUT-HORMO", name: "Hormozi Street Hook", bpm: 118, shader: "whip_pan", sfx: "shutter_slam", creatorHandle: "@story_lab" }],
  ["CUT-FLIP3", { code: "CUT-FLIP3", name: "3-Second Upside-Down Flip", bpm: 128, shader: "rgb_split", sfx: "glitch_zap", creatorHandle: "@hook_director" }],
  ["CUT-MICRO", { code: "CUT-MICRO", name: "90s AI Micro-Drama Split", bpm: 108, shader: "vhs_glitch", sfx: "vinyl_rewind", creatorHandle: "@retro90s_ai" }],
  ["CUT-LIQUD", { code: "CUT-LIQUD", name: "Liquid Warp Transition", bpm: 126, shader: "liquid_wave", sfx: "whoosh_riser", creatorHandle: "@shader_witch" }],
  ["CUT-CLONE", { code: "CUT-CLONE", name: "Thermal Clone Trio", bpm: 136, shader: "thermal_aura", sfx: "sub_808_drop", creatorHandle: "@cutout_king" }],
  ["CUT-TOKYO", { code: "CUT-TOKYO", name: "Kaleido Night Drift", bpm: 144, shader: "kaleido_pulse", sfx: "cash_ping", creatorHandle: "@shibuya_edit" }]
]);

const REVENUE_LEDGER = {
  orders: [],
  leads: [],
  licenses: new Map(),
  events: []
};

function signLicenseBody(body) {
  return crypto.createHmac("sha256", LICENSE_SECRET).update(body).digest("hex").slice(0, 8).toUpperCase();
}

function issueSignedLicense(planId, email) {
  const plan = PLANS[planId] || PLANS.founder_lifetime;
  const tierCode = plan.tier === "agency" ? "AGENCY" : "PRO";
  const r1 = crypto.randomBytes(2).toString("hex").toUpperCase();
  const r2 = crypto.randomBytes(2).toString("hex").toUpperCase();
  const body = `${tierCode}-${r1}-${r2}`;
  const sig = signLicenseBody(body);
  const key = `TIKTOF-${body}-${sig}`;
  const record = {
    key,
    tier: plan.tier,
    plan: plan.id,
    planName: plan.name,
    amountGbp: plan.gbp,
    email: String(email || "buyer@tiktof.app").slice(0, 80),
    issuedAt: new Date().toISOString()
  };
  REVENUE_LEDGER.licenses.set(key, record);
  return record;
}

function verifySignedLicense(rawKey) {
  const key = String(rawKey || "").trim().toUpperCase();
  if (REVENUE_LEDGER.licenses.has(key)) {
    return Object.assign({ verified: true }, REVENUE_LEDGER.licenses.get(key));
  }
  const m = key.match(/^TIKTOF-(PRO|AGENCY)-([0-9A-F]{4})-([0-9A-F]{4})-([0-9A-F]{8})$/);
  if (!m) return null;
  const body = `${m[1]}-${m[2]}-${m[3]}`;
  const expected = signLicenseBody(body);
  const ok = crypto.timingSafeEqual(Buffer.from(m[4]), Buffer.from(expected));
  if (!ok) return null;
  return {
    key,
    tier: m[1] === "AGENCY" ? "agency" : "pro",
    plan: m[1] === "AGENCY" ? "agency_whitelabel" : "founder_lifetime",
    verified: true
  };
}

function createStripeCheckoutSession(plan, currency, email, handle, affiliate, origin) {
  return new Promise((resolve, reject) => {
    const sk = process.env.STRIPE_SECRET_KEY;
    if (!sk) return resolve(null);
    const curr = currency === "USD" ? "usd" : "gbp";
    const unitAmount = Math.round((curr === "usd" ? plan.usd : plan.gbp) * 100);
    const params = new URLSearchParams();
    params.set("mode", plan.mode === "subscription" ? "subscription" : "payment");
    params.set("success_url", `${origin}/pricing?paid=1&plan=${encodeURIComponent(plan.id)}`);
    params.set("cancel_url", `${origin}/pricing?cancelled=1`);
    if (email) params.set("customer_email", email);
    if (affiliate) params.set("client_reference_id", affiliate);
    params.set("line_items[0][quantity]", "1");
    params.set("line_items[0][price_data][currency]", curr);
    params.set("line_items[0][price_data][unit_amount]", String(unitAmount));
    params.set("line_items[0][price_data][product_data][name]", `TikTof × CutOut — ${plan.name}`);
    if (plan.mode === "subscription") {
      params.set("line_items[0][price_data][recurring][interval]", "month");
    }
    params.set("metadata[planId]", plan.id);
    params.set("metadata[handle]", handle || "");
    params.set("metadata[affiliate]", affiliate || "");

    const payload = params.toString();
    const req = https.request({
      hostname: "api.stripe.com",
      path: "/v1/checkout/sessions",
      method: "POST",
      headers: {
        Authorization: `Bearer ${sk}`,
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(payload)
      }
    }, (res) => {
      let body = "";
      res.on("data", (c) => { body += c; });
      res.on("end", () => {
        try {
          const parsed = JSON.parse(body);
          if (res.statusCode >= 200 && res.statusCode < 300 && parsed.url) resolve(parsed);
          else resolve(null);
        } catch { resolve(null); }
      });
    });
    req.on("error", () => resolve(null));
    req.write(payload);
    req.end();
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getOrigin(req) {
  const proto = (req.headers["x-forwarded-proto"] || "http").split(",")[0].trim();
  const host = (req.headers["x-forwarded-host"] || req.headers.host || `localhost:${PORT}`).split(",")[0].trim();
  return `${proto}://${host}`;
}

function renderDynamicOgSvg(kicker, headline, subline, codeBadge) {
  const k = escapeHtml(kicker);
  const h = escapeHtml(headline);
  const s = escapeHtml(subline);
  const c = escapeHtml(codeBadge);
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <radialGradient id="glow" cx="78%" cy="32%" r="60%">
      <stop offset="0%" stop-color="#ff5a36" stop-opacity="0.34"/>
      <stop offset="55%" stop-color="#14d9b5" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#0b0d10" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#0b0d10"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <rect x="44" y="44" width="1112" height="542" rx="28" fill="#13171e" stroke="rgba(243,244,246,0.18)" stroke-width="2"/>
  <rect x="86" y="92" width="460" height="44" rx="22" fill="rgba(20,217,181,0.16)" stroke="#14d9b5" stroke-width="2"/>
  <text x="316" y="121" text-anchor="middle" fill="#14d9b5" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="19" font-weight="800">${k}</text>
  <text x="86" y="256" fill="#f3f4f6" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif" font-size="58" font-weight="900">${h}</text>
  <text x="86" y="324" fill="#9ca3af" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif" font-size="28" font-weight="600">${s}</text>
  <rect x="86" y="405" width="440" height="114" rx="20" fill="#0b0d10" stroke="#ff5a36" stroke-width="3"/>
  <text x="116" y="446" fill="#ff5a36" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="18" font-weight="800">159 KB STUDIO · ZERO WATERMARK</text>
  <text x="116" y="496" fill="#ffffff" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="36" font-weight="900">${c}</text>
  <rect x="560" y="405" width="550" height="114" rx="20" fill="rgba(245,185,66,0.12)" stroke="#f5b942" stroke-width="2"/>
  <text x="590" y="452" fill="#f5b942" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif" font-size="25" font-weight="800">WebGL2 Shaders · WAV SFX · Hook Grader</text>
  <text x="590" y="494" fill="#f3f4f6" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="19" font-weight="700">BEAT CAPCUT PRO £263/YR · £39 ONCE</text>
</svg>`;
}

function renderCreatorDropPage(req, handleRaw) {
  const origin = getOrigin(req);
  const clean = handleRaw.replace(/[^@a-zA-Z0-9._-]/g, "").slice(0, 28);
  const handle = clean.startsWith("@") ? clean : "@" + clean;
  const safeH = escapeHtml(handle);
  const ogImg = `${origin}/og/${encodeURIComponent(handle)}.svg`;
  const studioUrl = `${origin}/web/?ref=${encodeURIComponent(handle)}`;
  const apkUrl = `${origin}/TikTof-CutOut-Studio.apk`;
  const suiteUrl = `${origin}/showcase`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeH} VIP Drop · TikTof × CutOut AI Studio</title>
  <meta name="description" content="Unlocked by ${safeH}: steal their exact TikTok beat-drop cutout rigs, WebGL2 shaders, procedural WAV SFX, and free 159 KB Android APK." />
  <meta name="theme-color" content="#0b0d10" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${safeH} invited you · VIP CutOut Director Drop" />
  <meta property="og:description" content="Tap to unlock ${safeH}'s CutOut rigs (+40 VIP XP): 1-tap Neural AR, WebGL2 shaders, 159 KB signed APK & instant browser studio." />
  <meta property="og:image" content="${ogImg}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${safeH} VIP Creator Drop · TikTof × CutOut" />
  <meta name="twitter:image" content="${ogImg}" />
  <link rel="icon" type="image/png" href="/web/icons/icon-192.png" />
  <style>
    :root { --bg:#0b0d10; --surface:#13171e; --surface2:#1b212b; --border:rgba(243,244,246,.14); --text:#f3f4f6; --muted:#9ca3af; --coral:#ff5a36; --teal:#14d9b5; --amber:#f5b942; --mono:ui-monospace,SFMono-Regular,Menlo,monospace; --sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; }
    * { box-sizing:border-box; }
    body { margin:0; background:var(--bg); color:var(--text); font-family:var(--sans); line-height:1.5; }
    .iab { display:none; background:#1c120f; border-bottom:2px solid var(--coral); padding:12px 16px; }
    .iab.show { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; }
    .wrap { max-width:920px; margin:0 auto; padding:28px 18px 64px; }
    .drop-hero { background:var(--surface); border:1px solid rgba(255,90,54,.45); border-radius:22px; padding:28px; display:grid; grid-template-columns:1.3fr 0.7fr; gap:22px; align-items:center; }
    @media (max-width:740px){ .drop-hero { grid-template-columns:1fr; } }
    .pill { display:inline-block; font-family:var(--mono); font-size:11px; font-weight:800; color:var(--teal); background:rgba(20,217,181,.14); border:1px solid rgba(20,217,181,.4); padding:4px 11px; border-radius:999px; margin-bottom:12px; }
    h1 { margin:0 0 10px; font-size:clamp(26px,4.2vw,42px); letter-spacing:-0.03em; line-height:1.08; }
    .lead { margin:0 0 18px; color:var(--muted); font-size:15px; }
    .cta { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
    @media (max-width:520px){ .cta { grid-template-columns:1fr; } }
    .btn { display:flex; align-items:center; justify-content:space-between; padding:13px 15px; border-radius:12px; font-weight:800; font-size:13px; text-decoration:none; border:1px solid var(--border); color:var(--text); background:var(--surface2); }
    .btn-coral { background:var(--coral); color:#0b0d10; border-color:transparent; }
    .btn-teal { background:var(--teal); color:#0b0d10; border-color:transparent; }
    .qr-card { background:#0b0d10; border:1px solid var(--border); border-radius:16px; padding:16px; text-align:center; }
    .qr-box { background:#fff; padding:10px; border-radius:12px; display:inline-block; line-height:0; }
    .packs { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin-top:20px; }
    @media (max-width:740px){ .packs { grid-template-columns:1fr; } }
    .pack { background:var(--surface); border:1px solid var(--border); border-radius:14px; padding:16px; }
    .pack h3 { margin:6px 0; font-size:15px; }
    .pack p { margin:0 0 12px; font-size:12px; color:var(--muted); }
    .code { font-family:var(--mono); font-size:11px; color:var(--amber); font-weight:800; }
  </style>
</head>
<body>
  <div class="iab" id="iabBar">
    <span style="font-size:13px;"><strong style="color:var(--coral);">Opened in TikTok Browser?</strong> Tap to break out to Chrome/Safari for 1-tap APK install.</span>
    <a class="btn btn-coral" id="iabEsc" href="#" style="padding:8px 14px;">↗ Open in Real Browser</a>
  </div>
  <div class="wrap">
    <section class="drop-hero">
      <div>
        <span class="pill">🎁 CO-BRANDED CREATOR DROP · +40 VIP XP UNLOCKED</span>
        <h1>${safeH}'s Official CutOut Director Pack.</h1>
        <p class="lead">Tap below to inherit ${safeH}'s exact viral beat-drop velocity rigs, WebGL2 shaders, procedural WAV hit stems, and zero-watermark studio — free in your browser or as a 159 KB Android APK.</p>
        <div class="cta">
          <a class="btn btn-coral" href="${apkUrl}"><span>⬇ Get 159 KB Signed APK</span><span style="font-family:var(--mono);font-size:11px;">Android</span></a>
          <a class="btn btn-teal" href="${studioUrl}"><span>▶ Launch ${safeH} Studio</span><span style="font-family:var(--mono);font-size:11px;">Instant</span></a>
          <a class="btn" href="${suiteUrl}"><span>🎬 10-Engine Director Suite</span><span style="font-family:var(--mono);font-size:11px;">Live</span></a>
          <a class="btn" href="/pricing"><span>⚡ Founder Pass (£39 Once)</span><span style="font-family:var(--mono);font-size:11px;">Beat CapCut</span></a>
        </div>
      </div>
      <aside class="qr-card">
        <div class="qr-box" id="dropQr"></div>
        <div style="margin-top:10px;font-family:var(--mono);font-size:11px;color:var(--teal);">SCAN ON PHONE · ${safeH}</div>
        <div style="font-size:11px;color:var(--muted);margin-top:4px;">Direct signed APK + VIP Pack</div>
      </aside>
    </section>

    <section class="packs">
      <div class="pack">
        <span class="code">CODE: CUT-ANIME · 132 BPM</span>
        <h3>Anime Freeze-Frame Aura</h3>
        <p>0.25s inverted flash pattern interrupt + halftone GPU outline + anime impact slam.</p>
        <a class="btn btn-teal" style="padding:9px 12px;" href="/web/?t=CUT-ANIME&ref=${encodeURIComponent(handle)}">▶ Load Rig in 1 Tap</a>
      </div>
      <div class="pack">
        <span class="code">CODE: CUT-DROP1 · 140 BPM</span>
        <h3>Beat-Drop Velocity Slam</h3>
        <p>1.4s riser → 100ms tension silence → 808 sub drop + zoom burn flash.</p>
        <a class="btn btn-teal" style="padding:9px 12px;" href="/web/?t=CUT-DROP1&ref=${encodeURIComponent(handle)}">▶ Load Rig in 1 Tap</a>
      </div>
      <div class="pack">
        <span class="code">CODE: CUT-HORMO · 118 BPM</span>
        <h3>Hormozi Street Hook</h3>
        <p>Proof-first kinetic captions + anamorphic whip-pan + shutter hit punch.</p>
        <a class="btn btn-teal" style="padding:9px 12px;" href="/web/?t=CUT-HORMO&ref=${encodeURIComponent(handle)}">▶ Load Rig in 1 Tap</a>
      </div>
    </section>
  </div>
  <script src="/web/js/qr_share.js"></script>
  <script src="/web/js/monetization.js"></script>
  <script>
    (function(){
      var ua = navigator.userAgent || "";
      if (/musical_ly|trill_|BytedanceWebview|TikTok|Instagram|FBAN|FBAV|; wv\\)/i.test(ua) || location.search.indexOf("iab=tiktok") !== -1) {
        var bar = document.getElementById("iabBar");
        bar.classList.add("show");
        var cur = location.href;
        var esc = document.getElementById("iabEsc");
        if (/iPhone|iPad/i.test(ua)) esc.href = cur.replace(/^https?:\\/\\//i, "x-safari-https://");
        else esc.href = "intent://" + cur.replace(/^https?:\\/\\//i, "") + "#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent(cur) + ";end";
      }
      if (window.QrShare) {
        document.getElementById("dropQr").innerHTML = window.QrShare.renderSvg(${JSON.stringify(apkUrl)}, 176, "#0b0d10", "#ffffff");
      }
      if (window.TikTofRevenue) window.TikTofRevenue.track("creator_drop_visit", { handle: ${JSON.stringify(handle)} });
    })();
  </script>
</body>
</html>`;
}

function renderLandingHtml(req, urlObj) {
  const origin = getOrigin(req);
  let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

  html = html
    .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/elaka\/tiktof-cutout-studio@main\/assets\/og-card\.png/g, `${origin}/assets/og-card.png`)
    .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/elaka\/tiktof-cutout-studio@main\/TikTof-CutOut-Studio\.apk/g, `${origin}/TikTof-CutOut-Studio.apk`)
    .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/elaka\/tiktof-cutout-studio@main\/dist\/google-ai-studio-bundle\.zip/g, `${origin}/dist/google-ai-studio-bundle.zip`)
    .replace(/https:\/\/htmlpreview\.github\.io\/\?https:\/\/raw\.githubusercontent\.com\/elaka\/tiktof-cutout-studio\/main\/web\/index\.html/g, `${origin}/web/`)
    .replace(/https:\/\/htmlpreview\.github\.io\/\?https:\/\/raw\.githubusercontent\.com\/elaka\/tiktof-cutout-studio\/main\/index\.html/g, `${origin}/`)
    .replace(/var url = HUB_BASE \+ "#ref=" \+ encodeURIComponent\(h\);/g, 'var url = HUB_BASE + "@" + encodeURIComponent(h.replace(/^@/, ""));')
    .replace(/var launchHref = WEB_URL \+ "#ref=" \+ encodeURIComponent\(handle\);/g, 'var launchHref = WEB_URL + "?ref=" + encodeURIComponent(handle);');

  const rawRef = (urlObj.searchParams.get("ref") || "").trim().replace(/[^@a-zA-Z0-9._-]/g, "").slice(0, 28);
  if (rawRef) {
    const handle = rawRef.startsWith("@") ? rawRef : `@${rawRef}`;
    const safeHandle = escapeHtml(handle);
    const ogImg = `${origin}/og/${encodeURIComponent(handle)}.svg`;
    const customTitle = `${safeHandle} invited you · TikTof × CutOut AI Studio`;
    const customDesc = `Unlock ${safeHandle}'s VIP CutOut Pack + +40 Starter XP: Neural AR Cutouts, WebGL2 Shaders, CapCut Velocity DSP & HD MP4 Export.`;
    html = html
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${customTitle}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*(" \/>)/, `$1${customTitle}$2`)
      .replace(/(<meta property="og:description" content=")[^"]*(" \/>)/, `$1${customDesc}$2`)
      .replace(/(<meta property="og:image" content=")[^"]*(" \/>)/, `$1${ogImg}$2`)
      .replace(/(<meta name="twitter:title" content=")[^"]*(" \/>)/, `$1${customTitle}$2`)
      .replace(/(<meta name="twitter:description" content=")[^"]*(" \/>)/, `$1${customDesc}$2`)
      .replace(/(<meta name="twitter:image" content=")[^"]*(" \/>)/, `$1${ogImg}$2`);
  }
  return html;
}

function renderAgencyOrDemoHtml(req, pathname) {
  const origin = getOrigin(req);
  let html = fs.readFileSync(path.join(ROOT, "agency.html"), "utf8");
  const m = pathname.match(/^\/demo\/([a-zA-Z0-9_-]+)\/?$/);
  if (m) {
    const slug = m[1];
    const brand = slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const ogImg = `${origin}/og/demo/${encodeURIComponent(slug)}.svg`;
    const title = `${brand} × TikTof CutOut — Private White-Label Demo`;
    html = html
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*(" \/>)/, `$1${escapeHtml(title)}$2`)
      .replace(/(<meta property="og:image" content=")[^"]*(" \/>)/, `$1${ogImg}$2`);
  } else {
    html = html.replace(/(<meta property="og:image" content=")[^"]*(" \/>)/, `$1${origin}/assets/og-card.png$2`);
  }
  return html;
}

function renderSuiteHtml(req, pathname) {
  const origin = getOrigin(req);
  let html = fs.readFileSync(path.join(ROOT, "suite.html"), "utf8");
  if (pathname.startsWith("/t/")) {
    const code = decodeURIComponent(pathname.slice(3)).replace(/[^a-zA-Z0-9_-]/g, "").toUpperCase().slice(0, 16) || "CUT-ANIME";
    const meta = LIVE_TEMPLATES.get(code);
    const title = meta ? `${code} · ${meta.name} — Remix in 3 Seconds` : `Template ${code} — Remix in TikTof × CutOut`;
    const ogImg = `${origin}/og/t/${encodeURIComponent(code)}.svg`;
    html = html
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*(" \/>)/, `$1${escapeHtml(title)}$2`)
      .replace(/(<meta property="og:image" content=")[^"]*(" \/>)/, `$1${ogImg}$2`);
  } else {
    html = html.replace(/(<meta property="og:image" content=")[^"]*(" \/>)/, `$1${origin}/assets/og-card.png$2`);
  }
  return html;
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function readBody(req, limitBytes = 32768) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > limitBytes) {
        req.destroy();
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

function sendFile(req, res, filePath, opts = {}) {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const headers = {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": stat.size,
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": opts.cacheControl || (ext === ".html" || ext === ".json" || ext === ".js" ? "public, max-age=120" : "public, max-age=3600")
    };

    if (ext === ".apk") {
      headers["Content-Disposition"] = `attachment; filename="${path.basename(filePath)}"`;
    }
    if (filePath.endsWith("/web/sw.js")) {
      headers["Service-Worker-Allowed"] = "/";
      headers["Cache-Control"] = "no-cache";
    }

    res.writeHead(200, headers);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    const stream = fs.createReadStream(filePath);
    stream.on("error", () => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
    stream.pipe(res);
  });
}

function sendHtml(req, res, html) {
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Length": Buffer.byteLength(html),
    "Cache-Control": "public, max-age=60",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(req.method === "HEAD" ? undefined : html);
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    });
    res.end();
    return;
  }

  let urlObj;
  try {
    urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  const pathname = decodeURIComponent(urlObj.pathname);

  // ── REVENUE & MONETIZATION APIs ──
  if (pathname === "/api/revenue/summary" && req.method === "GET") {
    const ordersTotal = REVENUE_LEDGER.orders.reduce((acc, o) => acc + (o.amountGbp || 0), 0);
    const leadsTotal = REVENUE_LEDGER.leads.reduce((acc, l) => acc + (l.estimatedValueGbp || 0), 0);
    const licTotal = Array.from(REVENUE_LEDGER.licenses.values()).reduce((acc, l) => acc + (l.amountGbp || 0), 0);
    sendJson(res, 200, {
      ok: true,
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      paymentLinksConfigured: Boolean(process.env.CHECKOUT_URL_LIFETIME || process.env.CHECKOUT_URL_PRO || process.env.CHECKOUT_URL_AGENCY),
      eventCount: REVENUE_LEDGER.events.length,
      ordersCount: REVENUE_LEDGER.orders.length,
      leadsCount: REVENUE_LEDGER.leads.length,
      licensesCount: REVENUE_LEDGER.licenses.size,
      pipelineGbp: Math.round(ordersTotal + leadsTotal + licTotal),
      recentOrders: REVENUE_LEDGER.orders.slice(-10),
      recentLeads: REVENUE_LEDGER.leads.slice(-10),
      recentEvents: REVENUE_LEDGER.events.slice(-20)
    });
    return;
  }

  if (pathname === "/api/events" && req.method === "POST") {
    try {
      const obj = JSON.parse((await readBody(req, 8192)) || "{}");
      REVENUE_LEDGER.events.push({
        event: String(obj.event || "view").slice(0, 40),
        path: String(obj.path || "/").slice(0, 80),
        affiliate: String(obj.affiliate || "").slice(0, 28),
        tier: String(obj.tier || "free").slice(0, 16),
        at: new Date().toISOString()
      });
      if (REVENUE_LEDGER.events.length > 1000) REVENUE_LEDGER.events.shift();
      sendJson(res, 200, { ok: true });
    } catch {
      sendJson(res, 400, { ok: false });
    }
    return;
  }

  if (pathname === "/api/checkout" && req.method === "POST") {
    try {
      const obj = JSON.parse((await readBody(req, 16384)) || "{}");
      const plan = PLANS[obj.planId] || PLANS.founder_lifetime;
      const currency = obj.currency === "USD" ? "USD" : "GBP";
      const email = String(obj.email || "").trim().slice(0, 80);
      const handle = String(obj.handle || "").trim().slice(0, 28);
      const affiliate = String(obj.affiliate || "").trim().slice(0, 28);
      const origin = getOrigin(req);

      // 1. Live Stripe Checkout Session if STRIPE_SECRET_KEY is mounted
      const stripeSession = await createStripeCheckoutSession(plan, currency, email, handle, affiliate, origin);
      if (stripeSession && stripeSession.url) {
        sendJson(res, 200, { ok: true, mode: "stripe", checkoutUrl: stripeSession.url });
        return;
      }

      // 2. Direct Payment Link (Stripe Payment Link / Gumroad / Lemon Squeezy) if configured
      const directLink = process.env[plan.envLink];
      if (directLink) {
        const sep = directLink.includes("?") ? "&" : "?";
        const qs = new URLSearchParams();
        if (email) qs.set("prefilled_email", email);
        if (affiliate) qs.set("client_reference_id", affiliate);
        sendJson(res, 200, { ok: true, mode: "payment_link", checkoutUrl: `${directLink}${sep}${qs.toString()}` });
        return;
      }

      // 3. Instant Order Reservation so zero buyer intent is ever lost
      const orderId = "ORD-" + crypto.randomBytes(3).toString("hex").toUpperCase();
      const amount = currency === "USD" ? plan.usd : plan.gbp;
      const order = {
        orderId,
        planId: plan.id,
        planName: plan.name,
        currency,
        amount,
        amountGbp: plan.gbp,
        amountFormatted: currency === "USD" ? `$${amount}` : `£${amount}`,
        email,
        handle,
        affiliate,
        status: "reserved",
        createdAt: new Date().toISOString()
      };
      REVENUE_LEDGER.orders.push(order);
      if (REVENUE_LEDGER.orders.length > 500) REVENUE_LEDGER.orders.shift();
      sendJson(res, 200, { ok: true, mode: "order_reserved", order });
    } catch {
      sendJson(res, 400, { ok: false, error: "Invalid checkout request" });
    }
    return;
  }

  if (pathname === "/api/webhooks/stripe" && req.method === "POST") {
    try {
      const raw = await readBody(req, 65536);
      const whSecret = process.env.STRIPE_WEBHOOK_SECRET;
      if (whSecret) {
        const sigHeader = String(req.headers["stripe-signature"] || "");
        const parts = Object.fromEntries(sigHeader.split(",").map((kv) => kv.split("=")));
        const expected = crypto.createHmac("sha256", whSecret).update(`${parts.t}.${raw}`).digest("hex");
        if (!parts.v1 || !crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected))) {
          sendJson(res, 400, { ok: false, error: "Invalid webhook signature" });
          return;
        }
      }
      const ev = JSON.parse(raw || "{}");
      if (ev.type === "checkout.session.completed" && ev.data && ev.data.object) {
        const s = ev.data.object;
        const planId = (s.metadata && s.metadata.planId) || "founder_lifetime";
        const email = (s.customer_details && s.customer_details.email) || s.customer_email || "buyer@tiktof.app";
        const lic = issueSignedLicense(planId, email);
        sendJson(res, 200, { ok: true, received: true, issuedKey: lic.key });
        return;
      }
      sendJson(res, 200, { ok: true, received: true });
    } catch {
      sendJson(res, 400, { ok: false });
    }
    return;
  }

  if (pathname === "/api/leads" && req.method === "POST") {
    try {
      const obj = JSON.parse((await readBody(req, 16384)) || "{}");
      const pkg = String(obj.packageId || "agency_whitelabel");
      const est = pkg === "brand_sprint" ? 950 : (pkg === "enterprise_custom" ? 2400 : 149);
      const lead = {
        leadId: "LEAD-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
        company: String(obj.company || "Agency Prospect").slice(0, 80),
        email: String(obj.email || "").slice(0, 80),
        packageId: pkg,
        roster: Number(obj.roster || 25),
        estimatedValueGbp: est,
        notes: String(obj.notes || "").slice(0, 500),
        affiliate: String(obj.affiliate || "").slice(0, 28),
        createdAt: new Date().toISOString()
      };
      REVENUE_LEDGER.leads.push(lead);
      if (REVENUE_LEDGER.leads.length > 500) REVENUE_LEDGER.leads.shift();
      sendJson(res, 200, { ok: true, lead });
    } catch {
      sendJson(res, 400, { ok: false, error: "Invalid lead payload" });
    }
    return;
  }

  if (pathname === "/api/licenses/issue" && req.method === "POST") {
    try {
      const obj = JSON.parse((await readBody(req, 8192)) || "{}");
      const license = issueSignedLicense(obj.planId || "founder_lifetime", obj.email || "founder@tiktof.app");
      sendJson(res, 200, { ok: true, license });
    } catch {
      sendJson(res, 400, { ok: false });
    }
    return;
  }

  if (pathname === "/api/licenses/verify" && req.method === "POST") {
    try {
      const obj = JSON.parse((await readBody(req, 8192)) || "{}");
      const lic = verifySignedLicense(obj.key);
      if (!lic) {
        sendJson(res, 400, { ok: false, error: "Invalid or unrecognized license key" });
        return;
      }
      sendJson(res, 200, { ok: true, license: lic });
    } catch {
      sendJson(res, 400, { ok: false, error: "Invalid request" });
    }
    return;
  }

  // ── TEMPLATE REGISTRY API (/api/templates) ──
  if (pathname === "/api/templates") {
    if (req.method === "GET") {
      const list = Array.from(LIVE_TEMPLATES.values());
      sendJson(res, 200, { count: list.length, templates: list });
      return;
    }
    if (req.method === "POST") {
      try {
        const obj = JSON.parse((await readBody(req, 16384)) || "{}");
        const code = String(obj.code || "").replace(/[^a-zA-Z0-9_-]/g, "").toUpperCase().slice(0, 16);
        if (!code) throw new Error("Missing code");
        const stored = {
          code,
          name: String(obj.name || "Custom Rig").slice(0, 48),
          bpm: Number(obj.bpm || 132),
          shader: String(obj.shader || "liquid_wave").slice(0, 24),
          sfx: String(obj.sfx || "riser_drop_combo").slice(0, 24),
          creatorHandle: String(obj.creatorHandle || "@creator").slice(0, 28),
          payload: String(obj.payload || "").slice(0, 1200)
        };
        if (LIVE_TEMPLATES.size > 500) {
          const firstKey = LIVE_TEMPLATES.keys().next().value;
          LIVE_TEMPLATES.delete(firstKey);
        }
        LIVE_TEMPLATES.set(code, stored);
        sendJson(res, 200, { ok: true, template: stored });
      } catch {
        sendJson(res, 400, { ok: false, error: "Invalid template payload" });
      }
      return;
    }
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  if (pathname === "/healthz") {
    sendJson(res, 200, { ok: true, service: "tiktof-cutout-studio", engines: 10, revenueEngine: true, templates: LIVE_TEMPLATES.size, versionCode: 259 });
    return;
  }

  // ── DYNAMIC SERVER-SIDE OPENGRAPH SVG CARDS ──
  if (pathname.startsWith("/og/@") && pathname.endsWith(".svg")) {
    const handle = pathname.slice(4, -4).replace(/[^@a-zA-Z0-9._-]/g, "").slice(0, 28) || "@creator";
    const svg = renderDynamicOgSvg("CO-BRANDED CREATOR DROP", `${handle}'s VIP CutOut Pack`, "1-Tap Neural AR · WebGL2 Shaders · Beat-Drop Velocity", `${handle} · +40 VIP XP`);
    res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8", "Content-Length": Buffer.byteLength(svg), "Cache-Control": "public, max-age=300" });
    res.end(req.method === "HEAD" ? undefined : svg);
    return;
  }
  if (pathname.startsWith("/og/t/") && pathname.endsWith(".svg")) {
    const code = pathname.slice(6, -4).replace(/[^a-zA-Z0-9_-]/g, "").toUpperCase().slice(0, 16) || "CUT-ANIME";
    const meta = LIVE_TEMPLATES.get(code);
    const title = meta ? meta.name : "Custom Viral Remix Rig";
    const sub = meta ? `${meta.bpm} BPM · ${meta.shader} · Directed by ${meta.creatorHandle}` : "Drop 1 clip · Auto Beat-Sync · Zero Watermark";
    const svg = renderDynamicOgSvg("CAPCUT-KILLER TEMPLATE CODE", title, sub, code);
    res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8", "Content-Length": Buffer.byteLength(svg), "Cache-Control": "public, max-age=300" });
    res.end(req.method === "HEAD" ? undefined : svg);
    return;
  }
  if (pathname.startsWith("/og/demo/") && pathname.endsWith(".svg")) {
    const slug = pathname.slice(9, -4).replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "agency";
    const brand = slug.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const tag = "CUT-" + slug.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 5);
    const svg = renderDynamicOgSvg("WHITE-LABEL AGENCY DEMO", `${brand} × TikTof CutOut`, "25 Co-Branded /@handle Drops · Save £5,100+/yr vs CapCut", tag);
    res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8", "Content-Length": Buffer.byteLength(svg), "Cache-Control": "public, max-age=300" });
    res.end(req.method === "HEAD" ? undefined : svg);
    return;
  }

  // ── MONETIZATION & SALES ROUTES ──
  const trimmedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (trimmedPath === "/pricing") {
    sendFile(req, res, path.join(ROOT, "pricing.html"), { cacheControl: "public, max-age=60" });
    return;
  }
  if (trimmedPath === "/agency" || /^\/demo\/[a-zA-Z0-9_-]{2,48}$/.test(trimmedPath)) {
    sendHtml(req, res, renderAgencyOrDemoHtml(req, trimmedPath));
    return;
  }
  if (trimmedPath === "/affiliates") {
    sendFile(req, res, path.join(ROOT, "affiliates.html"), { cacheControl: "public, max-age=60" });
    return;
  }
  if (trimmedPath === "/gtm" || trimmedPath === "/revenue" || trimmedPath === "/admin") {
    sendFile(req, res, path.join(ROOT, "gtm.html"), { cacheControl: "public, max-age=30" });
    return;
  }

  // Co-Branded Creator Drop Storefronts (/@handle)
  if (/^\/@[a-zA-Z0-9._-]{1,28}\/?$/.test(pathname)) {
    const handle = pathname.replace(/^\/+|\/+$/g, "");
    sendHtml(req, res, renderCreatorDropPage(req, handle));
    return;
  }

  // 10-Engine Director Suite & Template Code Routes
  if (SUITE_ROUTES.has(trimmedPath) || /^\/t\/[a-zA-Z0-9_-]{2,20}$/.test(trimmedPath)) {
    sendHtml(req, res, renderSuiteHtml(req, trimmedPath));
    return;
  }

  if (pathname === "/" || pathname === "/index.html") {
    sendHtml(req, res, renderLandingHtml(req, urlObj));
    return;
  }

  if (pathname === "/download" || pathname === "/apk") {
    sendFile(req, res, path.join(ROOT, "TikTof-CutOut-Studio.apk"), { cacheControl: "public, max-age=300" });
    return;
  }

  if (pathname === "/web" || pathname === "/studio" || pathname === "/studio/") {
    const qs = urlObj.search || "";
    res.writeHead(302, { Location: `/web/${qs}` });
    res.end();
    return;
  }

  if (pathname === "/web/") {
    sendFile(req, res, path.join(ROOT, "web", "index.html"), { cacheControl: "public, max-age=60" });
    return;
  }

  const normalized = path.posix.normalize(pathname);
  if (normalized.includes("..")) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  const rel = normalized.replace(/^\/+/, "");
  const isAllowedRoot = !rel.includes("/") && ALLOWED_ROOT_FILES.has(rel);
  const isAllowedDir = ALLOWED_PREFIXES.some((p) => normalized.startsWith(p));

  if (!isAllowedRoot && !isAllowedDir) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
    return;
  }

  const fullPath = path.join(ROOT, rel);
  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  sendFile(req, res, fullPath);
});

server.listen(PORT, HOST, () => {
  console.log(`TikTof × CutOut AI Studio listening on http://localhost:${PORT}`);
});
