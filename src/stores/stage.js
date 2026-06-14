import { defineStore } from 'pinia'
import { ref } from 'vue'
import { useFirebase } from '@/composables/useFirebase.js'
import { ref as dbRef, onValue, onChildAdded } from 'firebase/database'

const HISTORY_MAX = 50

export const useStageStore = defineStore('stage', () => {
  const { db } = useFirebase()

  const current   = ref(null)
  const history   = ref([])
  const connected = ref(false)

  let _unsubCurrent = null
  let _unsubHistory = null

  function startListening(uid) {
    stopListening()

    _unsubCurrent = onValue(dbRef(db, `users/${uid}/stage`), snap => {
      current.value = snap.exists() ? snap.val() : null
      connected.value = !!(current.value && (Date.now() - (current.value.ts || 0)) < 10_000)
    })

    // onChildAdded: dispara para cada filho existente + em real-time para novos
    history.value = []
    _unsubHistory = onChildAdded(
      dbRef(db, `users/${uid}/stage_history`),
      snap => {
        const item = { _key: snap.key, ...snap.val() }
        // Insere no início (mais recente primeiro) e limita o tamanho
        history.value = [item, ...history.value].slice(0, HISTORY_MAX)
      },
      err => console.error('[stage history] ERRO Firebase:', err)
    )
  }

  function stopListening() {
    _unsubCurrent?.()
    _unsubHistory?.()
    _unsubCurrent = null
    _unsubHistory = null
    current.value   = null
    history.value   = []
    connected.value = false
  }

  return { current, history, connected, startListening, stopListening }
})
