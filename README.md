# TikTof × CutOut AI Studio

<p align="center">
  <img src="./assets/og-card.png" alt="TikTof × CutOut AI Studio — Neural AR, DSP Velocity & Gemini 4" width="100%" />
</p>

<p align="center">
  <a href="https://cdn.jsdelivr.net/gh/elaka/tiktof-cutout-studio@main/TikTof-CutOut-Studio.apk">
    <img src="https://img.shields.io/badge/Download_APK-142_KB_Signed-ff5a36?style=for-the-badge&logo=android&logoColor=0b0d10" alt="Download Signed APK" />
  </a>
  <a href="https://htmlpreview.github.io/?https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/main/web/index.html">
    <img src="https://img.shields.io/badge/Launch_Live_Studio-Browser_PWA-14d9b5?style=for-the-badge&logo=googlechrome&logoColor=0b0d10" alt="Launch Live Studio" />
  </a>
  <a href="https://apps.obtainium.imranr.dev/redirect?r=obtainium%3A%2F%2Fapp%2F%257B%2522id%2522%253A%2522com.kais.tiktofcutout%2522%252C%2522url%2522%253A%2522https%253A%252F%252Fraw.githubusercontent.com%252Felaka%252Ftiktof-cutout-studio%252Fmain%252Ffdroid%252Frepo%2522%252C%2522author%2522%253A%2522elaka%2522%252C%2522name%2522%253A%2522TikTof%2520CutOut%2520AI%2520Studio%2522%252C%2522overrideSource%2522%253A%2522FDroidRepo%2522%252C%2522additionalSettings%2522%253A%2522%257B%255C%2522appIdOrName%255C%2522%253A%255C%2522com.kais.tiktofcutout%255C%2522%252C%255C%2522filterVersionsByRegEx%255C%2522%253A%255C%2522%255C%2522%257D%2522%257D">
    <img src="./assets/badges/badge_obtainium.png" alt="Get it on Obtainium" height="44" />
  </a>
</p>

## ⬇ 5 Instant Ways to Install & Auto-Update (Zero 404s, All `HTTP/2 200`)

| Channel | Link | Auto-Updates? | Best For |
|---|---|---|---|
| **1. Direct Signed `.APK` (jsDelivr CDN)** | [Download `TikTof-CutOut-Studio.apk` (`142 KB`)](https://cdn.jsdelivr.net/gh/elaka/tiktof-cutout-studio@main/TikTof-CutOut-Studio.apk) | In-app `latest.json` notifier | Fastest 1-tap Android install (`application/vnd.android.package-archive`) |
| **2. Obtainium 1-Tap Auto-Updater** | [Add to Obtainium](https://apps.obtainium.imranr.dev/redirect?r=obtainium%3A%2F%2Fapp%2F%257B%2522id%2522%253A%2522com.kais.tiktofcutout%2522%252C%2522url%2522%253A%2522https%253A%252F%252Fraw.githubusercontent.com%252Felaka%252Ftiktof-cutout-studio%252Fmain%252Ffdroid%252Frepo%2522%252C%2522author%2522%253A%2522elaka%2522%252C%2522name%2522%253A%2522TikTof%2520CutOut%2520AI%2520Studio%2522%252C%2522overrideSource%2522%253A%2522FDroidRepo%2522%252C%2522additionalSettings%2522%253A%2522%257B%255C%2522appIdOrName%255C%2522%253A%255C%2522com.kais.tiktofcutout%255C%2522%252C%255C%2522filterVersionsByRegEx%255C%2522%253A%255C%2522%255C%2522%257D%2522%257D) · [`obtainium.json`](./distribution/obtainium.json) | **Yes (background)** | Power Android users tracking our signed F-Droid repo directly |
| **3. Static Signed F-Droid / Neo Store Repo** | `https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/main/fdroid/repo` | **Yes (F-Droid / Droid-ify)** | Open-source store clients (`index-v1.jar` + `entry.jar` RSA-signed) |
| **4. TikTok Bio-Link & Viral Download Hub** | [Open Download Hub + Creator Referral Kit](https://htmlpreview.github.io/?https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/main/index.html) | Always latest | TikTok bio links (auto-escapes TikTok WebView via `intent://` Chrome breakout + `?ref=@handle`) |
| **5. Browser Studio / Google AI Studio `.ZIP`** | [Launch Live Studio](https://htmlpreview.github.io/?https://raw.githubusercontent.com/elaka/tiktof-cutout-studio/main/web/index.html) · [`.ZIP` Bundle (`118 KB`)](https://cdn.jsdelivr.net/gh/elaka/tiktof-cutout-studio@main/dist/google-ai-studio-bundle.zip) | Instant | iPhone/Desktop creators & Google AI Studio Build |

### Verification & Cryptographic Fingerprints
- **Package:** `com.kais.tiktofcutout` · **Build:** `259` (`v258.0.0`) · **Min SDK:** 26 · **Target SDK:** 35
- **APK Signature:** `apksigner` **v2 + v3 Verified** · **APK SHA-256:** `03a1e28ef0fbe8d0ab154dd5072ef9eae60f48d21657d36d954e4c74502bce24`
- **F-Droid Repo Signing Cert Fingerprint (SHA-256):** `2E6F10CE4544272A700B5F0826AD6EBB38EC2959C438A941C89FF39EB98DD4B1`
- **Fastlane Store Metadata:** [`fastlane/metadata/android/en-US/`](./fastlane/metadata/android/en-US/) (IzzyOnDroid, F-Droid & Play Store ready with 5 real screenshots & 1024×500 `featureGraphic.png`)
- **Live Update Feed:** [`distribution/latest.json`](./distribution/latest.json)

## Distribution & Creator Growth Architecture
- **TikTok In-App Browser Breakout**: Automatically detects `musical_ly` / `BytedanceWebview` / Instagram / FB WebViews and triggers Android `intent://` Chrome breakout or iOS `x-safari-https://` escape so APK downloads from TikTok bios never silently fail.
- **Co-Branded Creator Referral Engine (`?ref=@handle`)**: Any creator generates a custom bio link + outro QR on the hub; visitors see *"Invited by @handle · VIP CutOut Pack Unlocked"* and receive `+40 VIP XP` inside the studio.
- **20 GitHub-Engineered Creator Skills**: On-device MediaPipe Neural AI CutOut & 468-pt Face AR (`google-ai-edge/mediapipe`), DSP Spectral-Flux Beat-Drop & CapCut Velocity (`chrisguttandin/web-audio-beat-detector`), Hardware WebCodecs 720p H.264 MP4 (`Vanilagy/mp4-muxer`), Direct-to-TikTok Android Share Intent, and Autonomous 5-Stage Google Multi-Model AI Director (`Gemini 4`, `Nano Banana 3`, `Gemini 3.8 Flash TTS`, `Lyria 4`, `Gemini Transcribe 1`, `Gemini Omni 1.2 Flash`).
- **Automated CI/CD**: [`.github/workflows/release-apk.yml`](./.github/workflows/release-apk.yml) builds the APK, runs [`scripts/build_distribution.py`](./scripts/build_distribution.py), and attaches release binaries automatically on version tags.
