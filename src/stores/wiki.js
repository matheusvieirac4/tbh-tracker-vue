import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const PAGE_SIZE = 48

export const useWikiStore = defineStore('wiki', () => {
  const items     = ref([])
  const loaded    = ref(false)
  const loading   = ref(false)
  const loadError = ref(false)

  // Filters
  const search     = ref('')
  const grade      = ref('')
  const typeFilter = ref('')   // '' | 'GEAR' | 'MATERIAL' | 'BOX'
  const gearType   = ref('')
  const statFilter = ref('')

  // Pagination
  const page = ref(0)

  async function load() {
    if (loaded.value || loading.value) return
    loading.value = true
    loadError.value = false
    try {
      const res = await fetch('/wiki_data.json')
      if (!res.ok) throw new Error('HTTP ' + res.status)
      items.value = await res.json()
      loaded.value = true
    } catch {
      loadError.value = true
    } finally {
      loading.value = false
    }
  }

  const filtered = computed(() => {
    const q  = search.value.toLowerCase().trim()
    const g  = grade.value
    const t  = typeFilter.value
    const gt = gearType.value
    const s  = statFilter.value

    return items.value.filter(item => {
      if (q && !item.name.toLowerCase().includes(q) && !(item.namePtBr || '').toLowerCase().includes(q)) return false
      if (g && item.grade !== g) return false
      if (t && item.itemType !== t) return false
      if (gt && item.gearType !== gt) return false
      if (s) {
        const inGear = (item.stats || []).some(x => x.stat === s) || (item.inherent || []).some(x => x.stat === s)
        const inMat  = item.material?.effects
          ? Object.values(item.material.effects).some(arr => arr.some(e => e.statType === s))
          : false
        if (!inGear && !inMat) return false
      }
      return true
    })
  })

  const currentPage = computed(() => filtered.value.slice(0, (page.value + 1) * PAGE_SIZE))
  const hasMore     = computed(() => currentPage.value.length < filtered.value.length)
  const remaining   = computed(() => filtered.value.length - currentPage.value.length)

  function loadMore() { page.value++ }

  function setSearch(v)     { search.value = v;     page.value = 0 }
  function setGrade(v)      { grade.value = v;      page.value = 0 }
  function setType(v)       { typeFilter.value = v; gearType.value = ''; page.value = 0 }
  function setGearType(v)   { gearType.value = v;   page.value = 0 }
  function setStatFilter(v) { statFilter.value = v; page.value = 0 }

  return {
    items, loaded, loading, loadError,
    search, grade, typeFilter, gearType, statFilter,
    filtered, currentPage, hasMore, remaining,
    load, loadMore,
    setSearch, setGrade, setType, setGearType, setStatFilter,
  }
})
