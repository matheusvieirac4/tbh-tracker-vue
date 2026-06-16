import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  ref as dbRef, get, set, remove,
  query, orderByChild, equalTo,
} from 'firebase/database'
import { useFirebase } from '@/composables/useFirebase.js'

export const useProfileStore = defineStore('profile', () => {
  const profileData = ref(null)
  const userBuilds  = ref([])
  const loading     = ref(false)
  const saving      = ref(false)

  async function loadProfile(uid) {
    if (!uid) return
    loading.value = true
    try {
      const { db } = useFirebase()
      const snap = await get(dbRef(db, `profiles/${uid}`))
      profileData.value = snap.exists() ? snap.val() : {}
    } catch (e) {
      console.warn('[profile] loadProfile:', e)
      profileData.value = {}
    } finally {
      loading.value = false
    }
  }

  async function saveProfile(uid, data) {
    if (!uid) return
    saving.value = true
    try {
      const { db } = useFirebase()
      const payload = { ...data, updatedAt: Date.now() }
      await set(dbRef(db, `profiles/${uid}`), payload)
      profileData.value = payload
    } finally {
      saving.value = false
    }
  }

  async function loadUserBuilds(uid) {
    if (!uid) return
    try {
      const { db } = useFirebase()
      const q    = query(dbRef(db, 'builds'), orderByChild('uid'), equalTo(uid))
      const snap = await get(q)
      const list = []
      if (snap.exists()) snap.forEach(child => list.push({ id: child.key, ...child.val() }))
      userBuilds.value = list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
    } catch (e) {
      console.warn('[profile] loadUserBuilds:', e)
      userBuilds.value = []
    }
  }

  async function deleteUserBuild(id) {
    if (!id) return
    try {
      const { db } = useFirebase()
      await remove(dbRef(db, `builds/${id}`))
      userBuilds.value = userBuilds.value.filter(b => b.id !== id)
    } catch (e) {
      console.warn('[profile] deleteUserBuild:', e)
    }
  }

  return { profileData, userBuilds, loading, saving, loadProfile, saveProfile, loadUserBuilds, deleteUserBuild }
})
