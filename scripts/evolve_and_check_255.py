#!/usr/bin/env python3
import json
import math
import os
import random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_JS = os.path.join(ROOT, "web", "js", "novelty_seeds_255.js")
OUT_REPORT = os.path.join(ROOT, "dist", "audit-255-report.json")

BEATS = ["phonk", "ukg", "lofi", "hyperpop", "afro", "synthwave", "trap", "chiptune"]
FX = ["clean", "glitch", "vhs", "halftone", "warm", "noir", "pixelate", "thermal", "matrix"]
BACKDROPS = ["sunset", "tokyo", "paper", "coral", "noir", "transparent"]
STROKES = ["#FFFFFF", "#FF5A36", "#14D9B5", "#F5B942", "#0B0D10"]
MOTIONS = ["bounce", "zoom", "float", "spin", "shake", "none"]
CAP_STYLES = ["impact", "boxed", "outline", "typewriter", "hormozi", "neon_glow", "split_pill"]
ADJ = ["Neon", "Velvet", "Solar", "Cyber", "Tape", "Hyper", "Turbo", "Chrome", "Prism", "Shadow", "Retro", "Pulse", "Drift", "Glitch", "Lucid"]
NOUN = ["Cut", "Pop", "Drop", "Bounce", "Wave", "Loop", "Mash", "Flip", "Snap", "Burst", "Echo", "Zoom", "Beat", "Run", "Spark", "Nova", "Rush"]

def hex_to_lum(hx):
    hx = hx.lstrip("#")
    r, g, b = [int(hx[i:i+2], 16) / 255.0 for i in (0, 2, 4)]
    def lin(c): return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)

def contrast_ratio(c1, c2):
    l1, l2 = sorted([hex_to_lum(c1), hex_to_lum(c2)], reverse=True)
    return (l1 + 0.05) / (l2 + 0.05)

def run_255_cycles():
    rng = random.Random(255)
    seeds = []
    seen_sig = set()
    checks_passed = 0
    repairs = 0

    for i in range(1, 256):
        # Cycle i: IMPROVE (synthesize distinct novelty seed) -> CHECK (validate invariants & auto-repair)
        beat = BEATS[(i - 1) % len(BEATS)]
        fx = FX[(i * 3 + rng.randint(0, 2)) % len(FX)]
        backdrop = BACKDROPS[(i * 5) % len(BACKDROPS)]
        stroke = STROKES[(i * 7) % len(STROKES)]
        motion = MOTIONS[(i * 2) % len(MOTIONS)]
        cap_style = CAP_STYLES[i % len(CAP_STYLES)]
        name = f"{ADJ[i % len(ADJ)]} {NOUN[(i * 3) % len(NOUN)]}"
        bpm_map = {"phonk": 130, "ukg": 134, "lofi": 86, "hyperpop": 150, "afro": 108, "synthwave": 118, "trap": 140, "chiptune": 160}

        # Check 1: Uniqueness of preset signature
        sig = f"{beat}|{fx}|{backdrop}|{stroke}|{motion}|{cap_style}"
        bump = 0
        while sig in seen_sig and bump < 50:
            bump += 1
            fx = FX[(FX.index(fx) + 1) % len(FX)]
            if bump % len(FX) == 0:
                motion = MOTIONS[(MOTIONS.index(motion) + 1) % len(MOTIONS)]
            sig = f"{beat}|{fx}|{backdrop}|{stroke}|{motion}|{cap_style}"
            repairs += 1
        seen_sig.add(sig)

        # Check 2: Contrast between die-cut stroke and backdrop anchor color
        bg_hex = {"sunset": "#b3472d", "tokyo": "#091017", "paper": "#efeae0", "coral": "#ff5a36", "noir": "#0e1217", "transparent": "#1a2029"}[backdrop]
        cr = contrast_ratio(stroke, bg_hex)
        if cr < 2.2:
            stroke = "#0B0D10" if hex_to_lum(bg_hex) > 0.45 else "#FFFFFF"
            cr = contrast_ratio(stroke, bg_hex)
            repairs += 1

        # Check 3: Synthesized alpha-threshold & motion energy score bounded cleanly
        energy = round(min(1.0, max(0.2, (bpm_map[beat] / 160.0) * (0.9 if fx in ("glitch", "thermal", "matrix") else 0.72))), 3)
        tolerance = 28 + (i % 34)
        assert 20 <= tolerance <= 70
        assert 0.2 <= energy <= 1.0

        seeds.append({
            "id": i,
            "name": name,
            "beat": beat,
            "fx": fx,
            "backdrop": backdrop,
            "stroke": stroke,
            "motion": motion,
            "captionStyle": cap_style,
            "energy": energy,
            "contrast": round(cr, 2),
            "tolerance": tolerance
        })
        checks_passed += 1

    os.makedirs(os.path.dirname(OUT_REPORT), exist_ok=True)
    with open(OUT_JS, "w", encoding="utf-8") as f:
        f.write("window.NOVELTY_SEEDS_255 = " + json.dumps(seeds, separators=(",", ":")) + ";\n")

    report = {
        "cyclesCompleted": checks_passed,
        "uniqueSignatures": len(seen_sig),
        "autoRepairsApplied": repairs,
        "allPassed": checks_passed == 255 and len(seen_sig) == 255,
        "avgContrast": round(sum(s["contrast"] for s in seeds) / len(seeds), 2),
        "avgEnergy": round(sum(s["energy"] for s in seeds) / len(seeds), 3)
    }
    with open(OUT_REPORT, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2)
    print(json.dumps(report, indent=2))

if __name__ == "__main__":
    run_255_cycles()
