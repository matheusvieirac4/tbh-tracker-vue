import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useFirebase } from '@/composables/useFirebase.js'
import { ref as dbRef, onValue, onChildAdded } from 'firebase/database'

const HISTORY_MAX  = 50
const CONNECTED_MS = 8_000  // considera conectado se ts < 8s atrás

export const useStageStore = defineStore('stage', () => {
  const { db } = useFirebase()

  const current   = ref(null)
  const history   = ref([])
  const connected = ref(false)

  let _unsubCurrent = null
  let _unsubHistory = null
  let _ticker       = null

  function _updateConnected() {
    connected.value = !!(current.value && (Date.now() - (current.value.ts || 0)) < CONNECTED_MS)
  }

  function startListening(uid) {
    stopListening()

    _unsubCurrent = onValue(dbRef(db, `users/${uid}/stage`), snap => {
      current.value = snap.exists() ? snap.val() : null
      _updateConnected()
    })

    // Reavalia connected a cada 2s para detectar quando o exe para
    _ticker = setInterval(_updateConnected, 2_000)

    history.value = []
    _unsubHistory = onChildAdded(
      dbRef(db, `users/${uid}/stage_history`),
      snap => {
        const item = { _key: snap.key, ...snap.val() }
        history.value = [item, ...history.value].slice(0, HISTORY_MAX)
      },
      err => console.error('[stage history] ERRO Firebase:', err)
    )
  }

  function stopListening() {
    _unsubCurrent?.()
    _unsubHistory?.()
    clearInterval(_ticker)
    _unsubCurrent = null
    _unsubHistory = null
    _ticker       = null
    current.value   = null
    history.value   = []
    connected.value = false
  }

  return { current, history, connected, startListening, stopListening }
})
