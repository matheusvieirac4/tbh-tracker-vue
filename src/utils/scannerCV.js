// OpenCV-powered inventory scanner — pure functions (no DOM, no store)

export function resizeBGR(bgrMat, x, y, w, h, size) {
  const out = new Uint8Array(size * size * 3)
  for (let oy = 0; oy < size; oy++) {
    for (let ox = 0; ox < size; ox++) {
      const sx = Math.min(Math.floor(ox * w / size) + x, bgrMat.cols - 1)
      const sy = Math.min(Math.floor(oy * h / size) + y, bgrMat.rows - 1)
      const si = (sy * bgrMat.cols + sx) * 3
      const di = (oy * size + ox) * 3
      out[di] = bgrMat.data[si]; out[di + 1] = bgrMat.data[si + 1]; out[di + 2] = bgrMat.data[si + 2]
    }
  }
  return out
}

export function detectRarity(bgrMat, cx, cy, size) {
  const col = 4 * size / 38 | 0, colE = 30 * size / 38 | 0
  const r0 = 1 * size / 38 | 0, r1 = 18 * size / 38 | 0
  let R = 120, G = 120, B = 120
  for (let row = r0; row <= r1; row++) {
    let sR = 0, sG = 0, sB = 0, cnt = 0
    for (let c = col; c <= colE; c++) {
      const x = cx + c, y = cy + row
      if (x >= bgrMat.cols || y >= bgrMat.rows) continue
      const i = (y * bgrMat.cols + x) * 3
      sR += bgrMat.data[i + 2]; sG += bgrMat.data[i + 1]; sB += bgrMat.data[i]; cnt++
    }
    if (cnt) {
      const mr = sR / cnt, mg = sG / cnt, mb = sB / cnt, mx = Math.max(mr, mg, mb)
      if (mx - Math.min(mr, mg, mb) > 20 && mx > 40) { R = mr; G = mg; B = mb; break }
    }
  }
  const rarities = [
    { n: 'UNCOMMON',  r: 50,  g: 255, b: 50  },
    { n: 'RARE',      r: 50,  g: 100, b: 255  },
    { n: 'LEGENDARY', r: 255, g: 150, b: 0    },
    { n: 'IMMORTAL',  r: 255, g: 50,  b: 50   },
    { n: 'ARCANA',    r: 77,  g: 23,  b: 100  },
    { n: 'BEYOND',    r: 255, g: 50,  b: 150  },
    { n: 'CELESTIAL', r: 185, g: 227, b: 241  },
    { n: 'DIVINE',    r: 255, g: 255, b: 50   },
    { n: 'COSMIC',    r: 255, g: 255, b: 255  },
  ]
  const mx = Math.max(R, G, B)
  if (mx - Math.min(R, G, B) < 40 || mx < 20) return mx > 180 ? 'CELESTIAL' : 'COMMON'
  const sc = 255 / Math.max(1, mx)
  const nr = R * sc, ng = G * sc, nb = B * sc
  let best = 'COMMON', bestD = Infinity
  for (const rar of rarities) {
    const rs = 255 / Math.max(1, Math.max(rar.r, rar.g, rar.b))
    const d = (nr - rar.r * rs) ** 2 + (ng - rar.g * rs) ** 2 + (nb - rar.b * rs) ** 2
    if (d < bestD) { bestD = d; best = rar.n }
  }
  return best
}

// Full OpenCV scan — returns [{file, name, rarity, matchPct, dist}]
export function scanInventory(canvas, iconDB, itemNames) {
  const cv  = window.cv
  const src = cv.imread(canvas)
  const bgr = new cv.Mat()
  cv.cvtColor(src, bgr, cv.COLOR_RGBA2BGR, 0)

  const cols = bgr.cols, rows = bgr.rows
  const colG = new Float32Array(cols)
  const rowG = new Float32Array(rows)

  for (let x = 0; x < cols; x++) {
    let s = 0
    for (let y = 0; y < rows - 1; y++) {
      const i1 = (y * cols + x) * 3, i2 = ((y + 1) * cols + x) * 3
      s += Math.abs(bgr.data[i1] - bgr.data[i2]) + Math.abs(bgr.data[i1 + 1] - bgr.data[i2 + 1]) + Math.abs(bgr.data[i1 + 2] - bgr.data[i2 + 2])
    }
    colG[x] = s
  }
  for (let y = 0; y < rows; y++) {
    let s = 0
    for (let x = 0; x < cols - 1; x++) {
      const i1 = (y * cols + x) * 3, i2 = (y * cols + x + 1) * 3
      s += Math.abs(bgr.data[i1] - bgr.data[i2]) + Math.abs(bgr.data[i1 + 1] - bgr.data[i2 + 1]) + Math.abs(bgr.data[i1 + 2] - bgr.data[i2 + 2])
    }
    rowG[y] = s
  }

  function findSize(grad) {
    let best = 38, bestS = Infinity
    for (let n = 30; n <= 100; n++) {
      let sum = 0, cnt = 0
      for (let i = 0; i < grad.length - n; i++) { sum += Math.abs(grad[i] - grad[i + n]); cnt++ }
      const s = cnt > 0 ? sum / cnt : Infinity
      if (s < bestS) { bestS = s; best = n }
    }
    return best
  }

  const sz = Math.min(findSize(colG), findSize(rowG))
  const cellSize = (sz < 30 || sz > 100) ? 38 : sz

  function findStart(grad, size) {
    const ph = new Float32Array(size)
    for (let p = 0; p < size; p++) {
      let s = 0, c = 0
      for (let i = p; i < grad.length; i += size) { s += grad[i]; c++ }
      ph[p] = c > 0 ? s / c : Infinity
    }
    let mn = Infinity, mi = 0
    for (let i = 0; i < size; i++) if (ph[i] < mn) { mn = ph[i]; mi = i }
    const th = 1.5 * mn + 100 * (mn === 0)
    let lo = mi, hi = mi
    while (ph[((lo - 1) + size) % size] <= th && mi - lo < size / 2) lo--
    while (ph[(hi + 1) % size] <= th && hi - mi < size / 2) hi++
    return ((Math.floor((lo + hi) / 2)) + size) % size
  }

  const sx = findStart(colG, cellSize)
  const sy = findStart(rowG, cellSize)

  function gridLines(start, total, size) {
    const lines = []; let p = start
    while (p - size >= 0) p -= size
    for (; p < total + 5; p += size) lines.push(p)
    return lines
  }

  function lineColors(lines, axis) {
    return lines.map(pos => {
      let r = 0, g = 0, b = 0, cnt = 0
      for (let d = -1; d <= 1; d++) {
        const p = pos + d
        if (p < 0) continue
        if (axis === 'x' && p >= cols) continue
        if (axis === 'y' && p >= rows) continue
        const lim = axis === 'x' ? rows : cols
        for (let q = 0; q < lim; q++) {
          const idx = axis === 'x' ? (q * cols + p) * 3 : (p * cols + q) * 3
          r += bgr.data[idx + 2]; g += bgr.data[idx + 1]; b += bgr.data[idx]; cnt++
        }
      }
      return { pos, r: cnt ? r / cnt : 0, g: cnt ? g / cnt : 0, b: cnt ? b / cnt : 0 }
    })
  }

  function filterLines(lcs) {
    lcs.forEach(l => { const t = l.r + l.g + l.b; l.nr = t ? l.r / t : 1 / 3; l.ng = t ? l.g / t : 1 / 3; l.nb = t ? l.b / t : 1 / 3 })
    const med = arr => [...arr].sort((a, b) => a - b)[arr.length >> 1]
    const mr = med(lcs.map(l => l.nr)), mg = med(lcs.map(l => l.ng)), mb = med(lcs.map(l => l.nb))
    lcs.forEach(l => { const dr = l.nr - mr, dg = l.ng - mg, db = l.nb - mb; l.dist = Math.sqrt(dr * dr + dg * dg + db * db) })
    const md = med(lcs.map(l => l.dist))
    const th = Math.min(Math.max(4 * md, 0.1), 0.2)
    return lcs.filter(l => l.dist <= th).map(l => l.pos)
  }

  const xLines = filterLines(lineColors(gridLines(sx, cols, cellSize), 'x'))
  const yLines = filterLines(lineColors(gridLines(sy, rows, cellSize), 'y'))

  const results   = []
  const iconFiles = Object.keys(iconDB)
  const margin    = Math.round(0.1 * cellSize)
  const refSize   = 32
  const matchSize = 34

  for (let yi = 0; yi < yLines.length - 1; yi++) {
    for (let xi = 0; xi < xLines.length - 1; xi++) {
      const cx = xLines[xi], cy = yLines[yi]
      const cw = Math.min(cellSize, cols - cx), ch = Math.min(cellSize, rows - cy)
      if (cw <= 0 || ch <= 0) continue

      let dark = 0, tot = 0
      for (let y = cy + margin; y < cy + ch - margin; y += 2)
        for (let x = cx + margin; x < cx + cw - margin; x += 2) {
          const i = (y * cols + x) * 3
          if (Math.max(bgr.data[i], bgr.data[i + 1], bgr.data[i + 2]) < 20) dark++
          tot++
        }
      if (tot > 0 && dark / tot > 0.90) continue

      const rarity = detectRarity(bgr, cx, cy, cellSize)

      const x0 = cx + margin, y0 = cy + margin
      const x1 = Math.min(cx + cw - margin, cols), y1 = Math.min(cy + ch - margin, rows)
      const cell = resizeBGR(bgr, x0, y0, x1 - x0, y1 - y0, matchSize)

      let bestFile = null, bestDist = Infinity
      for (const f of iconFiles) {
        const icon = iconDB[f]
        let opaque = 0
        for (let p = 0; p < 1024; p++) if (icon.alpha[p] > 10) opaque++
        if (opaque < 20) continue

        let minD = Infinity
        for (let oy = 0; oy <= 2; oy++) for (let ox = 0; ox <= 2; ox++) {
          let d = 0, dQ = 0, nA = 0, nB = 0, nAQ = 0, nBQ = 0
          for (let py = 0; py < refSize; py++) for (let px = 0; px < refSize; px++) {
            if (icon.alpha[py * refSize + px] < 10) continue
            const ci = (oy + py) * matchSize + (ox + px)
            if (ci * 3 + 2 >= cell.length) continue
            const cR = cell[ci * 3 + 2], cG = cell[ci * 3 + 1], cB = cell[ci * 3]
            const iR = icon.bgr[py * refSize * 3 + px * 3 + 2]
            const iG = icon.bgr[py * refSize * 3 + px * 3 + 1]
            const iB = icon.bgr[py * refSize * 3 + px * 3]
            const dd = (cR - iR) ** 2 + (cG - iG) ** 2 + (cB - iB) ** 2
            nA += cR * cR + cG * cG + cB * cB; nB += iR * iR + iG * iG + iB * iB; d += dd
            if (px < 16 && py < 16) { nAQ += cR * cR + cG * cG + cB * cB; nBQ += iR * iR + iG * iG + iB * iB; dQ += dd }
          }
          const n = Math.sqrt(nA * nB), s = n ? d / n : Infinity
          const nq = Math.sqrt(nAQ * nBQ), sq = nq ? dQ / nq : Infinity
          const combined = sq === Infinity ? s : s === Infinity ? sq : (s + sq) / 2
          if (combined < minD) minD = combined
        }
        if (minD < bestDist) { bestDist = minD; bestFile = f }
      }

      if (bestFile) {
        const matchPct = Math.max(0, Math.round(100 - bestDist * 100))
        if (matchPct >= 35) results.push({
          file: bestFile,
          name: itemNames[bestFile] || bestFile.replace('.png', ''),
          rarity, matchPct, dist: bestDist,
        })
      }
    }
  }

  bgr.delete(); src.delete()
  return results
}

// Load icon DB into BGR+alpha arrays from the canvas
export async function buildIconDB(manifest, canvasEl) {
  canvasEl.width = 32; canvasEl.height = 32
  const ctx = canvasEl.getContext('2d', { willReadFrequently: true })
  const iconDB = {}

  const imgs = await Promise.all(manifest.map(f => new Promise(res => {
    const img = new Image()
    img.src = '/icons/' + f
    img.onload  = () => res({ f, img })
    img.onerror = () => res({ f, img: null })
  })))

  for (const { f, img } of imgs) {
    if (!img) continue
    ctx.imageSmoothingEnabled = false
    ctx.clearRect(0, 0, 32, 32)
    ctx.drawImage(img, 0, 0, 32, 32)
    const d     = ctx.getImageData(0, 0, 32, 32).data
    const bgr   = new Uint8Array(32 * 32 * 3)
    const alpha = new Uint8Array(32 * 32)
    for (let i = 0; i < 1024; i++) {
      bgr[i * 3]     = d[i * 4 + 2]
      bgr[i * 3 + 1] = d[i * 4 + 1]
      bgr[i * 3 + 2] = d[i * 4]
      alpha[i]        = d[i * 4 + 3]
    }
    iconDB[f] = { bgr, alpha }
  }
  return iconDB
}
