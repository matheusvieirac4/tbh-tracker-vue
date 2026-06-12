import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useTrackersStore = defineStore('trackers', () => {
  const trackers = ref([])

  function load() {
    try {
      trackers.value = JSON.parse(localStorage.getItem('tbh_trackers') || '[]')
    } catch { trackers.value = [] }
  }

  function save() {
    localStorage.setItem('tbh_trackers', JSON.stringify(trackers.value))
  }

  return { trackers, load, save }
})
