import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { BOX_IDS } from '@/data/stages.js'
import { useFirebase } from '@/composables/useFirebase.js'
import { ref as dbRef, set, onValue, off } from 'firebase/database'
import { useAuthStore } from '@/stores/auth.js'

// ── IndexedDB: persist log file handle across refreshes ──────────────────────
const IDB_DB    = 'tbh-auto-tracker'
const IDB_STORE = 'handles'
const IDB_KEY   = 'logHandle'

const HISTORY_LS       = 'tbh-auto-tracker-history'
const HISTORY_MAX      = 1000
const DISCONNECTED_LS  = 'tbh-at-disconnected'

function idb(mode, fn) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE)
    req.onerror   = () => reject(req.error)
    req.onsuccess = () => {
      const tx = req.result.transaction(IDB_STORE, mode)
      const st = tx.objectStore(IDB_STORE)
      const r  = fn(st)
      tx.oncomplete = () => resolve(r?.result)
      tx.onerror    = () => reject(tx.error)
    }
  })
}
const _saveHandle  = h => idb('readwrite', s => s.put(h, IDB_KEY)).catch(() => {})
const _getHandle   = () => idb('readonly',  s => s.get(IDB_KEY)).catch(() => null)
const _clearHandle = () => idb('readwrite', s => s.delete(IDB_KEY)).catch(() => {})

const KEY_TO_LEVEL = {
  '011': 'Lv4',  '051': 'Lv5',  '101': 'Lv7',  '151': 'Lv15',
  '201': 'Lv20', '301': 'Lv30', '401': 'Lv40', '501': 'Lv50',
  '551': 'Lv55', '601': 'Lv60', '651': 'Lv65', '701': 'Lv70',
  '801': 'Lv80', '901': 'Lv90',
}

const ITEM_KEY_TO_BOX = {}
for (const [boxKey, id] of Object.entries(BOX_IDS)) {
  ITEM_KEY_TO_BOX[id]         = boxKey
  ITEM_KEY_TO_BOX[id - 10000] = boxKey
}

function parseItemKey(key) {
  const s      = String(key)
  const prefix = s.slice(0, 3)
  const suffix = s.slice(3)
  const rarity = prefix === '920' ? 'azul' : 'cinza'
  const level  = KEY_TO_LEVEL[suffix] || `Lv${parseInt(suffix)}`
  const boxKey = ITEM_KEY_TO_BOX[parseInt(key)] || null
  return { rarity, level, boxKey }
}

const BOX_PATTERN = /GetBoxCount Success Count : 1 \/\/ ItemKey : (\d+)/

export const useAutoTrackerStore = defineStore('autoTracker', () => {
  const fileHandle   = ref(null)
  const active       = ref(false)
  const isViewing    = ref(false)   // true on mobile/cloud viewer
  const isStale      = ref(false)   // true when cloud data is older than 10 min
  const events       = ref([])
  const cooldowns    = ref({})
  const sessionStart = ref(null)
  const lastReadAt   = ref(null)
  const statusText   = ref('')
  const error        = ref('')

  let pollInterval = null
  let readOffset   = 0
  let _fbRef       = null
  let _lastPushAt  = 0

  const totalCinza = computed(() => events.value.filter(e => e.rarity === 'cinza').length)
  const totalAzul  = computed(() => events.value.filter(e => e.rarity === 'azul').length)
  const total      = computed(() => events.value.length)

  const ratePerHour = computed(() => {
    if (!sessionStart.value || !events.value.length) return 0
    const hours = (Date.now() - sessionStart.value) / 3_600_000
    return hours < 0.01 ? 0 : Math.round(events.value.length / hours)
  })

  const cooldownList = computed(() => {
    const COOLDOWN_MS = 5 * 60 * 1000
    const now = Date.now()
    return Object.values(cooldowns.value).sort((a, b) => {
      const ra = Math.max(0, COOLDOWN_MS - (now - a.droppedAt))
      const rb = Math.max(0, COOLDOWN_MS - (now - b.droppedAt))
      if (ra > 0 && rb === 0) return -1
      if (ra === 0 && rb > 0) return 1
      return ra - rb
    })
  })

  const _tick = ref(0)
  function tick() { _tick.value++ }

  function sessionDuration() {
    void _tick.value
    if (!sessionStart.value) return '—'
    const ms = Date.now() - sessionStart.value
    const h  = Math.floor(ms / 3_600_000)
    const m  = Math.floor((ms % 3_600_000) / 60_000)
    const s  = Math.floor((ms % 60_000) / 1_000)
    return h ? `${h}h ${m}m ${s}s` : m ? `${m}m ${s}s` : `${s}s`
  }

  function sessionStartFmt() {
    if (!sessionStart.value) return '—'
    return new Date(sessionStart.value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  function lastReadFmt() {
    void _tick.value
    if (!lastReadAt.value) return '—'
    return new Date(lastReadAt.value).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  }

  // ── History persistence ───────────────────────────────────────────────────────
  function saveHistory() {
    try { localStorage.setItem(HISTORY_LS, JSON.stringify(events.value)) } catch {}
  }

  function loadHistory() {
    try {
      const saved = JSON.parse(localStorage.getItem(HISTORY_LS) || 'null')
      if (Array.isArray(saved)) events.value = saved
    } catch {}
  }

  // ── File connection ──────────────────────────────────────────────────────────
  let _initDone = false
  async function init() {
    if (_initDone) return
    _initDone = true
    loadHistory()
    try {
      const h = await _getHandle()
      if (!h) return
      const perm = await h.queryPermission({ mode: 'read' })
      if (perm === 'granted') {
        fileHandle.value = h
        const file = await h.getFile()
        readOffset = file.size
        _startPolling()
        statusText.value = `Monitorando: ${h.name}`
      } else {
        fileHandle.value = h
        statusText.value = 'Clique em Reconectar para continuar'
      }
    } catch {}
  }

  async function openFile() {
    error.value = ''
    try {
      let h = fileHandle.value || await _getHandle()
      if (h) {
        const perm = await h.queryPermission({ mode: 'read' })
        if (perm !== 'granted') {
          const req = await h.requestPermission({ mode: 'read' })
          if (req !== 'granted') h = null
        }
      }
      if (!h) {
        const picked = await window.showOpenFilePicker({
          types: [{ description: 'Log file', accept: { 'text/plain': ['.log', '.txt'] } }],
          multiple: false,
        })
        h = picked[0]
      }
      fileHandle.value = h
      await _saveHandle(h)
      const file = await h.getFile()
      readOffset = file.size
      _startPolling()
      statusText.value = `Monitorando: ${h.name}`
    } catch (e) {
      if (e.name !== 'AbortError') error.value = 'Não foi possível abrir o arquivo.'
    }
  }

  function _startPolling() {
    try { localStorage.removeItem(DISCONNECTED_LS) } catch {}
    active.value       = true
    isViewing.value    = false
    sessionStart.value = Date.now()
    lastReadAt.value   = null
    cooldowns.value    = {}
    pollInterval       = setInterval(_poll, 2000)
  }

  async function _poll() {
    if (!fileHandle.value) return
    try {
      const file = await fileHandle.value.getFile()
      lastReadAt.value = Date.now()

      if (file.size > readOffset) {
        const chunk = await file.slice(readOffset).text()
        readOffset = file.size

        for (const line of chunk.split('\n')) {
          const m = BOX_PATTERN.exec(line)
          if (!m) continue
          const itemKey = m[1]
          const isActBoss = itemKey.startsWith('930')
          const { rarity, level, boxKey } = parseItemKey(itemKey)
          const ts = Date.now()
          events.value = [{ ts, itemKey, rarity, level, actBoss: isActBoss }, ...events.value].slice(0, HISTORY_MAX)
          saveHistory()
          if (!isActBoss) {
            cooldowns.value = {
              ...cooldowns.value,
              [itemKey]: { itemKey, rarity, level, boxKey, droppedAt: ts },
            }
          }
        }
      }

      // Sempre envia ao Firebase a cada ~10s para manter lastReadAt atualizado no viewer
      _fbPush()
    } catch {
      // file locked briefly — skip tick
    }
  }

  function stopSession() {
    clearInterval(pollInterval)
    pollInterval       = null
    active.value       = false
    fileHandle.value   = null
    statusText.value   = ''
    lastReadAt.value   = null
    readOffset         = 0
    _clearHandle()
    try { localStorage.setItem(DISCONNECTED_LS, '1') } catch {}
  }

  function clearEvents() {
    events.value       = []
    cooldowns.value    = {}
    sessionStart.value = active.value ? Date.now() : null
    lastReadAt.value   = null
    saveHistory()
    _fbPush()
  }

  function removeCooldown(itemKey) {
    const updated = { ...cooldowns.value }
    delete updated[itemKey]
    cooldowns.value = updated
    _fbPush()
  }

  // ── Firebase push (host only) ────────────────────────────────────────────────
  function _fbPush() {
    const auth = useAuthStore()
    if (!auth.currentUser || !active.value) return
    const now = Date.now()
    if (now - _lastPushAt < 10000) return
    _lastPushAt = now
    try {
      const { db } = useFirebase()
      const payload = {
        cooldowns:    cooldowns.value,
        events:       events.value.slice(0, HISTORY_MAX),
        sessionStart: sessionStart.value,
        lastReadAt:   lastReadAt.value,
        updatedAt:    now,
      }
      set(dbRef(db, `users/${auth.currentUser.uid}/autoTracker`), payload)
        .catch(e => console.warn('[autoTracker] push failed:', e?.code || e?.message))
    } catch {}
  }

  // ── Firebase listener (viewer) ───────────────────────────────────────────────
  function startListening() {
    const auth = useAuthStore()
    if (!auth.currentUser) return
    stopListening()
    try {
      const { db } = useFirebase()
      _fbRef = dbRef(db, `users/${auth.currentUser.uid}/autoTracker`)
      onValue(_fbRef, snap => {
        const data = snap.val()
        // Host ignores its own pushes
        if (active.value) return
        if (!data) return
        // PC que desconectou intencionalmente não deve mostrar dados da nuvem
        if (typeof window.showOpenFilePicker === 'function') {
          try { if (localStorage.getItem(DISCONNECTED_LS)) return } catch {}
        }
        isViewing.value    = true
        cooldowns.value    = data.cooldowns   || {}
        events.value       = Array.isArray(data.events) ? data.events : Object.values(data.events || {})
        sessionStart.value = data.sessionStart || null
        lastReadAt.value   = data.lastReadAt   || null
        const upd = data.updatedAt ? new Date(data.updatedAt).toLocaleTimeString('pt-BR') : ''
        const STALE_MS = 10 * 60 * 1000
        if (!data.updatedAt || (Date.now() - data.updatedAt) > STALE_MS) {
          isStale.value    = true
          statusText.value = 'Dado desatualizado · Reconecte o Player.log para continuar'
        } else {
          isStale.value    = false
          statusText.value = upd ? `Ao vivo da nuvem · ${upd}` : 'Vendo da nuvem'
        }
      }, err => console.warn('[autoTracker] listen error:', err?.code))
    } catch {}
  }

  function stopListening() {
    if (_fbRef) { try { off(_fbRef) } catch {} _fbRef = null }
    isViewing.value = false
  }

  return {
    fileHandle, active, isViewing, isStale, events, cooldowns, cooldownList,
    sessionStart, lastReadAt, statusText, error,
    totalCinza, totalAzul, total, ratePerHour, _tick,
    sessionDuration, sessionStartFmt, lastReadFmt,
    init, openFile, stopSession, clearEvents, removeCooldown, tick,
    startListening, stopListening,
  }
})
