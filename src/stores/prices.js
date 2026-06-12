import { defineStore } from 'pinia'
import { ref } from 'vue'

export const usePricesStore = defineStore('prices', () => {
  const cache = ref({ items: {}, rates: {} })
  const loading = ref(false)

  function isEmpty() {
    return !cache.value?.items || Object.keys(cache.value.items).length === 0
  }

  async function fetchBulk() {
    if (!isEmpty()) return
    loading.value = true
    try {
      const res = await fetch('/api/prices')
      cache.value = await res.json()
    } catch { cache.value = { items: {}, rates: {} } }
    finally { loading.value = false }
  }

  async function fetchSingle(name, rarity, icon) {
    try {
      const p = new URLSearchParams({ name })
      if (rarity && rarity !== 'COMMON') p.set('rarity', rarity)
      if (icon) p.set('icon', icon)
      const res = await fetch('/api/prices?' + p.toString())
      return await res.json()
    } catch { return null }
  }

  return { cache, loading, isEmpty, fetchBulk, fetchSingle }
})
