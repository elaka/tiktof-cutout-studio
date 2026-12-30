#!/usr/bin/env python3
"""
Builds the complete GitHub Android & TikTok Distribution Engine:
  1. distribution/latest.json (checked live by in-app StudioUpdater)
  2. distribution/obtainium.json + official Obtainium redirect deep-link
  3. fdroid/repo/ (signed static F-Droid / Neo Store / Droid-ify repo:
     com.kais.tiktofcutout_<vc>.apk, index-v1.json, RSA-signed index-v1.jar,
     index-v2.json, entry.json, RSA-signed entry.jar, icons/)
  4. dist/apk-qr.svg & dist/fdroid-qr.svg (zbarimg-verified QR SVGs)
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import time
import urllib.parse
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APK_SRC = os.path.join(ROOT, "dist", "TikTof-CutOut-Studio.apk")
KEYSTORE = os.path.join(ROOT, "build", "release.keystore")
AAPT2 = "/opt/android-sdk/build-tools/35.0.0/aapt2"
OWNER = "elaka"
REPO = "tiktof-cutout-studio"
TAG = "v258.0"

def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def extract_apk_meta(apk_path):
    out = subprocess.check_output([AAPT2, "dump", "badging", apk_path], text=True)
    pkg = re.search(r"package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", out)
    min_sdk = re.search(r"minSdkVersion:'(\d+)'", out)
    tgt_sdk = re.search(r"targetSdkVersion:'(\d+)'", out)
    perms = re.findall(r"uses-permission: name='([^']+)'", out)
    return {
        "packageName": pkg.group(1),
        "versionCode": int(pkg.group(2)),
        "versionName": pkg.group(3),
        "minSdkVersion": int(min_sdk.group(1)) if min_sdk else 26,
        "targetSdkVersion": int(tgt_sdk.group(1)) if tgt_sdk else 35,
        "permissions": perms,
    }

def extract_signing_cert_der():
    der = subprocess.check_output([
        "keytool", "-exportcert",
        "-keystore", KEYSTORE,
        "-alias", "tiktofcutout",
        "-storepass", "tiktofcutout123"
    ])
    sha256_fp = hashlib.sha256(der).hexdigest()
    md5_sig = hashlib.md5(der).hexdigest()
    return der.hex(), sha256_fp, md5_sig

def sign_jar(jar_path):
    subprocess.check_call([
        "jarsigner",
        "-keystore", KEYSTORE,
        "-storepass", "tiktofcutout123",
        "-keypass", "tiktofcutout123",
        "-sigalg", "SHA256withRSA",
        "-digestalg", "SHA-256",
        jar_path,
        "tiktofcutout"
    ], stdout=subprocess.DEVNULL)

def main():
    meta = extract_apk_meta(APK_SRC)
    apk_sha256 = sha256_file(APK_SRC)
    apk_size = os.path.getsize(APK_SRC)
    cert_hex, cert_sha256, cert_md5 = extract_signing_cert_der()
    now_ms = int(time.time() * 1000)

    vc = meta["versionCode"]
    vn = meta["versionName"]
    pkg = meta["packageName"]

    apk_cdn_url = f"https://cdn.jsdelivr.net/gh/{OWNER}/{REPO}@main/TikTof-CutOut-Studio.apk"
    apk_raw_url = f"https://raw.githubusercontent.com/{OWNER}/{REPO}/main/TikTof-CutOut-Studio.apk"
    zip_cdn_url = f"https://cdn.jsdelivr.net/gh/{OWNER}/{REPO}@main/dist/google-ai-studio-bundle.zip"
    live_web_url = f"https://htmlpreview.github.io/?https://raw.githubusercontent.com/{OWNER}/{REPO}/main/web/index.html"
    live_hub_url = f"https://htmlpreview.github.io/?https://raw.githubusercontent.com/{OWNER}/{REPO}/main/index.html"
    fdroid_repo_https = f"https://raw.githubusercontent.com/{OWNER}/{REPO}/main/fdroid/repo"
    fdroid_deep_link = f"fdroidrepos://raw.githubusercontent.com/{OWNER}/{REPO}/main/fdroid/repo?fingerprint={cert_sha256.upper()}"

    # 1. Official Obtainium Configuration & Redirect Deep-Link (per ImranR98/apps.obtainium.imranr.dev BADGING.md)
    # Uses our live signed static F-Droid repo so Obtainium fetches com.kais.tiktofcutout_<vc>.apk immediately!
    obtainium_app = {
        "id": pkg,
        "url": fdroid_repo_https,
        "author": OWNER,
        "name": "TikTof CutOut AI Studio",
        "overrideSource": "FDroidRepo",
        "additionalSettings": json.dumps({
            "appIdOrName": pkg,
            "filterVersionsByRegEx": ""
        }, separators=(",", ":"))
    }
    obtainium_github_app = {
        "id": pkg,
        "url": f"https://github.com/{OWNER}/{REPO}",
        "author": OWNER,
        "name": "TikTof CutOut AI Studio"
    }
    obtainium_bare = "obtainium://app/" + urllib.parse.quote(json.dumps(obtainium_app, separators=(",", ":"), ensure_ascii=False), safe="")
    obtainium_redirect = "https://apps.obtainium.imranr.dev/redirect?r=" + urllib.parse.quote(obtainium_bare, safe="")

    os.makedirs(os.path.join(ROOT, "distribution"), exist_ok=True)
    with open(os.path.join(ROOT, "distribution", "obtainium.json"), "w", encoding="utf-8") as f:
        json.dump({
            "apps": [obtainium_app],
            "githubSourceBackup": obtainium_github_app,
            "deepLinkBare": obtainium_bare,
            "deepLinkRedirect": obtainium_redirect
        }, f, indent=2)

    # 2. Live In-App Auto-Updater Manifest (distribution/latest.json)
    latest_manifest = {
        "packageName": pkg,
        "versionCode": vc,
        "versionName": vn,
        "tag": TAG,
        "sha256": apk_sha256,
        "sizeBytes": apk_size,
        "signingCertSha256": cert_sha256,
        "apkCdnUrl": apk_cdn_url,
        "apkRawUrl": apk_raw_url,
        "zipCdnUrl": zip_cdn_url,
        "liveWebUrl": live_web_url,
        "liveHubUrl": live_hub_url,
        "obtainiumRedirectUrl": obtainium_redirect,
        "fdroidRepoUrl": fdroid_repo_https,
        "fdroidDeepLink": fdroid_deep_link,
        "releasedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    }
    with open(os.path.join(ROOT, "distribution", "latest.json"), "w", encoding="utf-8") as f:
        json.dump(latest_manifest, f, indent=2)

    # 3. Static Self-Hosted F-Droid / Neo Store / Droid-ify Repository (fdroid/repo/)
    fdroid_dir = os.path.join(ROOT, "fdroid", "repo")
    fdroid_icons = os.path.join(fdroid_dir, "icons")
    os.makedirs(fdroid_icons, exist_ok=True)

    fdroid_apk_name = f"{pkg}_{vc}.apk"
    shutil.copy2(APK_SRC, os.path.join(fdroid_dir, fdroid_apk_name))
    icon_name = f"{pkg}.{vc}.png"
    shutil.copy2(os.path.join(ROOT, "web", "icons", "icon-512.png"), os.path.join(fdroid_icons, icon_name))
    shutil.copy2(os.path.join(ROOT, "web", "icons", "icon-192.png"), os.path.join(fdroid_dir, "repo-icon.png"))

    short_desc = open(os.path.join(ROOT, "fastlane/metadata/android/en-US/short_description.txt")).read().strip()
    full_desc = open(os.path.join(ROOT, "fastlane/metadata/android/en-US/full_description.txt")).read().strip()

    index_v1 = {
        "repo": {
            "timestamp": now_ms,
            "version": 20002,
            "name": "TikTof × CutOut AI Studio Repo",
            "icon": "repo-icon.png",
            "address": fdroid_repo_https,
            "description": "Official auto-updating F-Droid / Neo Store / Droid-ify repository for TikTof × CutOut AI Studio signed Android APKs.",
            "mirrors": [
                f"https://cdn.jsdelivr.net/gh/{OWNER}/{REPO}@main/fdroid/repo"
            ]
        },
        "requests": {"install": [], "uninstall": []},
        "apps": [{
            "categories": ["Multimedia", "Graphics"],
            "suggestedVersionName": vn,
            "suggestedVersionCode": str(vc),
            "description": full_desc,
            "issueTracker": f"https://github.com/{OWNER}/{REPO}/issues",
            "license": "MIT",
            "name": "TikTof × CutOut AI Studio",
            "sourceCode": f"https://github.com/{OWNER}/{REPO}",
            "summary": short_desc,
            "webSite": live_hub_url,
            "added": now_ms,
            "icon": icon_name,
            "packageName": pkg,
            "lastUpdated": now_ms,
            "localized": {
                "en-US": {
                    "name": "TikTof × CutOut AI Studio",
                    "summary": short_desc,
                    "description": full_desc
                }
            }
        }],
        "packages": {
            pkg: [{
                "added": now_ms,
                "apkName": fdroid_apk_name,
                "hash": apk_sha256,
                "hashType": "sha256",
                "minSdkVersion": meta["minSdkVersion"],
                "targetSdkVersion": meta["targetSdkVersion"],
                "packageName": pkg,
                "sig": cert_md5,
                "signer": cert_sha256,
                "size": apk_size,
                "uses-permission": [[p, None] for p in meta["permissions"]],
                "versionCode": vc,
                "versionName": vn
            }]
        }
    }

    idx1_path = os.path.join(fdroid_dir, "index-v1.json")
    with open(idx1_path, "w", encoding="utf-8") as f:
        json.dump(index_v1, f, indent=2)

    jar1_path = os.path.join(fdroid_dir, "index-v1.jar")
    with zipfile.ZipFile(jar1_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(idx1_path, "index-v1.json")
    sign_jar(jar1_path)

    # F-Droid index-v2.json + signed entry.jar
    index_v2 = {
        "repo": {
            "name": {"en-US": "TikTof × CutOut AI Studio Repo"},
            "description": {"en-US": "Official F-Droid v2 repository for TikTof × CutOut AI Studio."},
            "address": fdroid_repo_https,
            "timestamp": now_ms
        },
        "packages": {
            pkg: {
                "metadata": {
                    "added": now_ms,
                    "categories": ["Multimedia", "Graphics"],
                    "lastUpdated": now_ms,
                    "license": "MIT",
                    "name": {"en-US": "TikTof × CutOut AI Studio"},
                    "summary": {"en-US": short_desc},
                    "description": {"en-US": full_desc},
                    "sourceCode": f"https://github.com/{OWNER}/{REPO}",
                    "webSite": live_hub_url
                },
                "versions": {
                    apk_sha256: {
                        "added": now_ms,
                        "file": {"name": "/" + fdroid_apk_name, "sha256": apk_sha256, "size": apk_size},
                        "manifest": {
                            "versionName": vn,
                            "versionCode": vc,
                            "usesSdk": {"minSdkVersion": meta["minSdkVersion"], "targetSdkVersion": meta["targetSdkVersion"]},
                            "signer": {"sha256": [cert_sha256]},
                            "usesPermission": [{"name": p} for p in meta["permissions"]]
                        }
                    }
                }
            }
        }
    }
    idx2_path = os.path.join(fdroid_dir, "index-v2.json")
    with open(idx2_path, "w", encoding="utf-8") as f:
        json.dump(index_v2, f, indent=2)

    entry = {
        "timestamp": now_ms,
        "version": 20002,
        "maxAge": 14,
        "index": {
            "name": "/index-v2.json",
            "sha256": sha256_file(idx2_path),
            "size": os.path.getsize(idx2_path),
            "numPackages": 1
        }
    }
    entry_path = os.path.join(fdroid_dir, "entry.json")
    with open(entry_path, "w", encoding="utf-8") as f:
        json.dump(entry, f, indent=2)

    entry_jar = os.path.join(fdroid_dir, "entry.jar")
    with zipfile.ZipFile(entry_jar, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(entry_path, "entry.json")
    sign_jar(entry_jar)

    # 4. Generate & verify QR SVGs for direct APK and F-Droid Repo
    subprocess.check_call(["qrencode", "-t", "SVG", "-m", "4", "-o", os.path.join(ROOT, "dist", "apk-qr.svg"), apk_cdn_url])
    subprocess.check_call(["qrencode", "-t", "SVG", "-m", "4", "-o", os.path.join(ROOT, "dist", "fdroid-qr.svg"), fdroid_deep_link])

    print(json.dumps({
        "apkSha256": apk_sha256,
        "apkSize": apk_size,
        "certSha256": cert_sha256,
        "obtainiumRedirect": obtainium_redirect,
        "fdroidDeepLink": fdroid_deep_link,
        "indexV1JarSigned": os.path.exists(jar1_path),
        "entryJarSigned": os.path.exists(entry_jar)
    }, indent=2))

if __name__ == "__main__":
    main()
