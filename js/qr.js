/**
 * Bộ tạo mã QR SVG thuần JavaScript (ISO 18004 Byte-mode, ECC Level M, Phiên bản 1–6).
 * Hoạt động 100% offline, không gọi API bên ngoài.
 */
window.APP_QR = (function () {
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGf() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGenerator(ecCount);
    const res = new Uint8Array(data.length + ecCount);
    res.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = res[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          res[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return res.slice(data.length);
  }

  // Phiên bản 1..6 ở mức sửa lỗi M (ECC M = 00): [size, dataBytesPerBlock, ecBytesPerBlock, numBlocks, alignmentCenters]
  const VERSIONS_M = [
    null,
    { ver: 1, size: 21, dataPerBlock: 16, ecPerBlock: 10, blocks: 1, align: [] },
    { ver: 2, size: 25, dataPerBlock: 28, ecPerBlock: 16, blocks: 1, align: [6, 18] },
    { ver: 3, size: 29, dataPerBlock: 44, ecPerBlock: 26, blocks: 1, align: [6, 22] },
    { ver: 4, size: 33, dataPerBlock: 32, ecPerBlock: 18, blocks: 2, align: [6, 26] },
    { ver: 5, size: 37, dataPerBlock: 43, ecPerBlock: 24, blocks: 2, align: [6, 30] },
    { ver: 6, size: 41, dataPerBlock: 27, ecPerBlock: 16, blocks: 4, align: [6, 34] }
  ];

  function utf8Bytes(str) {
    if (window.TextEncoder) return Array.from(new TextEncoder().encode(str));
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      if (c < 128) out.push(c);
      else out.push(63);
    }
    return out;
  }

  function encodeDataBits(bytes, spec) {
    const totalDataBytes = spec.dataPerBlock * spec.blocks;
    const totalDataBits = totalDataBytes * 8;
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8); // Length for V1..V9
    bytes.forEach(b => pushBits(b, 8));
    const rem = totalDataBits - bits.length;
    if (rem > 0) pushBits(0, Math.min(4, rem));
    while (bits.length % 8 !== 0) bits.push(0);
    const padBytes = [0xec, 0x11];
    let pIdx = 0;
    while (bits.length < totalDataBits) {
      pushBits(padBytes[pIdx % 2], 8);
      pIdx++;
    }
    const out = new Uint8Array(totalDataBytes);
    for (let i = 0; i < totalDataBytes; i++) {
      let b = 0;
      for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
      out[i] = b;
    }
    return out;
  }

  function buildCodewords(bytes, spec) {
    const data = encodeDataBits(bytes, spec);
    const dataBlocks = [];
    const ecBlocks = [];
    for (let b = 0; b < spec.blocks; b++) {
      const slice = data.slice(b * spec.dataPerBlock, (b + 1) * spec.dataPerBlock);
      dataBlocks.push(slice);
      ecBlocks.push(rsEncode(slice, spec.ecPerBlock));
    }
    const codewords = [];
    for (let i = 0; i < spec.dataPerBlock; i++) {
      for (let b = 0; b < spec.blocks; b++) codewords.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecPerBlock; i++) {
      for (let b = 0; b < spec.blocks; b++) codewords.push(ecBlocks[b][i]);
    }
    return codewords;
  }

  function createMatrix(spec) {
    const n = spec.size;
    const m = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
    const isFunc = Array.from({ length: n }, () => new Uint8Array(n));

    const setFunc = (r, c, val) => {
      if (r >= 0 && r < n && c >= 0 && c < n) {
        m[r][c] = val;
        isFunc[r][c] = 1;
      }
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= n || c < 0 || c >= n) continue;
          const on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r, c, on ? 1 : 0);
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      setFunc(6, i, i % 2 === 0 ? 1 : 0);
      setFunc(i, 6, i % 2 === 0 ? 1 : 0);
    }

    // Alignment patterns
    for (let i = 0; i < spec.align.length; i++) {
      for (let j = 0; j < spec.align.length; j++) {
        const cr = spec.align[i], cc = spec.align[j];
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const on = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(cr + dr, cc + dc, on ? 1 : 0);
          }
        }
      }
    }

    // Reserve format info & dark module
    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) setFunc(8, i, 0);
      if (!isFunc[i][8]) setFunc(i, 8, 0);
    }
    for (let i = 0; i < 8; i++) {
      if (!isFunc[8][n - 1 - i]) setFunc(8, n - 1 - i, 0);
      if (!isFunc[n - 1 - i][8]) setFunc(n - 1 - i, 8, 0);
    }
    setFunc(n - 8, 8, 1); // Dark module

    return { m, isFunc, n };
  }

  function placeData(mat, codewords) {
    const { m, isFunc, n } = mat;
    const bits = [];
    codewords.forEach(cw => {
      for (let i = 7; i >= 0; i--) bits.push((cw >> i) & 1);
    });
    let bitIdx = 0;
    let up = true;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let step = 0; step < n; step++) {
        const r = up ? (n - 1 - step) : step;
        for (let lr = 0; lr < 2; lr++) {
          const c = right - lr;
          if (!isFunc[r][c]) {
            m[r][c] = bitIdx < bits.length ? bits[bitIdx++] : 0;
          }
        }
      }
      up = !up;
    }
  }

  function maskBit(maskId, r, c) {
    switch (maskId) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
      case 6: return (((r * c) % 2 + (r * c) % 3) % 2) === 0;
      default: return (((r + c) % 2 + (r * c) % 3) % 2) === 0;
    }
  }

  function formatBitsM(maskId) {
    const data = (0b00 << 3) | (maskId & 7); // ECC M = 00
    let rem = data << 10;
    for (let i = 14; i >= 10; i--) {
      if ((rem >> i) & 1) rem ^= (0x537 << (i - 10));
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function applyMaskAndFormat(mat, maskId) {
    const { m, isFunc, n } = mat;
    const out = m.map(row => Int8Array.from(row));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!isFunc[r][c] && maskBit(maskId, r, c)) out[r][c] ^= 1;
      }
    }
    const fmt = formatBitsM(maskId);
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1;
      // Copy 1 (quanh finder trên-trái: bit 0 tại [0,8] .. bit 14 tại [8,0])
      if (i < 6) out[i][8] = bit;
      else if (i === 6) out[7][8] = bit;
      else if (i === 7) out[8][8] = bit;
      else if (i === 8) out[8][7] = bit;
      else out[8][14 - i] = bit;

      // Copy 2 (bit 0..7 tại hàng 8 bên phải, bit 8..14 tại cột 8 bên dưới)
      if (i < 8) out[8][n - 1 - i] = bit;
      else out[n - 15 + i][8] = bit;
    }
    return out;
  }

  function penaltyScore(grid) {
    const n = grid.length;
    let score = 0;
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (grid[r][c] === grid[r][c - 1]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (grid[r][c] === grid[r - 1][c]) run++;
        else { if (run >= 5) score += 3 + (run - 5); run = 1; }
      }
      if (run >= 5) score += 3 + (run - 5);
    }
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = grid[r][c];
        if (v === grid[r + 1][c] && v === grid[r][c + 1] && v === grid[r + 1][c + 1]) score += 3;
      }
    }
    return score;
  }

  function generateMatrix(text) {
    const bytes = utf8Bytes(String(text || ''));
    let spec = null;
    for (let v = 1; v < VERSIONS_M.length; v++) {
      const cap = VERSIONS_M[v].dataPerBlock * VERSIONS_M[v].blocks - 2;
      if (bytes.length <= cap) { spec = VERSIONS_M[v]; break; }
    }
    if (!spec) spec = VERSIONS_M[VERSIONS_M.length - 1];

    const mat = createMatrix(spec);
    placeData(mat, buildCodewords(bytes, spec));

    let bestGrid = null;
    let bestScore = Infinity;
    for (let mask = 0; mask < 8; mask++) {
      const candidate = applyMaskAndFormat(mat, mask);
      const sc = penaltyScore(candidate);
      if (sc < bestScore) {
        bestScore = sc;
        bestGrid = candidate;
      }
    }
    return bestGrid;
  }

  function toSvg(text, pxSize = 152) {
    const grid = generateMatrix(text);
    const n = grid.length;
    const quiet = 2;
    const dim = n + quiet * 2;
    const rects = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (grid[r][c] === 1) {
          rects.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dim} ${dim}" width="${pxSize}" height="${pxSize}" shape-rendering="crispEdges" role="img" aria-label="Mã QR chia sẻ trang web"><rect width="${dim}" height="${dim}" fill="#ffffff"/><path d="${rects.join('')}" fill="#0f172a"/></svg>`;
  }

  return { toSvg, generateMatrix };
})();
