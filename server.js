"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.K_SERVICE ? "0.0.0.0" : "127.0.0.1";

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
  <rect x="86" y="92" width="380" height="44" rx="22" fill="rgba(20,217,181,0.16)" stroke="#14d9b5" stroke-width="2"/>
  <text x="276" y="121" text-anchor="middle" fill="#14d9b5" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="20" font-weight="800">${k}</text>
  <text x="86" y="258" fill="#f3f4f6" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif" font-size="64" font-weight="900">${h}</text>
  <text x="86" y="328" fill="#9ca3af" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif" font-size="30" font-weight="600">${s}</text>
  <rect x="86" y="405" width="440" height="114" rx="20" fill="#0b0d10" stroke="#ff5a36" stroke-width="3"/>
  <text x="116" y="446" fill="#ff5a36" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="18" font-weight="800">VIP DROP · 142 KB SIGNED APK + WEB</text>
  <text x="116" y="496" fill="#ffffff" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="40" font-weight="900">${c}</text>
  <rect x="560" y="405" width="550" height="114" rx="20" fill="rgba(245,185,66,0.12)" stroke="#f5b942" stroke-width="2"/>
  <text x="590" y="452" fill="#f5b942" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif" font-size="26" font-weight="800">Neural AR · WebGL2 Shaders · WAV SFX</text>
  <text x="590" y="494" fill="#f3f4f6" font-family="ui-monospace,SFMono-Regular,Menlo,monospace" font-size="20" font-weight="700">ZERO WATERMARK · 3-SECOND REMIX</text>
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
  <meta name="description" content="Unlocked by ${safeH}: steal their exact TikTok beat-drop cutout rigs, WebGL2 shaders, procedural WAV SFX, and free 142 KB Android APK." />
  <meta name="theme-color" content="#0b0d10" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${safeH} invited you · VIP CutOut Director Drop" />
  <meta property="og:description" content="Tap to unlock ${safeH}'s CutOut rigs (+40 VIP XP): 1-tap Neural AR, WebGL2 shaders, 142 KB signed APK & instant browser studio." />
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
        <p class="lead">Tap below to inherit ${safeH}'s exact viral beat-drop velocity rigs, WebGL2 shaders, procedural WAV hit stems, and zero-watermark studio — free in your browser or as a 142 KB Android APK.</p>
        <div class="cta">
          <a class="btn btn-coral" href="${apkUrl}"><span>⬇ Get 142 KB Signed APK</span><span style="font-family:var(--mono);font-size:11px;">Android</span></a>
          <a class="btn btn-teal" href="${studioUrl}"><span>▶ Launch ${safeH} Studio</span><span style="font-family:var(--mono);font-size:11px;">Instant</span></a>
          <a class="btn" href="${suiteUrl}"><span>🎬 10-Engine Director Suite</span><span style="font-family:var(--mono);font-size:11px;">Live</span></a>
          <a class="btn" href="/kit"><span>🔥 Mint Your Own /@handle</span><span style="font-family:var(--mono);font-size:11px;">Free</span></a>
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
    const customTitle = `${safeHandle} invited you · TikTof × CutOut AI Studio (Free 142 KB APK)`;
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

const server = http.createServer((req, res) => {
  let urlObj;
  try {
    urlObj = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Bad Request");
    return;
  }

  const pathname = decodeURIComponent(urlObj.pathname);

  // Live Template Registry API (/api/templates)
  if (pathname === "/api/templates") {
    if (req.method === "GET") {
      const list = Array.from(LIVE_TEMPLATES.values());
      const body = JSON.stringify({ count: list.length, templates: list });
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Content-Length": Buffer.byteLength(body) });
      res.end(body);
      return;
    }
    if (req.method === "POST") {
      let raw = "";
      req.on("data", (c) => { raw += c; if (raw.length > 16384) req.destroy(); });
      req.on("end", () => {
        try {
          const obj = JSON.parse(raw || "{}");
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
          const body = JSON.stringify({ ok: true, template: stored });
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Content-Length": Buffer.byteLength(body) });
          res.end(body);
        } catch (e) {
          res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ ok: false, error: "Invalid template payload" }));
        }
      });
      return;
    }
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
    return;
  }

  if (pathname === "/healthz") {
    const body = JSON.stringify({ ok: true, service: "tiktof-cutout-studio", engines: 10, templates: LIVE_TEMPLATES.size, versionCode: 259 });
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) });
    res.end(req.method === "HEAD" ? undefined : body);
    return;
  }

  // Dynamic Server-Side OpenGraph SVG Cards (/og/@handle.svg & /og/t/CODE.svg)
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

  // Co-Branded Creator Drop Storefronts (/@handle)
  if (/^\/@[a-zA-Z0-9._-]{1,28}\/?$/.test(pathname)) {
    const handle = pathname.replace(/^\/+|\/+$/g, "");
    sendHtml(req, res, renderCreatorDropPage(req, handle));
    return;
  }

  // 10-Engine Director Suite & Template Code Routes (/showcase, /trends, /shaders, /sfx, /kinetic, /hooks, /director, /kit, /t/CODE)
  const trimmedPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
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
