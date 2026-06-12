import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useScannerStore = defineStore('scanner', () => {
  const scanItems = ref([])
  const cvReady = ref(!!window.cvReady)

  return { scanItems, cvReady }
})
