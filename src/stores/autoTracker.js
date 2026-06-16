import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { useTrackersStore } from '@/stores/trackers.js'
import { BOX_IDS } from '@/data/stages.js'

// ItemKey suffix → box key (Lv55, etc.)
const KEY_TO_LEVEL = {
  '011': 'Lv4',  '051': 'Lv5',  '101': 'Lv7',  '151': 'Lv15',
  '201': 'Lv20', '301': 'Lv30', '401': 'Lv40', '501': 'Lv50',
  '551': 'Lv55', '601': 'Lv60', '651': 'Lv65', '701': 'Lv70',
  '801': 'Lv80', '901': 'Lv90',
}

// Reverse map: numeric itemKey → boxKey ('Lv55', etc.)
// Blue boxes: exact BOX_IDS value; Grey boxes: blue value - 10000
const ITEM_KEY_TO_BOX = {}
for (const [boxKey, id] of Object.entries(BOX_IDS)) {
  ITEM_KEY_TO_BOX[id]         = boxKey  // azul
  ITEM_KEY_TO_BOX[id - 10000] = boxKey  // cinza
}

function parseItemKey(key) {
  const s      = String(key)
  const prefix = s.slice(0, 3)
  const suffix = s.slice(3)
  const rarity = prefix === '920' ? 'azul' : 'cinza'
  const level  = KEY_TO_LEVEL[suffix] || `Lv${parseInt(suffix)}`
  const boxKey = ITEM_KEY_TO_BOX[parseInt(key)] || null
  return { rarity, level, label: `${level} (${rarity})`, boxKey }
}

const BOX_PATTERN = /GetBoxCount Success Count : 1 \/\/ ItemKey : (\d+)/

export const useAutoTrackerStore = defineStore('autoTracker', () => {
  const fileHandle   = ref(null)
  const active       = ref(false)
  const events       = ref([])   // { ts, itemKey, rarity, level, label, boxKey }
  const sessionStart = ref(null)
  const lastReadAt   = ref(null)
  const statusText   = ref('')
  const error        = ref('')

  // IDs de trackers auto-registrados nesta sessão (para exibir na aba auto)
  const autoTrackerIds = ref(new Set())

  let pollInterval = null
  let readOffset   = 0

  const totalCinza = computed(() => events.value.filter(e => e.rarity === 'cinza').length)
  const totalAzul  = computed(() => events.value.filter(e => e.rarity === 'azul').length)
  const total      = computed(() => events.value.length)

  const ratePerHour = computed(() => {
    if (!sessionStart.value || !events.value.length) return 0
    const hours = (Date.now() - sessionStart.value) / 3_600_000
    return hours < 0.01 ? 0 : Math.round(events.value.length / hours)
  })

  // These are reactive via _tick forcing re-evaluation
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

  async function openFile() {
    error.value = ''
    try {
      const [handle] = await window.showOpenFilePicker({
        types: [{ description: 'Log file', accept: { 'text/plain': ['.log', '.txt'] } }],
        multiple: false,
      })
      fileHandle.value = handle
      const file = await handle.getFile()
      readOffset = file.size
      _startPolling()
      statusText.value = `Monitorando: ${handle.name}`
    } catch (e) {
      if (e.name !== 'AbortError') error.value = 'Não foi possível abrir o arquivo.'
    }
  }

  function _startPolling() {
    active.value       = true
    sessionStart.value = Date.now()
    lastReadAt.value   = null
    events.value       = []
    autoTrackerIds.value = new Set()
    pollInterval       = setInterval(_poll, 2000)
  }

  async function _poll() {
    if (!fileHandle.value) return
    try {
      const file = await fileHandle.value.getFile()
      lastReadAt.value = Date.now()
      if (file.size <= readOffset) return
      const chunk = await file.slice(readOffset).text()
      readOffset = file.size

      const trackersStore = useTrackersStore()
      const lines = chunk.split('\n')
      for (const line of lines) {
        const m = BOX_PATTERN.exec(line)
        if (!m) continue
        const itemKey = m[1]
        const parsed  = parseItemKey(itemKey)
        const { rarity, level, label, boxKey } = parsed
        const ts = Date.now()
        events.value.unshift({ ts, itemKey, rarity, level, label, boxKey })

        // Auto-register cooldown no tracker manual se existir
        if (boxKey) {
          const existing = trackersStore.trackers.filter(t => t.box === boxKey)
          for (const t of existing) {
            const remaining = trackersStore.getRemainingMs(t)
            if (remaining === 0) {
              trackersStore.registerDrop(t.id)
              autoTrackerIds.value = new Set([...autoTrackerIds.value, t.id])
              break
            }
          }
        }
      }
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
  }

  function clearEvents() {
    events.value       = []
    autoTrackerIds.value = new Set()
    sessionStart.value = active.value ? Date.now() : null
    lastReadAt.value   = null
  }

  // Boxes que apareceram nesta sessão (para filtrar cards na aba auto)
  const sessionBoxKeys = computed(() => {
    const keys = new Set()
    events.value.forEach(e => { if (e.boxKey) keys.add(e.boxKey) })
    return keys
  })

  return {
    fileHandle, active, events, sessionStart, lastReadAt, statusText, error,
    autoTrackerIds, sessionBoxKeys,
    totalCinza, totalAzul, total, ratePerHour, _tick,
    sessionDuration, sessionStartFmt, lastReadFmt,
    openFile, stopSession, clearEvents, tick,
  }
})
