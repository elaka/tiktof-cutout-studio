#!/usr/bin/env python3
import http.server
import os
import socketserver
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB_DIR = os.path.join(ROOT, "web")
DIST_DIR = os.path.join(ROOT, "dist")
PORT = 8090

DOWNLOADS = {
    "/download/TikTof-CutOut-Studio.apk": (
        os.path.join(DIST_DIR, "TikTof-CutOut-Studio.apk"),
        "application/vnd.android.package-archive",
        "TikTof-CutOut-Studio.apk",
    ),
    "/download/google-ai-studio-bundle.zip": (
        os.path.join(DIST_DIR, "google-ai-studio-bundle.zip"),
        "application/zip",
        "google-ai-studio-bundle.zip",
    ),
}


class StudioHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)

    def _serve_download(self, head_only=False):
        path = urllib.parse.urlsplit(self.path).path
        entry = DOWNLOADS.get(path)
        if not entry:
            return False
        file_path, mime_type, dl_name = entry
        if not os.path.isfile(file_path):
            self.send_error(404, "Artifact not built yet")
            return True
        size = os.path.getsize(file_path)
        self.send_response(200)
        self.send_header("Content-Type", mime_type)
        self.send_header("Content-Disposition", f'attachment; filename="{dl_name}"')
        self.send_header("Content-Length", str(size))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if not head_only:
            with open(file_path, "rb") as f:
                while True:
                    chunk = f.read(65536)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
        return True

    def do_HEAD(self):
        if self._serve_download(head_only=True):
            return
        super().do_HEAD()

    def do_GET(self):
        if self._serve_download(head_only=False):
            return
        super().do_GET()

    def log_message(self, fmt, *args):
        print(f"[serve:{PORT}] {self.address_string()} - {fmt % args}", flush=True)


class ReusableTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with ReusableTCPServer(("0.0.0.0", PORT), StudioHandler) as httpd:
        print(f"Serving TikTof x CutOut AI Studio on http://localhost:{PORT}", flush=True)
        httpd.serve_forever()
