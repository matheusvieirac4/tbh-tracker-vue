import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { buildIconDB } from '@/utils/scannerCV.js'

const SCAN_LS    = 'tbh_scan'
const PRICES_API = '/api/prices'

export const RARITIES = ['COMMON','UNCOMMON','RARE','LEGENDARY','IMMORTAL','ARCANA','BEYOND','CELESTIAL','DIVINE','COSMIC']

export const useScannerStore = defineStore('scanner', () => {
  const cvReady   = ref(false)
  const dbLoaded  = ref(false)
  const dbLoading = ref(false)

  const iconDB    = ref({})
  const itemNames = ref({})
  const marketMap = ref({})

  const scanItems     = ref([])
  const lastScanTs    = ref(null)
  const scanning      = ref(false)
  const statusMsg     = ref('')
  const statusVisible = ref(false)

  let priceCache  = null
  let _canvas     = null
  let _worker     = null
  // Plain (non-reactive) copies for postMessage — Vue Proxy can't be structured-cloned
  let _rawIconDB    = {}
  let _rawItemNames = {}
  let _rawMarketMap = {}

  // ── Worker setup ─────────────────────────────────────────────────────────
  function _initWorker() {
    if (_worker) return
    _worker = new Worker('/scanner-worker.js')
    _worker.onmessage = (e) => {
      if (e.data.type === 'ready') {
        cvReady.value = true
      }
    }
    _worker.onerror = (err) => {
      console.error('Scanner worker error:', err)
    }
  }

  // ── Persistence ──────────────────────────────────────────────────────────
  function loadState() {
    try {
      const raw  = JSON.parse(localStorage.getItem(SCAN_LS) || '{}')
      const items = Array.isArray(raw) ? raw : (raw.items || [])
      if (items.length) scanItems.value = items
      lastScanTs.value = Array.isArray(raw) ? null : (raw.ts || null)
    } catch {}
  }

  function saveState() {
    try {
      const ts = lastScanTs.value || Date.now()
      lastScanTs.value = ts
      localStorage.setItem(SCAN_LS, JSON.stringify({ items: scanItems.value, ts }))
    } catch {}
  }

  // ── Init ─────────────────────────────────────────────────────────────────
  function setCanvas(el) {
    _canvas = el
    _initWorker()
    // Icon DB loading uses canvas 2D only — no need to wait for OpenCV
    _loadIconDB()
  }

  async function _loadIconDB() {
    if (dbLoaded.value || dbLoading.value) return
    dbLoading.value = true
    try {
      const [mfRes, nmRes, mmRes] = await Promise.all([
        fetch('/icons_manifest.json'),
        fetch('/items_names.json'),
        fetch('/icon_market_map.json'),
      ])
      const manifest    = await mfRes.json()
      _rawItemNames     = await nmRes.json()
      _rawMarketMap     = await mmRes.json()
      itemNames.value   = _rawItemNames
      marketMap.value   = _rawMarketMap
      if (_canvas) {
        _rawIconDB    = await buildIconDB(manifest, _canvas)
        iconDB.value  = _rawIconDB
      }
      dbLoaded.value = true
    } catch (e) {
      console.error('loadIconDB:', e)
    } finally {
      dbLoading.value = false
    }
  }

  // ── Price helpers ────────────────────────────────────────────────────────
  function _isPriceCacheEmpty() {
    return !priceCache?.items || Object.keys(priceCache.items).length === 0
  }

  function _buildMarketName(name, rarity, file) {
    const isGear = file && !file.startsWith('Item_')
    if (!isGear || !rarity || rarity === 'COMMON') return name
    const r = rarity.charAt(0) + rarity.slice(1).toLowerCase()
    return `${name} (${r}) A`
  }

  function _lookupPrice(name, rarity, file) {
    const items = priceCache?.items || {}
    const icon  = file ? file.replace('.png', '') : ''
    const isGear = file && !file.startsWith('Item_')
    const rc = rarity && rarity !== 'COMMON' ? rarity.charAt(0) + rarity.slice(1).toLowerCase() : null

    if (icon && rarity && rarity !== 'COMMON') {
      const mapped = _rawMarketMap[`${icon}|${rarity}`]
      if (mapped && items[mapped]) return { marketName: mapped, priceData: items[mapped] }
    }
    if (isGear && rc) {
      for (const v of ['A','B','C','D']) {
        const key = `${name} (${rc}) ${v}`
        if (items[key]) return { marketName: key, priceData: items[key] }
      }
    }
    if (items[name]) return { marketName: name, priceData: items[name] }
    return { marketName: _buildMarketName(name, rarity, file), priceData: null }
  }

  function _fmt(priceData, rates) {
    if (!priceData) return { priceBRL: null, medianBRL: null, priceUSD: null }
    const brlRate = rates?.BRL || 1, usdRate = rates?.USD || 1
    const fmt    = (c, r) => c ? 'R$ ' + (c / 100 * (r / usdRate)).toFixed(2).replace('.', ',') : null
    const fmtUSD = c => c ? '$ ' + (c / 100).toFixed(2) : null
    return {
      priceBRL:  fmt(priceData.lowestCents, brlRate),
      medianBRL: fmt(priceData.medianCents, brlRate),
      priceUSD:  fmtUSD(priceData.lowestCents),
    }
  }

  async function _ensureCache() {
    if (priceCache && !_isPriceCacheEmpty()) return
    try { const r = await fetch(PRICES_API); priceCache = await r.json() }
    catch { priceCache = { items: {}, rates: {} } }
  }

  async function _fetchItemPrice(name, rarity, file) {
    try {
      const p = new URLSearchParams({ name })
      if (rarity && rarity !== 'COMMON' && rarity !== 'UNKNOWN') p.set('rarity', rarity)
      // Strip .png — icon_market_map.json keys don't have extension
      if (file) p.set('icon', file.replace('.png', ''))
      p.set('isGear', 'true')
      const url = PRICES_API + '?' + p.toString()
      const r = await fetch(url)
      const d = await r.json()
      console.log('[price]', name, rarity, '->', d)
      if (!d.brl && !d.usd) return null
      return { priceBRL: d.brl || null, medianBRL: d.median || null, priceUSD: d.usd || null, marketName: d.resolvedName || name }
    } catch (e) { console.warn('[price] fetch error', e); return null }
  }

  function _setStatus(msg) { statusMsg.value = msg; statusVisible.value = true }
  function _hideStatus()   { statusVisible.value = false }

  // ── Scan (runs in Web Worker — won't freeze the tab) ──────────────────────
  async function startScan(uploadImg) {
    if (!uploadImg) return { error: 'Nenhuma imagem carregada' }
    if (!cvReady.value) return { error: 'OpenCV ainda carregando, aguarde' }
    if (!dbLoaded.value) return { error: 'Banco de ícones ainda carregando, aguarde' }

    scanning.value = true
    _setStatus('Detectando grid...')

    // Get ImageData on main thread (canvas → pixel buffer)
    _canvas.width  = uploadImg.width
    _canvas.height = uploadImg.height
    _canvas.getContext('2d').drawImage(uploadImg, 0, 0)
    const imgData = _canvas.getContext('2d').getImageData(0, 0, uploadImg.width, uploadImg.height)

    // Off-load heavy CV work to worker
    let results
    try {
      results = await new Promise((resolve, reject) => {
        const handler = (e) => {
          if (e.data.type === 'result') { _worker.removeEventListener('message', handler); resolve(e.data.results) }
          if (e.data.type === 'error')  { _worker.removeEventListener('message', handler); reject(new Error(e.data.message)) }
        }
        _worker.addEventListener('message', handler)
        // Transfer the pixel ArrayBuffer (zero-copy)
        _worker.postMessage({
          type: 'scan',
          pixels: imgData.data.buffer,
          width: uploadImg.width,
          height: uploadImg.height,
          iconDB: _rawIconDB,
          itemNames: _rawItemNames,
        }, [imgData.data.buffer])
      })
    } catch (e) {
      _hideStatus(); scanning.value = false
      return { error: 'Erro no scan: ' + e.message }
    }

    if (!results.length) { _hideStatus(); scanning.value = false; return { empty: true } }

    _setStatus('Buscando preços...')
    await _ensureCache()

    if (_isPriceCacheEmpty()) {
      const newItems = results.map((r, i) => ({
        id: Date.now() + i, name: r.name, file: r.file, rarity: r.rarity,
        matchPct: r.matchPct, quantity: 1,
        marketName: _buildMarketName(r.name, r.rarity, r.file),
        priceBRL: null, medianBRL: null, priceUSD: null,
      }))
      scanItems.value = [...scanItems.value, ...newItems]
      saveState(); scanning.value = false
      let done = 0
      await Promise.allSettled(newItems.map(async item => {
        const p = await _fetchItemPrice(item.name, item.rarity, item.file)
        done++; _setStatus(`Preços: ${done}/${newItems.length}...`)
        if (p) {
          const idx = scanItems.value.findIndex(i => i.id === item.id)
          if (idx >= 0) scanItems.value[idx] = { ...scanItems.value[idx], ...p }
          saveState()
        }
      }))
      _hideStatus()
    } else {
      const newItems = results.map((r, i) => {
        const { marketName, priceData } = _lookupPrice(r.name, r.rarity, r.file)
        return { id: Date.now() + i, name: r.name, marketName, file: r.file, rarity: r.rarity, matchPct: r.matchPct, quantity: 1, ..._fmt(priceData, priceCache.rates) }
      })
      scanItems.value = [...scanItems.value, ...newItems]
      saveState(); _hideStatus(); scanning.value = false
    }
    lastScanTs.value = Date.now()
    return { ok: true }
  }

  // ── Manual add ────────────────────────────────────────────────────────────
  async function addManual(name, qty = 1) {
    if (!name) return false
    await _ensureCache()
    const file = Object.keys(itemNames.value).find(k => itemNames.value[k].toLowerCase() === name.toLowerCase())
    const { marketName, priceData } = _lookupPrice(name, 'COMMON', file || null)
    scanItems.value.push({ id: Date.now(), name, marketName, file: file || null, rarity: 'COMMON', matchPct: 100, quantity: qty, ..._fmt(priceData, priceCache?.rates) })
    saveState(); return true
  }

  // ── Edit ─────────────────────────────────────────────────────────────────
  async function editItem(id, newName, newRarity) {
    await _ensureCache()
    const cur  = scanItems.value.find(i => i.id === id)
    const file = Object.keys(itemNames.value).find(k => itemNames.value[k].toLowerCase() === newName.toLowerCase()) || cur?.file
    const { marketName, priceData } = _lookupPrice(newName, newRarity, file || null)
    const idx = scanItems.value.findIndex(i => i.id === id)
    if (idx < 0) return
    scanItems.value[idx] = { ...scanItems.value[idx], name: newName, rarity: newRarity, file: file || cur?.file, marketName, ..._fmt(priceData, priceCache?.rates) }
    saveState()
  }

  // ── Remove / Clear ────────────────────────────────────────────────────────
  function removeItem(id) { scanItems.value = scanItems.value.filter(i => i.id !== id); saveState() }
  function clearAll()     { scanItems.value = []; saveState() }

  // ── Totals ────────────────────────────────────────────────────────────────
  const totalBRL = computed(() => {
    const p = s => parseFloat((s || '').replace(/[^0-9,]/g, '').replace(',', '.')) || 0
    return scanItems.value.reduce((a, i) => a + p(i.priceBRL) * (i.quantity || 1), 0)
  })
  const totalUSD = computed(() => {
    const q = s => parseFloat((s || '').replace(/[^0-9.]/g, '')) || 0
    return scanItems.value.reduce((a, i) => a + q(i.priceUSD) * (i.quantity || 1), 0)
  })

  return {
    cvReady, dbLoaded, dbLoading,
    scanItems, lastScanTs, scanning, statusMsg, statusVisible,
    totalBRL, totalUSD,
    loadState, setCanvas,
    startScan, addManual, editItem, removeItem, clearAll,
    get itemNamesList() { return Object.values(itemNames.value) },
  }
})
