/* Zero-dependency ISO/IEC 18004 QR Code SVG Generator (Byte Mode, ECC Level L, Versions 1-8) */
(function () {
  "use strict";

  // Galois Field GF(256) with primitive polynomial 0x11d (285)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function polyMul(p, q) {
    const out = new Uint8Array(p.length + q.length - 1);
    for (let i = 0; i < p.length; i++) {
      for (let j = 0; j < q.length; j++) {
        out[i + j] ^= gfMul(p[i], q[j]);
      }
    }
    return out;
  }

  function rsGenerator(degree) {
    let g = new Uint8Array([1]);
    for (let i = 0; i < degree; i++) {
      g = polyMul(g, new Uint8Array([1, GF_EXP[i]]));
    }
    return g;
  }

  function rsRemainder(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const buf = new Uint8Array(data.length + ecCount);
    buf.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const factor = buf[i];
      if (factor !== 0) {
        for (let j = 0; j < gen.length; j++) {
          buf[i + j] ^= gfMul(gen[j], factor);
        }
      }
    }
    return buf.slice(data.length);
  }

  // ISO/IEC 18004 ECC Level L specs for Versions 1..8
  // [totalCodewords, ecPerBlock, [blockDataCounts...], alignmentCenters]
  const VERSIONS = {
    1: { total: 26,  ec: 7,  blocks: [19],       align: [] },
    2: { total: 44,  ec: 10, blocks: [34],       align: [6, 18] },
    3: { total: 70,  ec: 15, blocks: [55],       align: [6, 22] },
    4: { total: 100, ec: 20, blocks: [80],       align: [6, 26] },
    5: { total: 134, ec: 26, blocks: [108],      align: [6, 30] },
    6: { total: 172, ec: 18, blocks: [68, 68],   align: [6, 34] },
    7: { total: 196, ec: 20, blocks: [78, 78],   align: [6, 22, 38] },
    8: { total: 242, ec: 24, blocks: [97, 97],   align: [6, 24, 42] }
  };

  function utf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(String(str || ""));
    }
    const s = unescape(encodeURIComponent(String(str || "")));
    const arr = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) arr[i] = s.charCodeAt(i);
    return arr;
  }

  function pickVersion(byteLen) {
    for (let v = 1; v <= 8; v++) {
      const cap = VERSIONS[v].blocks.reduce((a, b) => a + b, 0);
      // Byte mode header: 4 bits mode + 8 bits len (Versions 1..9) + data
      if (4 + 8 + byteLen * 8 <= cap * 8) return v;
    }
    throw new Error("QR payload exceeds 192-byte limit (" + byteLen + " bytes)");
  }

  function buildCodewords(bytes, ver) {
    const spec = VERSIONS[ver];
    const dataCap = spec.blocks.reduce((a, b) => a + b, 0);
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const maxBits = dataCap * 8;
    const term = Math.min(4, maxBits - bits.length);
    pushBits(0, term);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    let padToggle = true;
    while (data.length < dataCap) {
      data.push(padToggle ? 0xec : 0x11);
      padToggle = !padToggle;
    }

    // Split into RS blocks & interleave
    const dataBlocks = [];
    const ecBlocks = [];
    let off = 0;
    for (let bi = 0; bi < spec.blocks.length; bi++) {
      const len = spec.blocks[bi];
      const slice = new Uint8Array(data.slice(off, off + len));
      off += len;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, spec.ec));
    }

    const out = [];
    const maxDataLen = Math.max.apply(null, spec.blocks);
    for (let i = 0; i < maxDataLen; i++) {
      for (let bi = 0; bi < dataBlocks.length; bi++) {
        if (i < dataBlocks[bi].length) out.push(dataBlocks[bi][i]);
      }
    }
    for (let i = 0; i < spec.ec; i++) {
      for (let bi = 0; bi < ecBlocks.length; bi++) {
        out.push(ecBlocks[bi][i]);
      }
    }
    return out;
  }

  function formatBits(maskId) {
    // ECC Level L = 01 (2 bits) + maskId (3 bits)
    const data = (0b01 << 3) | maskId;
    let rem = data << 10;
    const poly = 0x537;
    for (let i = 14; i >= 10; i--) {
      if ((rem >>> i) & 1) rem ^= poly << (i - 10);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function versionBits(ver) {
    // Only required for Version >= 7
    let rem = ver << 12;
    const poly = 0x1f25;
    for (let i = 17; i >= 12; i--) {
      if ((rem >>> i) & 1) rem ^= poly << (i - 12);
    }
    return (ver << 12) | rem;
  }

  function createGrid(size) {
    const m = [];
    const r = [];
    for (let y = 0; y < size; y++) {
      m.push(new Int8Array(size));
      r.push(new Uint8Array(size));
    }
    return { m, r, size };
  }

  function placeFinder(g, ox, oy) {
    for (let dy = -1; dy <= 7; dy++) {
      for (let dx = -1; dx <= 7; dx++) {
        const x = ox + dx;
        const y = oy + dy;
        if (x < 0 || y < 0 || x >= g.size || y >= g.size) continue;
        const inBox = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
        let dark = 0;
        if (inBox) {
          const border = dx === 0 || dx === 6 || dy === 0 || dy === 6;
          const center = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
          dark = border || center ? 1 : 0;
        }
        g.m[y][x] = dark;
        g.r[y][x] = 1;
      }
    }
  }

  function placeAlignment(g, cx, cy) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        const adx = Math.abs(dx);
        const ady = Math.abs(dy);
        g.m[y][x] = (Math.max(adx, ady) === 2 || (adx === 0 && ady === 0)) ? 1 : 0;
        g.r[y][x] = 1;
      }
    }
  }

  function reservePatterns(g, ver) {
    const n = g.size;
    placeFinder(g, 0, 0);
    placeFinder(g, n - 7, 0);
    placeFinder(g, 0, n - 7);

    // Alignment patterns (skip corners overlapping finders)
    const centers = VERSIONS[ver].align;
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        const cx = centers[i], cy = centers[j];
        if ((cx <= 8 && cy <= 8) || (cx >= n - 9 && cy <= 8) || (cx <= 8 && cy >= n - 9)) continue;
        placeAlignment(g, cx, cy);
      }
    }

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      const bit = (i % 2 === 0) ? 1 : 0;
      if (!g.r[6][i]) { g.m[6][i] = bit; g.r[6][i] = 1; }
      if (!g.r[i][6]) { g.m[i][6] = bit; g.r[i][6] = 1; }
    }

    // Dark module
    g.m[n - 8][8] = 1;
    g.r[n - 8][8] = 1;

    // Reserve format info strips
    for (let i = 0; i <= 8; i++) {
      if (!g.r[8][i]) g.r[8][i] = 1;
      if (!g.r[i][8]) g.r[i][8] = 1;
    }
    for (let i = n - 8; i < n; i++) {
      g.r[8][i] = 1;
      g.r[i][8] = 1;
    }

    // Reserve & write version info for ver >= 7
    if (ver >= 7) {
      const vbits = versionBits(ver);
      for (let i = 0; i < 18; i++) {
        const b = (vbits >>> i) & 1;
        const a = n - 11 + (i % 3);
        const c = Math.floor(i / 3);
        g.m[c][a] = b; g.r[c][a] = 1;
        g.m[a][c] = b; g.r[a][c] = 1;
      }
    }
  }

  function writeFormatBits(g, maskId) {
    const n = g.size;
    const f = formatBits(maskId);
    // Horizontal & vertical around top-left finder + split edges
    for (let i = 0; i < 15; i++) {
      const bit = (f >>> i) & 1;
      // Vertical strip (bits 0..14)
      if (i < 6) g.m[i][8] = bit;
      else if (i < 8) g.m[i + 1][8] = bit;
      else g.m[n - 15 + i][8] = bit;

      // Horizontal strip
      if (i < 8) g.m[8][n - 1 - i] = bit;
      else if (i < 9) g.m[8][15 - i] = bit;
      else g.m[8][14 - i] = bit;
    }
  }

  function maskFn(id, y, x) {
    switch (id) {
      case 0: return ((y + x) % 2) === 0;
      case 1: return (y % 2) === 0;
      case 2: return (x % 3) === 0;
      case 3: return ((y + x) % 3) === 0;
      case 4: return ((Math.floor(y / 2) + Math.floor(x / 3)) % 2) === 0;
      case 5: return ((y * x) % 2) + ((y * x) % 3) === 0;
      case 6: return ((((y * x) % 2) + ((y * x) % 3)) % 2) === 0;
      case 7: return ((((y + x) % 2) + ((y * x) % 3)) % 2) === 0;
      default: return false;
    }
  }

  function placeData(g, codewords) {
    const n = g.size;
    const totalBits = codewords.length * 8;
    let bitIdx = 0;
    let upward = true;
    for (let x = n - 1; x >= 1; x -= 2) {
      if (x === 6) x = 5; // skip vertical timing column
      for (let i = 0; i < n; i++) {
        const y = upward ? (n - 1 - i) : i;
        for (let dx = 0; dx < 2; dx++) {
          const cx = x - dx;
          if (g.r[y][cx]) continue;
          let bit = 0;
          if (bitIdx < totalBits) {
            bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            bitIdx++;
          }
          g.m[y][cx] = bit;
        }
      }
      upward = !upward;
    }
  }

  function penaltyScore(m, n) {
    let score = 0;
    // Rule 1: runs of 5+ same color in rows/cols
    for (let y = 0; y < n; y++) {
      let run = 1;
      for (let x = 1; x < n; x++) {
        if (m[y][x] === m[y][x - 1]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else run = 1;
      }
    }
    for (let x = 0; x < n; x++) {
      let run = 1;
      for (let y = 1; y < n; y++) {
        if (m[y][x] === m[y - 1][x]) {
          run++;
          if (run === 5) score += 3;
          else if (run > 5) score += 1;
        } else run = 1;
      }
    }
    // Rule 2: 2x2 blocks
    for (let y = 0; y < n - 1; y++) {
      for (let x = 0; x < n - 1; x++) {
        const v = m[y][x];
        if (v === m[y][x + 1] && v === m[y + 1][x] && v === m[y + 1][x + 1]) score += 3;
      }
    }
    // Rule 3: finder-like patterns
    const patA = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    const patB = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x <= n - 11; x++) {
        let a = true, b = true;
        for (let k = 0; k < 11; k++) {
          if (m[y][x + k] !== patA[k]) a = false;
          if (m[y][x + k] !== patB[k]) b = false;
        }
        if (a || b) score += 40;
      }
    }
    for (let x = 0; x < n; x++) {
      for (let y = 0; y <= n - 11; y++) {
        let a = true, b = true;
        for (let k = 0; k < 11; k++) {
          if (m[y + k][x] !== patA[k]) a = false;
          if (m[y + k][x] !== patB[k]) b = false;
        }
        if (a || b) score += 40;
      }
    }
    // Rule 4: dark ratio
    let dark = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y][x]) dark++;
    const pct = (dark * 100) / (n * n);
    score += Math.floor(Math.abs(pct - 50) / 5) * 10;
    return score;
  }

  function encodeMatrix(text) {
    const bytes = utf8Bytes(text);
    const ver = pickVersion(bytes.length);
    const size = 17 + ver * 4;
    const cw = buildCodewords(bytes, ver);

    let bestMat = null;
    let bestPen = Infinity;

    for (let mask = 0; mask < 8; mask++) {
      const g = createGrid(size);
      reservePatterns(g, ver);
      placeData(g, cw);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (!g.r[y][x] && maskFn(mask, y, x)) {
            g.m[y][x] ^= 1;
          }
        }
      }
      writeFormatBits(g, mask);
      const pen = penaltyScore(g.m, size);
      if (pen < bestPen) {
        bestPen = pen;
        bestMat = g.m;
      }
    }
    return bestMat;
  }

  function renderSvg(text, sizePx, fg, bg) {
    const mat = encodeMatrix(text);
    const n = mat.length;
    const quiet = 4;
    const total = n + quiet * 2;
    const px = sizePx || 200;
    const dark = fg || "#0b0d10";
    const light = bg || "#ffffff";
    let d = "";
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (mat[y][x]) {
          d += `M${x + quiet},${y + quiet}h1v1h-1z`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR Code for ${String(text).replace(/"/g, "")}"><rect width="${total}" height="${total}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
  }

  window.QrShare = { encodeMatrix, renderSvg };
})();
