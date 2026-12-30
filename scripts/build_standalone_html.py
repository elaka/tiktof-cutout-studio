#!/usr/bin/env python3
import base64, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB = os.path.join(ROOT, "web")
OUT_REPO = os.path.join(ROOT, "studio-live.html")
OUT_ART = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/d91fd9ef-b88e-4add-8031-b9143f14eb80/TikTof_CutOut_AI_Studio.html"

with open(os.path.join(WEB, "index.html"), "r", encoding="utf-8") as f:
    html = f.read()

with open(os.path.join(WEB, "styles.css"), "r", encoding="utf-8") as f:
    css = f.read()

with open(os.path.join(WEB, "icons", "icon-192.png"), "rb") as f:
    icon_b64 = base64.b64encode(f.read()).decode("ascii")
icon_uri = f"data:image/png;base64,{icon_b64}"

# Inline manifest/icon links cleanly (remove relative manifest.webmanifest so zero 404 in standalone/htmlpreview)
html = re.sub(r'\s*<link rel="manifest" href="manifest\.webmanifest" />\s*', "\n", html)
html = html.replace('href="icons/icon-192.png"', f'href="{icon_uri}"')

# Inline stylesheet
html = html.replace('<link rel="stylesheet" href="styles.css" />', f"<style>\n{css}\n</style>")

# Inline each local script tag
def replace_script(match):
    src = match.group(1)
    path = os.path.join(WEB, src)
    with open(path, "r", encoding="utf-8") as sf:
        js = sf.read().replace("</script>", "<\\/script>")
    return f"<script>/* {src} */\n{js}\n</script>"

html = re.sub(r'<script src="(js/[^"]+)"></script>', replace_script, html)

# Guard SW registration cleanly inside standalone html
html = html.replace('navigator.serviceWorker.register("sw.js").catch(() => {});', '/* standalone single-file build */')

with open(OUT_REPO, "w", encoding="utf-8") as f:
    f.write(html)
os.makedirs(os.path.dirname(OUT_ART), exist_ok=True)
with open(OUT_ART, "w", encoding="utf-8") as f:
    f.write(html)

print(f"Built standalone HTML: {OUT_REPO} ({len(html)} bytes)")
print(f"Synced artifact:       {OUT_ART}")
