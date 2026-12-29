#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SDK_DIR="/opt/android-sdk"
BT_DIR="${SDK_DIR}/build-tools/35.0.0"
PLATFORM_JAR="${SDK_DIR}/platforms/android-35/android.jar"

BUILD_DIR="${ROOT_DIR}/build"
DIST_DIR="${ROOT_DIR}/dist"
KEYSTORE="${BUILD_DIR}/release.keystore"
APK_OUT="${DIST_DIR}/TikTof-CutOut-Studio.apk"

mkdir -p "${DIST_DIR}"
rm -rf "${BUILD_DIR}/assets" "${BUILD_DIR}/gen" "${BUILD_DIR}/classes" "${BUILD_DIR}/dex" "${BUILD_DIR}/res.zip" "${BUILD_DIR}/classes.jar" "${BUILD_DIR}/unsigned.apk" "${BUILD_DIR}/aligned.apk"
mkdir -p "${BUILD_DIR}/assets/www" "${BUILD_DIR}/gen" "${BUILD_DIR}/classes" "${BUILD_DIR}/dex"

echo "==> Staging web assets into assets/www"
cp -R "${ROOT_DIR}/web/." "${BUILD_DIR}/assets/www/"

echo "==> Compiling resources with aapt2"
"${BT_DIR}/aapt2" compile --dir "${ROOT_DIR}/android/res" -o "${BUILD_DIR}/res.zip"

echo "==> Linking resources & assets with aapt2"
"${BT_DIR}/aapt2" link \
  -o "${BUILD_DIR}/unsigned.apk" \
  -I "${PLATFORM_JAR}" \
  --manifest "${ROOT_DIR}/android/AndroidManifest.xml" \
  -A "${BUILD_DIR}/assets" \
  --java "${BUILD_DIR}/gen" \
  "${BUILD_DIR}/res.zip" \
  --auto-add-overlay

echo "==> Compiling Java sources (--release 17)"
JAVA_FILES=()
while IFS= read -r -d '' f; do
  JAVA_FILES+=("$f")
done < <(find "${BUILD_DIR}/gen" "${ROOT_DIR}/android/java" -name '*.java' -print0)

javac --release 17 -cp "${PLATFORM_JAR}" -d "${BUILD_DIR}/classes" "${JAVA_FILES[@]}"

echo "==> Packaging classes.jar"
jar cf "${BUILD_DIR}/classes.jar" -C "${BUILD_DIR}/classes" .

echo "==> Converting bytecode to DEX with d8 (--min-api 26)"
"${BT_DIR}/d8" --min-api 26 --lib "${PLATFORM_JAR}" --output "${BUILD_DIR}/dex" "${BUILD_DIR}/classes.jar"

echo "==> Adding classes.dex to APK"
zip -j "${BUILD_DIR}/unsigned.apk" "${BUILD_DIR}/dex/classes.dex"

echo "==> Aligning APK with zipalign"
"${BT_DIR}/zipalign" -f -p 4 "${BUILD_DIR}/unsigned.apk" "${BUILD_DIR}/aligned.apk"

if [ ! -f "${KEYSTORE}" ]; then
  echo "==> Generating release keystore"
  keytool -genkeypair -v \
    -keystore "${KEYSTORE}" \
    -alias tiktofcutout \
    -keyalg RSA \
    -keysize 2048 \
    -validity 10000 \
    -storepass tiktofcutout123 \
    -keypass tiktofcutout123 \
    -dname "CN=TikTof CutOut Studio, OU=Mobile, O=Kais Studio, L=London, ST=UK, C=GB"
fi

echo "==> Signing APK (v1 + v2 + v3)"
"${BT_DIR}/apksigner" sign \
  --ks "${KEYSTORE}" \
  --ks-key-alias tiktofcutout \
  --ks-pass pass:tiktofcutout123 \
  --key-pass pass:tiktofcutout123 \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "${APK_OUT}" \
  "${BUILD_DIR}/aligned.apk"

echo "==> Built: ${APK_OUT}"
ls -lh "${APK_OUT}"
