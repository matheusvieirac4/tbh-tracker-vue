import { defineStore } from 'pinia'
import { ref } from 'vue'
import { COOLDOWN_MS, STAGE_TO_BOX } from '@/data/stages.js'
import { playReadySound } from '@/composables/useSound.js'
import { useFirebase } from '@/composables/useFirebase.js'
import { ref as dbRef, onValue } from 'firebase/database'

export const useTrackersStore = defineStore('trackers', () => {
  const { db } = useFirebase()
  const trackers = ref([])
  let tickInterval  = null
  let _unsubBoxDrop = null
  let _lastDropTs   = null

  function listenBoxDrops(uid) {
    _unsubBoxDrop?.()
    _lastDropTs = null
    _unsubBoxDrop = onValue(dbRef(db, `users/${uid}/last_box_drop`), snap => {
      if (!snap.exists()) return
      const { stageLabel, droppedAt } = snap.val()
      if (!stageLabel || !droppedAt || droppedAt === _lastDropTs) return
      _lastDropTs = droppedAt
      const boxLevel = STAGE_TO_BOX[stageLabel]
      if (!boxLevel) return
      autoRegisterDrop(boxLevel, stageLabel, droppedAt)
    })
  }

  function stopListenBoxDrops() {
    _unsubBoxDrop?.()
    _unsubBoxDrop = null
    _lastDropTs   = null
  }

  function load() {
    try { trackers.value = JSON.parse(localStorage.getItem('tbh_trackers') || '[]') }
    catch { trackers.value = [] }
  }

  function save() {
    localStorage.setItem('tbh_trackers', JSON.stringify(trackers.value))
  }

  function add(box, stage) {
    if (trackers.value.find(t => t.box === box && t.stage === stage)) return false
    trackers.value.push({ id: Date.now(), box, stage, droppedAt: null })
    save()
    return true
  }

  function remove(id) {
    trackers.value = trackers.value.filter(t => t.id !== id)
    save()
  }

  function clearAll() {
    trackers.value = []
    save()
  }

  function registerDrop(id) {
    const t = trackers.value.find(t => t.id === id)
    if (!t || getRemainingMs(t) > 0) return
    t.droppedAt = Date.now()
    save()
  }

  function resetCooldown(id) {
    const t = trackers.value.find(t => t.id === id)
    if (!t) return
    t.droppedAt = null
    save()
  }

  function move(id, dir) {
    const idx = trackers.value.findIndex(t => t.id === id)
    const target = idx + dir
    if (target < 0 || target >= trackers.value.length) return
    const arr = [...trackers.value]
    ;[arr[idx], arr[target]] = [arr[target], arr[idx]]
    trackers.value = arr
    save()
  }

  function autoRegisterDrop(boxLevel, stageLabel, droppedAt) {
    let t = trackers.value.find(t => t.box === boxLevel)
    if (!t) {
      trackers.value.push({ id: Date.now(), box: boxLevel, stage: stageLabel, droppedAt: null })
      save()
      t = trackers.value.find(t => t.box === boxLevel)
    }
    if (t) {
      t.droppedAt = droppedAt
      t.stage = stageLabel
      save()
    }
  }

  function getRemainingMs(t) {
    if (!t.droppedAt) return 0
    const remaining = COOLDOWN_MS - (Date.now() - t.droppedAt)
    return remaining > 0 ? remaining : 0
  }

  function startTick() {
    if (tickInterval) return
    tickInterval = setInterval(() => {
      trackers.value.forEach(t => {
        const wasCooldown = t._wasCooldown ?? (getRemainingMs(t) > 0)
        const isNowCooldown = getRemainingMs(t) > 0
        if (wasCooldown && !isNowCooldown) playReadySound()
        t._wasCooldown = isNowCooldown
      })
    }, 1000)
  }

  function stopTick() {
    clearInterval(tickInterval)
    tickInterval = null
  }

  return { trackers, load, save, add, remove, clearAll, registerDrop, resetCooldown, move, getRemainingMs, startTick, stopTick, autoRegisterDrop, listenBoxDrops, stopListenBoxDrops }
})
