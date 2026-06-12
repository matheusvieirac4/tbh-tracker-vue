import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useAuthStore = defineStore('auth', () => {
  const currentUser = ref(null)
  const userProfile = ref(null)
  const isLoading = ref(true)

  return { currentUser, userProfile, isLoading }
})
