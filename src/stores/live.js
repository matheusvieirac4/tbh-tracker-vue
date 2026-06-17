import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { decryptES3, parsePlayerSave, ES3_DEFAULT_PASSWORD } from '@/utils/es3.js'
import { buildProfileFromPlayer, buildBagSnapshot, buildStashSnapshot, buildRuneSnapshot, buildEquippedSnapshot, buildAllHeroesSnapshot, extractCubeData } from '@/utils/saveMeta.js'
import { useFirebase } from '@/composables/useFirebase.js'
import { ref as dbRef, set, onValue, off, get } from 'firebase/database'
import { useAuthStore } from '@/stores/auth.js'

const LIVE_SESSION_LS = 'tbh-live-session'
const LIVE_DB    = 'tbh-live'
const LIVE_STORE = 'handles'
const LIVE_KEY   = 'saveHandle'
const POLL_MS    = 10000

const APP_STORAGE_VERSION     = '2'
const APP_STORAGE_VERSION_KEY = 'tbh-storage-version'

// Roda imediatamente ao carregar o módulo — antes de qualquer init() ou loadSession()
if (typeof localStorage !== 'undefined') {
  if (localStorage.getItem(APP_STORAGE_VERSION_KEY) !== APP_STORAGE_VERSION) {
    ;['tbh-live-session', 'tbh-auto-tracker-history'].forEach(k => localStorage.removeItem(k))
    localStorage.setItem(APP_STORAGE_VERSION_KEY, APP_STORAGE_VERSION)
  }
}

// ── IndexedDB helpers for persisting file handle ─────────────────────────────
function idb(mode, fn) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(LIVE_DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(LIVE_STORE)
    req.onerror  = () => reject(req.error)
    req.onsuccess = () => {
      const tx    = req.result.transaction(LIVE_STORE, mode)
      const store = tx.objectStore(LIVE_STORE)
      const r     = fn(store)
      tx.oncomplete = () => resolve(r?.result)
      tx.onerror    = () => reject(tx.error)
    }
  })
}
const saveHandle  = h => idb('readwrite', s => s.put(h, LIVE_KEY)).catch(() => {})
const getHandle   = () => idb('readonly',  s => s.get(LIVE_KEY)).catch(() => null)
const clearHandle = () => idb('readwrite', s => s.delete(LIVE_KEY)).catch(() => {})

// ── Helpers ───────────────────────────────────────────────────────────────────
export function liveFmtBig(n) {
  if (n == null || !isFinite(n)) return '—'
  const a = Math.abs(n)
  if (a >= 1e9) return (n / 1e9).toFixed(2) + 'B'
  if (a >= 1e6) return (n / 1e6).toFixed(2) + 'M'
  if (a >= 1e3) return (n / 1e3).toFixed(1) + 'k'
  return Math.round(n).toLocaleString('pt-BR')
}

export function liveFmtDur(ms) {
  const s   = Math.floor(ms / 1000)
  const h   = Math.floor(s / 3600)
  const m   = Math.floor((s % 3600) / 60)
  const sec = s % 60
  if (h) return `${h}h ${m}m`
  if (m) return `${m}m ${sec}s`
  return `${sec}s`
}

// ── Store ─────────────────────────────────────────────────────────────────────
export const useLiveStore = defineStore('live', () => {
  const auth = useAuthStore()

  // Connection state
  const connected    = ref(false)
  const statusKind   = ref('off')   // 'off' | 'wait' | 'on'
  const statusText   = ref('Desconectado')
  const lastReadAt   = ref(null)    // timestamp of last successful file read
  const fssSupported = ref(typeof window !== 'undefined' && typeof window.showOpenFilePicker === 'function')

  // Live metrics (persisted to localStorage)
  const xp      = ref(null)
  const xpTs    = ref(0)
  const xpH     = ref(null)
  const gold    = ref(null)
  const goldTs  = ref(0)
  const goldH   = ref(null)
  const goldNow = ref(0)
  const stage   = ref('—')
  const session = ref({ xp: 0, gold: 0, startTs: 0, ticks: 0 })
  const history = ref([])

  // Gear value (equipped items)
  const gearCents  = ref(null)   // total in BRL cents
  const gearCount  = ref(null)   // total equipped slots with items
  const gearPriced = ref(null)   // how many were priced

  // Inventory value (bag + stash)
  const invCents  = ref(null)
  const invCount  = ref(null)
  const invPriced = ref(null)

  // Cube data (from save)
  const cubeData  = ref({ level: null, expPercent: null })

  // Profile (from save or cloud)
  const profile   = ref(null)   // { meta, stats, party }
  const bag       = ref([])     // [{k,g,ic,n,pt,tr}] — player inventory slots
  const stash     = ref([])     // [{k,g,ic,n,pt,tr}] — stash (baús) slots
  const runes     = ref([])     // [{k,n,ic,lv,max}]
  const equipped   = ref({})    // { heroKey: [{idx, uid, item}] }
  const allHeroes  = ref([])   // [{key, name, cls, level}] — all unlocked

  // "viewing from cloud" (remote viewer)
  const isViewing = ref(false)

  // ── Internal ──────────────────────────────────────────────────────────────
  let _handle     = null
  let _lastMtime  = 0
  let _lastPlayer = null
  let _invAt      = 0
  let _timer      = null
  let _fbRef      = null
  let _wikiItems  = []    // lazy loaded
  let _runeMeta   = []    // lazy loaded

  // ── Persistence ───────────────────────────────────────────────────────────
  function saveSession() {
    try {
      localStorage.setItem(LIVE_SESSION_LS, JSON.stringify({
        xp: xp.value, gold: gold.value, xpTs: xpTs.value, goldTs: goldTs.value,
        xpH: xpH.value, goldH: goldH.value,
        session: session.value, history: history.value,
      }))
    } catch {}
  }

  function loadSession() {
    try {
      const s = JSON.parse(localStorage.getItem(LIVE_SESSION_LS) || 'null')
      if (!s) return
      xp.value     = s.xp     ?? null
      gold.value   = s.gold   ?? null
      xpTs.value   = s.xpTs   || 0
      goldTs.value = s.goldTs || 0
      xpH.value    = s.xpH   ?? null
      goldH.value  = s.goldH ?? null
      if (s.session) session.value = s.session
      if (Array.isArray(s.history)) history.value = s.history
    } catch {}
  }

  // ── Init ──────────────────────────────────────────────────────────────────
  let _initDone = false
  async function init() {
    if (_initDone) return
    _initDone = true
    loadSession()
    if (session.value.startTs) connected.value = true
    if (!fssSupported.value) return
    // Try to silently resume a previously-granted handle
    try {
      const h = await getHandle()
      if (!h) return
      const perm = await h.queryPermission({ mode: 'read' })
      if (perm === 'granted') {
        _handle = h
        _start()
      } else {
        statusText.value = 'Clique em Reconectar para continuar'
      }
    } catch {}
  }

  // ── Connect ───────────────────────────────────────────────────────────────
  async function connect() {
    try {
      let h = _handle || await getHandle()
      if (h) {
        const perm = await h.queryPermission({ mode: 'read' })
        if (perm !== 'granted') {
          const req = await h.requestPermission({ mode: 'read' })
          if (req !== 'granted') h = null
        }
      }
      if (!h) {
        const picked = await window.showOpenFilePicker({
          types: [{ description: 'TBH Save', accept: { 'application/octet-stream': ['.es3'] } }],
          excludeAcceptAllOption: false,
          multiple: false,
        })
        h = picked[0]
      }
      _handle = h
      await saveHandle(h)
      _start()
    } catch (e) {
      if (e?.name !== 'AbortError') {
        statusKind.value = 'wait'
        statusText.value = 'Falha ao conectar: ' + (e.message || e)
      }
    }
  }

  function _start() {
    connected.value  = true
    statusKind.value = 'on'
    statusText.value = 'Conectado · aguardando gravação do jogo…'
    session.value    = { xp: 0, gold: 0, startTs: Date.now(), ticks: 0 }
    history.value    = []
    _lastMtime = 0
    _tick()
    clearInterval(_timer)
    _timer = setInterval(_tick, POLL_MS)
    saveSession()
  }

  async function disconnect() {
    clearInterval(_timer); _timer = null
    _handle = null
    await clearHandle()
    _lastMtime = 0; _invAt = 0
    xp.value = null; gold.value = null; xpH.value = null; goldH.value = null
    xpTs.value = 0; goldTs.value = 0
    connected.value  = false
    statusKind.value = 'off'
    statusText.value = 'Desconectado · sessão preservada · Conectar para escolher um save'
    saveSession()
  }

  function resetSession() {
    session.value = { xp: 0, gold: 0, startTs: Date.now(), ticks: 0 }
    history.value = []
    saveSession()
  }

  // ── Tick (poll) ───────────────────────────────────────────────────────────
  async function _tick() {
    if (!_handle) return
    let file
    try { file = await _handle.getFile() } catch {
      statusKind.value = 'wait'
      statusText.value = 'Permissão perdida — clique em Reconectar'
      return
    }
    lastReadAt.value = Date.now()

    if (file && file.lastModified !== _lastMtime) {
      let player
      try {
        const buf = await file.arrayBuffer()
        const raw = await decryptES3(buf)
        player = parsePlayerSave(raw)
      } catch {
        // mid-write / partial — ainda envia ao Firebase para manter mobile vivo
        _fbPush()
        return
      }
      _lastMtime = file.lastModified   // only advance after successful parse

      _lastPlayer = player
      const snap = _extractSnapshot(player, file.lastModified)
      _update(snap)

      stage.value = _stageLabel(player)

      profile.value  = buildProfileFromPlayer(player)
      cubeData.value = extractCubeData(player)
      if (!_wikiItems.length) {
        try { const r = await fetch('/wiki_data.json'); _wikiItems = await r.json() } catch {}
      }
      bag.value        = buildBagSnapshot(player, _wikiItems)
      stash.value      = buildStashSnapshot(player, _wikiItems)
      equipped.value   = buildEquippedSnapshot(player, _wikiItems)
      allHeroes.value  = buildAllHeroesSnapshot(player)
      if (!_runeMeta.length) {
        try { const r = await fetch('/runes.json'); _runeMeta = await r.json() } catch {}
      }
      runes.value = buildRuneSnapshot(player, _runeMeta)

      if (Date.now() - _invAt > 30000) {
        _invAt = Date.now()
        _computeInvValue()
      }
    }

    // Sempre envia ao Firebase a cada tick para manter o mobile atualizado
    _fbPush()
  }

  function _extractSnapshot(player, ts) {
    const xp   = (player.heroSaveDatas || []).reduce((s, h) => s + (Number(h.HeroExp) || 0), 0)
    const gold = (player.currenySaveDatas || []).find(c => c.Key === 100001)?.Quantity ?? 0
    return { xp, gold, ts }
  }

  function _stageLabel(player) {
    const k = player.commonSaveData?.currentStageKey ?? 0
    return `Ato ${Math.floor(k / 1000)}-${k % 1000}`
  }

  function _update(snap) {
    goldNow.value = snap.gold
    let changed = false

    if (xp.value == null) { xp.value = snap.xp; xpTs.value = snap.ts }
    else if (snap.xp > xp.value) {
      const dxp = snap.xp - xp.value
      const dtH = (snap.ts - xpTs.value) / 3600000
      if (dtH > 0) xpH.value = dxp / dtH
      session.value = { ...session.value, xp: session.value.xp + dxp }
      xp.value = snap.xp; xpTs.value = snap.ts
      _addHistory(snap.ts, dxp, 0); changed = true
    } else if (snap.xp < xp.value) { xp.value = snap.xp; xpTs.value = snap.ts }

    if (gold.value == null) { gold.value = snap.gold; goldTs.value = snap.ts }
    else if (snap.gold > gold.value) {
      const dg  = snap.gold - gold.value
      const dtH = (snap.ts - goldTs.value) / 3600000
      if (dtH > 0) goldH.value = dg / dtH
      session.value = { ...session.value, gold: session.value.gold + dg }
      gold.value = snap.gold; goldTs.value = snap.ts
      _addHistory(snap.ts, 0, dg); changed = true
    } else if (snap.gold < gold.value) { gold.value = snap.gold; goldTs.value = snap.ts }

    if (changed) {
      session.value = { ...session.value, ticks: session.value.ticks + 1 }
      statusKind.value = 'on'; statusText.value = 'Ao vivo · recebendo dados'
      saveSession()
    }
  }

  function _addHistory(ts, dxp, dgold) {
    const last = history.value[0]
    if (last && last.ts === ts) {
      history.value = [{ ...last, dxp: last.dxp + dxp, dgold: last.dgold + dgold }, ...history.value.slice(1)]
      return
    }
    history.value = [{ ts, dxp, dgold }, ...history.value].slice(0, 40)
  }

  // Price cache keyed by ItemKey — same item type always has same price
  // itemPrices is reactive so UI can read per-item prices from the cache
  const itemPrices = ref({})   // { [itemKey]: { brl: 'R$ 5,00', usd: '$1.00' } | null }
  let   _priceRunning = false

  async function _fetchItemPrice(name, grade, icon) {
    try {
      const p = new URLSearchParams({ name })
      if (grade && grade !== 'COMMON' && grade !== 'UNKNOWN') p.set('rarity', grade)
      if (icon) p.set('icon', icon.replace('.png', ''))
      p.set('isGear', 'true')
      const res  = await fetch('/api/prices?' + p)
      const data = await res.json()
      if (!data.brl && !data.usd) return null
      return { brl: data.brl, usd: data.usd }
    } catch { return null }
  }

  function _parseCents(brl) {
    if (!brl) return null
    return Math.round(parseFloat(brl.replace(/[^0-9,]/g, '').replace(',', '.')) * 100)
  }

  async function _computeInvValue() {
    if (_priceRunning) return
    _priceRunning = true
    try {
      // ── Gear value: equipped items across party heroes ───────────────────
      const partyKeys = new Set((profile.value?.party || []).map(p => p.key))
      const equippedItems = []
      for (const [heroKey, slots] of Object.entries(equipped.value || {})) {
        if (!partyKeys.size || partyKeys.has(Number(heroKey))) {
          for (const slot of slots) {
            if (slot.item) equippedItems.push(slot.item)
          }
        }
      }
      gearCount.value  = equippedItems.length
      gearPriced.value = 0
      gearCents.value  = 0

      await Promise.allSettled(equippedItems.map(async item => {
        const k = String(item.key)
        if (itemPrices.value[k] === undefined) {
          const price = await _fetchItemPrice(item.name, item.grade, item.icon)
          itemPrices.value = { ...itemPrices.value, [k]: price }
        }
        const cents = _parseCents(itemPrices.value[k]?.brl)
        if (cents != null) { gearCents.value += cents; gearPriced.value++ }
      }))

      // ── Inventory value: bag + stash ─────────────────────────────────────
      const allInvItems = [...(bag.value || []), ...(stash.value || [])]
      invCount.value  = allInvItems.length
      invPriced.value = 0
      invCents.value  = 0

      await Promise.allSettled(allInvItems.filter(i => i.tr).map(async item => {
        const k = String(item.k)
        if (itemPrices.value[k] === undefined) {
          const price = await _fetchItemPrice(item.n, item.g, item.ic)
          itemPrices.value = { ...itemPrices.value, [k]: price }
        }
        const cents = _parseCents(itemPrices.value[k]?.brl)
        if (cents != null) { invCents.value += cents; invPriced.value++ }
      }))
    } catch (e) {
      console.warn('[live] _computeInvValue:', e)
    } finally {
      _priceRunning = false
    }
  }

  // ── Manual .es3 upload ────────────────────────────────────────────────────
  async function loadFile(file, password = '') {
    try {
      const buf    = await file.arrayBuffer()
      const raw    = await decryptES3(buf, password || ES3_DEFAULT_PASSWORD)
      const player = parsePlayerSave(raw)
      _lastPlayer  = player
      profile.value  = buildProfileFromPlayer(player)
      cubeData.value = extractCubeData(player)

      if (!_wikiItems.length) {
        try { const r = await fetch('/wiki_data.json'); _wikiItems = await r.json() } catch {}
      }
      bag.value      = buildBagSnapshot(player, _wikiItems)
      stash.value    = buildStashSnapshot(player, _wikiItems)
      equipped.value = buildEquippedSnapshot(player, _wikiItems)
      if (!_runeMeta.length) {
        try { const r = await fetch('/runes.json'); _runeMeta = await r.json() } catch {}
      }
      runes.value = buildRuneSnapshot(player, _runeMeta)

      connected.value   = true
      statusKind.value  = 'wait'
      statusText.value  = 'Save carregado (modo arquivo — sem tempo real)'
      if (!session.value.startTs) session.value = { ...session.value, startTs: Date.now() }
      _computeInvValue()
      _fbPush()
    } catch (e) {
      statusKind.value = 'wait'
      statusText.value = 'Erro: ' + e.message
    }
  }

  // ── Firebase sync ─────────────────────────────────────────────────────────
  let _lastPushAt = 0

  function _fbPush() {
    const user = auth.currentUser
    if (!user) return
    const now = Date.now()
    if (now - _lastPushAt < 3000) return
    _lastPushAt = now
    try {
      const { db } = useFirebase()
      const name = auth.currentUser?.displayName || auth.currentUser?.email?.split('@')[0] || 'Jogador'
      const payload = {
        profile: profile.value ? { name, meta: profile.value.meta, stats: profile.value.stats, party: profile.value.party } : null,
        gear:    { cents: invCents.value, count: invCount.value, priced: invPriced.value },
        bag:     bag.value,
        stash:   stash.value,
        runes:   runes.value,
        live: {
          xpH: xpH.value, goldH: goldH.value,
          xpTs: xpTs.value, goldTs: goldTs.value,
          stage: stage.value, goldNow: goldNow.value,
          session: session.value, history: history.value,
        },
        updatedAt: now,
      }
      set(dbRef(db, `users/${user.uid}/live`), payload)
        .catch(e => console.warn('[sync] push failed:', e?.code || e?.message))
    } catch {}
  }

  function startListening() {
    const user = auth.currentUser
    if (!user) return
    stopListening()
    try {
      const { db } = useFirebase()
      _fbRef = dbRef(db, `users/${user.uid}/live`)

      // Leitura imediata do servidor para garantir dado fresco ao abrir no mobile
      get(_fbRef).then(snap => {
        const data = snap.val()
        if (data && !_lastPlayer) { isViewing.value = true; _applyCloud(data) }
      }).catch(() => {})

      // Listener em tempo real para atualizações subsequentes
      onValue(_fbRef, snap => {
        const data = snap.val()
        if (!data) return
        if (_lastPlayer) return
        isViewing.value = true
        _applyCloud(data)
      }, err => console.warn('[sync] read error:', err?.code))
    } catch {}
  }

  function stopListening() {
    if (_fbRef) { try { off(_fbRef) } catch {} _fbRef = null }
    isViewing.value = false
  }

  function _applyCloud(data) {
    const L = data.live || {}
    xpH.value    = L.xpH   ?? null; goldH.value  = L.goldH  ?? null
    xpTs.value   = L.xpTs  || 0;    goldTs.value  = L.goldTs || 0
    stage.value  = L.stage  || '—'; goldNow.value = L.goldNow || 0
    session.value = L.session || { xp: 0, gold: 0, startTs: 0, ticks: 0 }
    history.value = _fbArr(L.history)
    if (data.gear) {
      invCents.value  = data.gear.cents  ?? null
      invCount.value  = data.gear.count  ?? null
      invPriced.value = data.gear.priced ?? null
    }
    connected.value = true
    const upd = data.updatedAt ? new Date(data.updatedAt).toLocaleTimeString('pt-BR') : ''
    const STALE_MS = 10 * 60 * 1000
    if (!data.updatedAt || (Date.now() - data.updatedAt) > STALE_MS) {
      statusKind.value = 'wait'
      statusText.value = 'Dado desatualizado · Reconecte o save para continuar'
    } else {
      statusKind.value = 'on'
      statusText.value = 'Vendo da nuvem · atualizado ' + upd
    }

    if (data.profile) {
      const p = data.profile
      p.party = _fbArr(p.party)
      p.party.forEach(m => { if (m) m.skills = _fbArr(m.skills) })
      profile.value = p
    }
    bag.value   = _fbArr(data.bag)
    stash.value = _fbArr(data.stash)
    runes.value = _fbArr(data.runes)
  }

  function _fbArr(v) {
    return Array.isArray(v) ? v : (v && typeof v === 'object' ? Object.values(v) : [])
  }

  const sessionDuration = computed(() =>
    session.value.startTs ? Date.now() - session.value.startTs : 0
  )

  function getLastPlayer() { return _lastPlayer }

  return {
    connected, statusKind, statusText, lastReadAt, fssSupported, isViewing,
    xpH, goldH, xpTs, goldTs, goldNow, stage,
    session, history, gearCents, gearCount, gearPriced, invCents, invCount, invPriced,
    profile, bag, stash, runes, equipped, allHeroes, cubeData, sessionDuration, itemPrices,
    init, connect, disconnect, resetSession, loadFile,
    startListening, stopListening,
    liveFmtBig, liveFmtDur,
    getLastPlayer,
  }
})
