#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="${ROOT_DIR}/dist"
OUT_ZIP="${DIST_DIR}/google-ai-studio-bundle.zip"

mkdir -p "${DIST_DIR}"
rm -f "${OUT_ZIP}"

python3 - "${ROOT_DIR}/web" "${OUT_ZIP}" << 'PY'
import os, sys, zipfile
src, out = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(out, "w", compression=zipfile.ZIP_DEFLATED) as zf:
    for base, _, files in os.walk(src):
        for fn in sorted(files):
            full = os.path.join(base, fn)
            rel = os.path.relpath(full, src)
            zf.write(full, rel)
print("Created:", out)
PY

ls -lh "${OUT_ZIP}"
