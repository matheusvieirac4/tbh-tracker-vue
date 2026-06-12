import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useWikiStore = defineStore('wiki', () => {
  const wikiItems = ref([])
  const gearStats = ref({})
  const gearTypes = ref({})
  const wikiPage = ref(0)
  const wikiSearch = ref('')
  const wikiTypeFilter = ref('all')
  const boxCache = ref({})

  async function loadWikiData() {
    if (wikiItems.value.length) return
    const res = await fetch('/wiki_data.json')
    wikiItems.value = await res.json()
  }

  async function loadGearStats() {
    if (Object.keys(gearStats.value).length) return
    const [statsRes, typesRes] = await Promise.all([
      fetch('/gear_stats.json'),
      fetch('/gear_types_map.json'),
    ])
    gearStats.value = await statsRes.json()
    gearTypes.value = await typesRes.json()
  }

  return { wikiItems, gearStats, gearTypes, wikiPage, wikiSearch, wikiTypeFilter, boxCache, loadWikiData, loadGearStats }
})
