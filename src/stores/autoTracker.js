import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

// ItemKey suffix → box level label
const KEY_TO_LEVEL = {
  '011': 'Lv4',  '051': 'Lv5',  '101': 'Lv7',  '151': 'Lv15',
  '201': 'Lv20', '301': 'Lv30', '401': 'Lv40', '501': 'Lv50',
  '551': 'Lv55', '601': 'Lv60', '651': 'Lv65', '701': 'Lv70',
  '801': 'Lv80', '901': 'Lv90',
}

function parseItemKey(key) {
  const s = String(key)
  const prefix = s.slice(0, 3) // '910' or '920'
  const suffix = s.slice(3)    // e.g. '651'
  const rarity = prefix === '920' ? 'azul' : 'cinza'
  const level  = KEY_TO_LEVEL[suffix] || `Lv${parseInt(suffix)}`
  return { rarity, level, label: `${level} ${rarity === 'azul' ? '(azul)' : '(cinza)'}` }
}

const BOX_PATTERN = /GetBoxCount Success Count : 1 \/\/ ItemKey : (\d+)/

export const useAutoTrackerStore = defineStore('autoTracker', () => {
  const fileHandle   = ref(null)
  const active       = ref(false)
  const events       = ref([])        // { ts, itemKey, rarity, level, label }
  const sessionStart = ref(null)
  const statusText   = ref('')
  const error        = ref('')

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

  const sessionDuration = computed(() => {
    if (!sessionStart.value) return '—'
    const ms = Date.now() - sessionStart.value
    const h  = Math.floor(ms / 3_600_000)
    const m  = Math.floor((ms % 3_600_000) / 60_000)
    const s  = Math.floor((ms % 60_000) / 1_000)
    if (h) return `${h}h ${m}m`
    if (m) return `${m}m ${s}s`
    return `${s}s`
  })

  // duration reactive tick — updated externally by component tick
  const _tick = ref(0)
  function tick() { _tick.value++ }

  async function openFile() {
    error.value = ''
    try {
      const [handle] = await window.showOpenFilePicker({
        types: [{ description: 'Log file', accept: { 'text/plain': ['.log', '.txt'] } }],
        multiple: false,
      })
      fileHandle.value = handle
      // Start from end of file so we don't replay old events
      const file = await handle.getFile()
      readOffset = file.size
      _startPolling()
      statusText.value = `Monitorando: ${handle.name}`
    } catch (e) {
      if (e.name !== 'AbortError') error.value = 'Não foi possível abrir o arquivo.'
    }
  }

  function _startPolling() {
    active.value    = true
    sessionStart.value = Date.now()
    events.value    = []
    pollInterval    = setInterval(_poll, 2000)
  }

  async function _poll() {
    if (!fileHandle.value) return
    try {
      const file = await fileHandle.value.getFile()
      if (file.size <= readOffset) return
      const chunk = await file.slice(readOffset).text()
      readOffset = file.size

      const lines = chunk.split('\n')
      for (const line of lines) {
        const m = BOX_PATTERN.exec(line)
        if (!m) continue
        const itemKey = m[1]
        const { rarity, level, label } = parseItemKey(itemKey)
        events.value.unshift({ ts: Date.now(), itemKey, rarity, level, label })
      }
    } catch {
      // file may be locked briefly — skip this tick
    }
  }

  function stopSession() {
    clearInterval(pollInterval)
    pollInterval   = null
    active.value   = false
    fileHandle.value = null
    statusText.value = ''
    readOffset     = 0
  }

  function clearEvents() {
    events.value    = []
    sessionStart.value = active.value ? Date.now() : null
  }

  return {
    fileHandle, active, events, sessionStart, statusText, error,
    totalCinza, totalAzul, total, ratePerHour, sessionDuration, _tick,
    openFile, stopSession, clearEvents, tick,
  }
})
