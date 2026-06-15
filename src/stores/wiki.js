import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const PAGE_SIZE = 48

export const useWikiStore = defineStore('wiki', () => {
  // ── Items ────────────────────────────────────────────────────────────────────
  const items     = ref([])
  const loaded    = ref(false)
  const loading   = ref(false)
  const loadError = ref(false)

  // ── Extra datasets ────────────────────────────────────────────────────────────
  const heroes   = ref([])
  const monsters = ref([])
  const runes    = ref([])

  // ── Item filters ──────────────────────────────────────────────────────────────
  const search     = ref('')
  const grade      = ref('')
  const typeFilter = ref('')
  const gearType   = ref('')
  const statFilter = ref('')
  const classFilter = ref('')
  const page       = ref(0)

  // ── Selected entity (for detail drawer) ───────────────────────────────────────
  const selected     = ref(null)   // { type: 'item'|'hero'|'monster'|'rune', data: {} }

  async function load() {
    if (loaded.value || loading.value) return
    loading.value = true
    loadError.value = false
    try {
      const [itemsRes, heroesRes, monstersRes, runesRes] = await Promise.all([
        fetch('/wiki_data.json'),
        fetch('/heroes_wiki.json'),
        fetch('/monsters.json'),
        fetch('/runes.json'),
      ])
      items.value    = await itemsRes.json()
      heroes.value   = await heroesRes.json()
      monsters.value = await monstersRes.json()
      runes.value    = await runesRes.json()
      loaded.value   = true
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
    const cl = classFilter.value

    return items.value.filter(item => {
      if (q) {
        const hay = ((item.namePtBr || '') + ' ' + (item.name || '')).toLowerCase()
        if (!q.split(/\s+/).every(w => hay.includes(w))) return false
      }
      if (g && item.grade !== g) return false
      if (t && item.itemType !== t) return false
      if (gt && item.gearType !== gt) return false
      if (cl && !(item.classes || []).includes(cl)) return false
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

  function setSearch(v)      { search.value = v;      page.value = 0 }
  function setGrade(v)       { grade.value = v;       page.value = 0 }
  function setType(v)        { typeFilter.value = v;  gearType.value = ''; page.value = 0 }
  function setGearType(v)    { gearType.value = v;    page.value = 0 }
  function setStatFilter(v)  { statFilter.value = v;  page.value = 0 }
  function setClassFilter(v) { classFilter.value = v; page.value = 0 }
  function resetFilters()    { search.value = ''; grade.value = ''; typeFilter.value = ''; gearType.value = ''; statFilter.value = ''; classFilter.value = ''; page.value = 0 }

  function selectItem(item)    { selected.value = { type: 'item',    data: item } }
  function selectHero(hero)    { selected.value = { type: 'hero',    data: hero } }
  function selectMonster(mon)  { selected.value = { type: 'monster', data: mon } }
  function selectRune(rune)    { selected.value = { type: 'rune',    data: rune } }
  function clearSelected()     { selected.value = null }

  return {
    items, heroes, monsters, runes,
    loaded, loading, loadError,
    search, grade, typeFilter, gearType, statFilter, classFilter,
    filtered, currentPage, hasMore, remaining,
    selected,
    load, loadMore,
    setSearch, setGrade, setType, setGearType, setStatFilter, setClassFilter, resetFilters,
    selectItem, selectHero, selectMonster, selectRune, clearSelected,
  }
})
