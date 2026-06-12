/* TBH Scanner — Web Worker (classic, auto-loaded by scanner store) */
'use strict';

var cv = null;

// OpenCV.js usa Module.onRuntimeInitialized para sinalizar que o WASM está pronto
self.Module = {
  onRuntimeInitialized: function () {
    cv = self.cv;
    self.postMessage({ type: 'ready' });
  }
};

importScripts('https://docs.opencv.org/4.8.0/opencv.js');

// ── CV helpers (mirror of scannerCV.js, runs in worker) ──────────────────

function resizeBGR(bgrMat, x, y, w, h, size) {
  var out = new Uint8Array(size * size * 3);
  for (var oy = 0; oy < size; oy++) {
    for (var ox = 0; ox < size; ox++) {
      var sx = Math.min(Math.floor(ox * w / size) + x, bgrMat.cols - 1);
      var sy = Math.min(Math.floor(oy * h / size) + y, bgrMat.rows - 1);
      var si = (sy * bgrMat.cols + sx) * 3;
      var di = (oy * size + ox) * 3;
      out[di] = bgrMat.data[si];
      out[di + 1] = bgrMat.data[si + 1];
      out[di + 2] = bgrMat.data[si + 2];
    }
  }
  return out;
}

function detectRarity(bgrMat, cx, cy, size) {
  var col = (4 * size / 38) | 0, colE = (30 * size / 38) | 0;
  var r0 = (1 * size / 38) | 0, r1 = (18 * size / 38) | 0;
  var R = 120, G = 120, B = 120;
  for (var row = r0; row <= r1; row++) {
    var sR = 0, sG = 0, sB = 0, cnt = 0;
    for (var c = col; c <= colE; c++) {
      var x = cx + c, y = cy + row;
      if (x >= bgrMat.cols || y >= bgrMat.rows) continue;
      var i = (y * bgrMat.cols + x) * 3;
      sR += bgrMat.data[i + 2]; sG += bgrMat.data[i + 1]; sB += bgrMat.data[i]; cnt++;
    }
    if (cnt) {
      var mr = sR / cnt, mg = sG / cnt, mb = sB / cnt, mx = Math.max(mr, mg, mb);
      if (mx - Math.min(mr, mg, mb) > 20 && mx > 40) { R = mr; G = mg; B = mb; break; }
    }
  }
  var rarities = [
    { n: 'UNCOMMON',  r: 50,  g: 255, b: 50  },
    { n: 'RARE',      r: 50,  g: 100, b: 255  },
    { n: 'LEGENDARY', r: 255, g: 150, b: 0    },
    { n: 'IMMORTAL',  r: 255, g: 50,  b: 50   },
    { n: 'ARCANA',    r: 77,  g: 23,  b: 100  },
    { n: 'BEYOND',    r: 255, g: 50,  b: 150  },
    { n: 'CELESTIAL', r: 185, g: 227, b: 241  },
    { n: 'DIVINE',    r: 255, g: 255, b: 50   },
    { n: 'COSMIC',    r: 255, g: 255, b: 255  },
  ];
  var mxc = Math.max(R, G, B);
  if (mxc - Math.min(R, G, B) < 40 || mxc < 20) return mxc > 180 ? 'CELESTIAL' : 'COMMON';
  var sc = 255 / Math.max(1, mxc);
  var nr = R * sc, ng = G * sc, nb = B * sc;
  var best = 'COMMON', bestD = Infinity;
  for (var k = 0; k < rarities.length; k++) {
    var rar = rarities[k];
    var rs = 255 / Math.max(1, Math.max(rar.r, rar.g, rar.b));
    var d = Math.pow(nr - rar.r * rs, 2) + Math.pow(ng - rar.g * rs, 2) + Math.pow(nb - rar.b * rs, 2);
    if (d < bestD) { bestD = d; best = rar.n; }
  }
  return best;
}

function scanInventoryFromPixels(pixels, width, height, iconDB, itemNames) {
  // Build BGR Mat from RGBA pixel data
  var src = cv.matFromArray(height, width, cv.CV_8UC4, new Uint8Array(pixels));
  var bgr = new cv.Mat();
  cv.cvtColor(src, bgr, cv.COLOR_RGBA2BGR, 0);

  var cols = bgr.cols, rows = bgr.rows;
  var colG = new Float32Array(cols);
  var rowG = new Float32Array(rows);

  for (var x = 0; x < cols; x++) {
    var s = 0;
    for (var y = 0; y < rows - 1; y++) {
      var i1 = (y * cols + x) * 3, i2 = ((y + 1) * cols + x) * 3;
      s += Math.abs(bgr.data[i1] - bgr.data[i2]) + Math.abs(bgr.data[i1+1] - bgr.data[i2+1]) + Math.abs(bgr.data[i1+2] - bgr.data[i2+2]);
    }
    colG[x] = s;
  }
  for (var y2 = 0; y2 < rows; y2++) {
    var s2 = 0;
    for (var x2 = 0; x2 < cols - 1; x2++) {
      var j1 = (y2 * cols + x2) * 3, j2 = (y2 * cols + x2 + 1) * 3;
      s2 += Math.abs(bgr.data[j1] - bgr.data[j2]) + Math.abs(bgr.data[j1+1] - bgr.data[j2+1]) + Math.abs(bgr.data[j1+2] - bgr.data[j2+2]);
    }
    rowG[y2] = s2;
  }

  function findSize(grad) {
    var best = 38, bestS = Infinity;
    for (var n = 30; n <= 100; n++) {
      var sum = 0, cnt = 0;
      for (var i = 0; i < grad.length - n; i++) { sum += Math.abs(grad[i] - grad[i + n]); cnt++; }
      var score = cnt > 0 ? sum / cnt : Infinity;
      if (score < bestS) { bestS = score; best = n; }
    }
    return best;
  }

  var sz = Math.min(findSize(colG), findSize(rowG));
  var cellSize = (sz < 30 || sz > 100) ? 38 : sz;

  function findStart(grad, size) {
    var ph = new Float32Array(size);
    for (var p = 0; p < size; p++) {
      var s = 0, c = 0;
      for (var i = p; i < grad.length; i += size) { s += grad[i]; c++; }
      ph[p] = c > 0 ? s / c : Infinity;
    }
    var mn = Infinity, mi = 0;
    for (var i = 0; i < size; i++) if (ph[i] < mn) { mn = ph[i]; mi = i; }
    var th = 1.5 * mn + 100 * (mn === 0);
    var lo = mi, hi = mi;
    while (ph[((lo - 1) + size) % size] <= th && mi - lo < size / 2) lo--;
    while (ph[(hi + 1) % size] <= th && hi - mi < size / 2) hi++;
    return ((Math.floor((lo + hi) / 2)) + size) % size;
  }

  var sx = findStart(colG, cellSize);
  var sy = findStart(rowG, cellSize);

  function gridLines(start, total, size) {
    var lines = [], p = start;
    while (p - size >= 0) p -= size;
    for (; p < total + 5; p += size) lines.push(p);
    return lines;
  }

  function lineColors(lines, axis) {
    return lines.map(function(pos) {
      var r = 0, g = 0, b = 0, cnt = 0;
      for (var d = -1; d <= 1; d++) {
        var pp = pos + d;
        if (pp < 0) continue;
        if (axis === 'x' && pp >= cols) continue;
        if (axis === 'y' && pp >= rows) continue;
        var lim = axis === 'x' ? rows : cols;
        for (var q = 0; q < lim; q++) {
          var idx = axis === 'x' ? (q * cols + pp) * 3 : (pp * cols + q) * 3;
          r += bgr.data[idx + 2]; g += bgr.data[idx + 1]; b += bgr.data[idx]; cnt++;
        }
      }
      return { pos: pos, r: cnt ? r/cnt : 0, g: cnt ? g/cnt : 0, b: cnt ? b/cnt : 0 };
    });
  }

  function filterLines(lcs) {
    lcs.forEach(function(l) { var t = l.r + l.g + l.b; l.nr = t ? l.r/t : 1/3; l.ng = t ? l.g/t : 1/3; l.nb = t ? l.b/t : 1/3; });
    var med = function(arr) { return arr.slice().sort(function(a,b){return a-b;})[arr.length >> 1]; };
    var mr = med(lcs.map(function(l){return l.nr;}));
    var mg = med(lcs.map(function(l){return l.ng;}));
    var mb = med(lcs.map(function(l){return l.nb;}));
    lcs.forEach(function(l) {
      var dr = l.nr - mr, dg = l.ng - mg, db = l.nb - mb;
      l.dist = Math.sqrt(dr*dr + dg*dg + db*db);
    });
    var md = med(lcs.map(function(l){return l.dist;}));
    var th = Math.min(Math.max(4 * md, 0.1), 0.2);
    return lcs.filter(function(l){return l.dist <= th;}).map(function(l){return l.pos;});
  }

  var xLines = filterLines(lineColors(gridLines(sx, cols, cellSize), 'x'));
  var yLines = filterLines(lineColors(gridLines(sy, rows, cellSize), 'y'));

  var results   = [];
  var iconFiles = Object.keys(iconDB);
  var margin    = Math.round(0.1 * cellSize);
  var refSize   = 32;
  var matchSize = 34;

  for (var yi = 0; yi < yLines.length - 1; yi++) {
    for (var xi = 0; xi < xLines.length - 1; xi++) {
      var cx2 = xLines[xi], cy2 = yLines[yi];
      var cw = Math.min(cellSize, cols - cx2), ch = Math.min(cellSize, rows - cy2);
      if (cw <= 0 || ch <= 0) continue;

      var dark = 0, tot = 0;
      for (var dy = cy2 + margin; dy < cy2 + ch - margin; dy += 2)
        for (var dx = cx2 + margin; dx < cx2 + cw - margin; dx += 2) {
          var pi = (dy * cols + dx) * 3;
          if (Math.max(bgr.data[pi], bgr.data[pi+1], bgr.data[pi+2]) < 20) dark++;
          tot++;
        }
      if (tot > 0 && dark / tot > 0.90) continue;

      var rarity = detectRarity(bgr, cx2, cy2, cellSize);

      var x0 = cx2 + margin, y0 = cy2 + margin;
      var x1 = Math.min(cx2 + cw - margin, cols), y1 = Math.min(cy2 + ch - margin, rows);
      var cell = resizeBGR(bgr, x0, y0, x1 - x0, y1 - y0, matchSize);

      var bestFile = null, bestDist = Infinity;
      for (var fi = 0; fi < iconFiles.length; fi++) {
        var f = iconFiles[fi];
        var icon = iconDB[f];
        var opaque = 0;
        for (var p = 0; p < 1024; p++) if (icon.alpha[p] > 10) opaque++;
        if (opaque < 20) continue;

        var minD = Infinity;
        for (var oy = 0; oy <= 2; oy++) for (var ox = 0; ox <= 2; ox++) {
          var dd = 0, dQ = 0, nA = 0, nB = 0, nAQ = 0, nBQ = 0;
          for (var py = 0; py < refSize; py++) for (var px = 0; px < refSize; px++) {
            if (icon.alpha[py * refSize + px] < 10) continue;
            var ci = (oy + py) * matchSize + (ox + px);
            if (ci * 3 + 2 >= cell.length) continue;
            var cR = cell[ci*3+2], cG = cell[ci*3+1], cB = cell[ci*3];
            var iR = icon.bgr[py*refSize*3 + px*3+2];
            var iG = icon.bgr[py*refSize*3 + px*3+1];
            var iB = icon.bgr[py*refSize*3 + px*3];
            var pdd = Math.pow(cR-iR,2) + Math.pow(cG-iG,2) + Math.pow(cB-iB,2);
            nA += cR*cR+cG*cG+cB*cB; nB += iR*iR+iG*iG+iB*iB; dd += pdd;
            if (px < 16 && py < 16) { nAQ += cR*cR+cG*cG+cB*cB; nBQ += iR*iR+iG*iG+iB*iB; dQ += pdd; }
          }
          var n = Math.sqrt(nA * nB), sc2 = n ? dd/n : Infinity;
          var nq = Math.sqrt(nAQ * nBQ), sq = nq ? dQ/nq : Infinity;
          var combined = sq === Infinity ? sc2 : sc2 === Infinity ? sq : (sc2 + sq) / 2;
          if (combined < minD) minD = combined;
        }
        if (minD < bestDist) { bestDist = minD; bestFile = f; }
      }

      if (bestFile) {
        var matchPct = Math.max(0, Math.round(100 - bestDist * 100));
        if (matchPct >= 35) results.push({
          file: bestFile,
          name: itemNames[bestFile] || bestFile.replace('.png', ''),
          rarity: rarity, matchPct: matchPct, dist: bestDist,
        });
      }
    }
  }

  bgr.delete(); src.delete();
  return results;
}

// ── Message handler ───────────────────────────────────────────────────────
self.onmessage = function (e) {
  var data = e.data;
  if (data.type === 'scan') {
    if (!cv) { self.postMessage({ type: 'error', message: 'OpenCV não carregado' }); return; }
    try {
      var results = scanInventoryFromPixels(data.pixels, data.width, data.height, data.iconDB, data.itemNames);
      self.postMessage({ type: 'result', results: results });
    } catch (err) {
      self.postMessage({ type: 'error', message: err.message });
    }
  }
};
