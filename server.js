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

function escapeHtml(str) {
  return String(str)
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

function renderLandingHtml(req, urlObj) {
  const origin = getOrigin(req);
  let html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

  // Rewrite external htmlpreview / jsDelivr assets to first-party HTTPS origin
  html = html
    .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/elaka\/tiktof-cutout-studio@main\/assets\/og-card\.png/g, `${origin}/assets/og-card.png`)
    .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/elaka\/tiktof-cutout-studio@main\/TikTof-CutOut-Studio\.apk/g, `${origin}/TikTof-CutOut-Studio.apk`)
    .replace(/https:\/\/cdn\.jsdelivr\.net\/gh\/elaka\/tiktof-cutout-studio@main\/dist\/google-ai-studio-bundle\.zip/g, `${origin}/dist/google-ai-studio-bundle.zip`)
    .replace(/https:\/\/htmlpreview\.github\.io\/\?https:\/\/raw\.githubusercontent\.com\/elaka\/tiktof-cutout-studio\/main\/web\/index\.html/g, `${origin}/web/`)
    .replace(/https:\/\/htmlpreview\.github\.io\/\?https:\/\/raw\.githubusercontent\.com\/elaka\/tiktof-cutout-studio\/main\/index\.html/g, `${origin}/`)
    .replace(/var url = HUB_BASE \+ "#ref=" \+ encodeURIComponent\(h\);/g, 'var url = HUB_BASE + "?ref=" + encodeURIComponent(h);')
    .replace(/var launchHref = WEB_URL \+ "#ref=" \+ encodeURIComponent\(handle\);/g, 'var launchHref = WEB_URL + "?ref=" + encodeURIComponent(handle);');

  // Dynamic server-side OpenGraph tags for TikTok / WhatsApp / Discord / iMessage referral cards
  const rawRef = (urlObj.searchParams.get("ref") || "").trim().replace(/[^@a-zA-Z0-9._-]/g, "").slice(0, 28);
  if (rawRef) {
    const handle = rawRef.startsWith("@") ? rawRef : `@${rawRef}`;
    const safeHandle = escapeHtml(handle);
    const customTitle = `${safeHandle} invited you · TikTof × CutOut AI Studio (Free 142 KB APK)`;
    const customDesc = `Unlock ${safeHandle}'s VIP CutOut Pack + +40 Starter XP: Neural AR Cutouts, CapCut Velocity DSP, Hormozi Captions & HD MP4 Export.`;
    html = html
      .replace(/<title>[\s\S]*?<\/title>/, `<title>${customTitle}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*(" \/>)/, `$1${customTitle}$2`)
      .replace(/(<meta property="og:description" content=")[^"]*(" \/>)/, `$1${customDesc}$2`)
      .replace(/(<meta name="twitter:title" content=")[^"]*(" \/>)/, `$1${customTitle}$2`)
      .replace(/(<meta name="twitter:description" content=")[^"]*(" \/>)/, `$1${customDesc}$2`);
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

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Method Not Allowed");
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

  if (pathname === "/healthz") {
    const body = JSON.stringify({ ok: true, service: "tiktof-cutout-studio", versionCode: 259 });
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(body) });
    res.end(req.method === "HEAD" ? undefined : body);
    return;
  }

  if (pathname === "/" || pathname === "/index.html") {
    try {
      const html = renderLandingHtml(req, urlObj);
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Length": Buffer.byteLength(html),
        "Cache-Control": "public, max-age=60",
        "X-Content-Type-Options": "nosniff"
      });
      res.end(req.method === "HEAD" ? undefined : html);
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Internal Server Error");
    }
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
