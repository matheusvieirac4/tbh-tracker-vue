import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { computeHeroStats, BUILD_CLASS, BUILD_SLOTS, BUILD_SLOT_TYPE, SV_STAT_INT_KEY, gearTypesForSlot, CLASS_MAIN_WEAPONS, CLASS_SUB_WEAPONS } from '@/utils/buildStats.js'
import { useFirebase } from '@/composables/useFirebase.js'
import { ref as dbRef, push, get, set } from 'firebase/database'

const LS_KEY = 'tbh_build'

export const useBuildStore = defineStore('build', () => {
  // ── Data from server ──────────────────────────────────────────────────────
  const wikiData      = ref([])   // wiki_data.json items
  const enchantData   = ref([])   // enchant_data.json
  const heroesBase    = ref({})   // heroes_base.json
  const gearStats     = ref({})   // gear_stats.json
  const gearTypesMap  = ref({})   // gear_types_map.json
  const dataLoaded    = ref(false)
  const dataLoading   = ref(false)

  // ── Build state ───────────────────────────────────────────────────────────
  const heroKey  = ref(401)
  // slots: { MAIN_WEAPON: itemKey, ... }
  const slots    = ref({})
  // skills: [skillKey, ...]
  const skills   = ref([])
  // enchants: { 'SLOT:type:idx': { key: enchKey, optIdx: 0 } }
  const enchants = ref({})

  // ── Computed helpers ──────────────────────────────────────────────────────
  const gearItems = computed(() => wikiData.value.filter(i => i.gearType && i.key))
  const wikiByKey = computed(() => {
    const m = {}
    for (const i of wikiData.value) if (i.key) m[i.key] = i
    return m
  })
  const enchantByKey = computed(() => {
    const m = {}
    for (const e of enchantData.value) if (e.key) m[e.key] = e
    return m
  })

  // Items filtered by class and slot type
  function itemsForSlot(slotId) {
    const heroName   = BUILD_CLASS[heroKey.value]
    const validTypes = gearTypesForSlot(slotId)
    return gearItems.value.filter(item => {
      if (!validTypes.includes(item.gearType)) return false
      if (item.classes && item.classes.length && !item.classes.includes(heroName) && !item.classes.includes('All')) return false
      return true
    })
  }

  // Watch heroKey — clear weapon slots incompatible with new class
  watch(heroKey, (newKey) => {
    const heroName = BUILD_CLASS[newKey]
    const validMain = CLASS_MAIN_WEAPONS[heroName] || []
    const validSub  = CLASS_SUB_WEAPONS[heroName]  || []
    const mainItem  = wikiByKey.value[slots.value.MAIN_WEAPON]
    const subItem   = wikiByKey.value[slots.value.SUB_WEAPON]
    const s = { ...slots.value }
    if (mainItem && !validMain.includes(mainItem.gearType)) delete s.MAIN_WEAPON
    if (subItem  && !validSub.includes(subItem.gearType))   delete s.SUB_WEAPON
    slots.value = s
    saveToLS()
  })

  function enchantsForSlot(slotId, socketType) {
    const categoryMap = { decoration: 'DECORATION', engraving: 'ENGRAVING', inscription: 'INSCRIPTION' }
    const category    = categoryMap[socketType]
    const slotType    = BUILD_SLOT_TYPE[slotId]   // 'Weapon' | 'Armor' | 'Accessory'
    return enchantData.value.filter(e => {
      if (category && e.category !== category) return false
      // Must have a group applicable to this slot type
      return e.groups?.some(g => g.slot === slotType || g.slot === 'All')
    })
  }

  // ── Stats calculation ─────────────────────────────────────────────────────
  const heroStats = computed(() => {
    if (!dataLoaded.value) return {}
    // Build itemByUid: uid = slotId, saved = { ItemKey, EnchantData }
    const itemByUid = {}
    for (const [slotId, itemKey] of Object.entries(slots.value)) {
      if (!itemKey) continue
      const enchantList = []
      const item = wikiByKey.value[itemKey]
      if (!item) continue
      // Collect enchants for this slot
      for (const [eKey, eVal] of Object.entries(enchants.value)) {
        const [eSlot] = eKey.split(':')
        if (eSlot !== slotId) continue
        const enchant = enchantByKey.value[eVal.key]
        if (!enchant) continue
        const slotType = BUILD_SLOT_TYPE[slotId]
        const group = enchant.groups?.find(g => g.slot === slotType) || enchant.groups?.find(g => g.slot === 'All') || enchant.groups?.[0]
        const opt   = group?.options?.[eVal.optIdx ?? 0]
        if (!opt) continue
        // opt.stat is a string name (e.g. "PhysicalDamagePercent") — pass directly
        enchantList.push({
          StatType:    opt.stat,   // string stat name
          StatModKey:  1,
          ModType:     opt.mod === 'ADDITIVE' ? 1 : opt.mod === 'MULTIPLICATIVE' ? 2 : 0,
          Value:       opt.max ?? opt.min ?? 0,
        })
      }
      itemByUid[slotId] = { ItemKey: itemKey, EnchantData: enchantList }
    }
    const equippedIds = Object.keys(slots.value).filter(s => slots.value[s])
    return computeHeroStats(
      heroKey.value,
      equippedIds,
      itemByUid,
      wikiByKey.value,
      heroesBase.value,
      gearStats.value,
      gearTypesMap.value,
    )
  })

  // ── Load data ─────────────────────────────────────────────────────────────
  async function loadData() {
    if (dataLoaded.value || dataLoading.value) return
    dataLoading.value = true
    try {
      const [wikiRes, enchRes, heroRes, gearRes, gtRes] = await Promise.all([
        fetch('/wiki_data.json'),
        fetch('/enchant_data.json'),
        fetch('/heroes_base.json'),
        fetch('/gear_stats.json'),
        fetch('/gear_types_map.json'),
      ])
      wikiData.value     = await wikiRes.json()
      enchantData.value  = await enchRes.json()
      heroesBase.value   = await heroRes.json()
      gearStats.value    = await gearRes.json()
      gearTypesMap.value = await gtRes.json()
      dataLoaded.value   = true
    } catch (e) {
      console.error('BuildStore loadData error:', e)
    } finally {
      dataLoading.value = false
    }
  }

  // ── Slot actions ──────────────────────────────────────────────────────────
  function setSlot(slotId, itemKey) {
    if (!itemKey) { const s = { ...slots.value }; delete s[slotId]; slots.value = s }
    else slots.value = { ...slots.value, [slotId]: itemKey }
    // Clear enchants for this slot when item changes
    const ec = { ...enchants.value }
    for (const k of Object.keys(ec)) if (k.startsWith(slotId + ':')) delete ec[k]
    enchants.value = ec
    saveToLS()
  }

  function setEnchant(slotId, socketType, idx, enchKey, optIdx) {
    const eKey = `${slotId}:${socketType}:${idx}`
    if (!enchKey) { const ec = { ...enchants.value }; delete ec[eKey]; enchants.value = ec }
    else enchants.value = { ...enchants.value, [eKey]: { key: enchKey, optIdx: optIdx ?? 0 } }
    saveToLS()
  }

  function toggleSkill(skillKey) {
    const idx = skills.value.indexOf(skillKey)
    if (idx >= 0) skills.value = skills.value.filter(k => k !== skillKey)
    else if (skills.value.length < 3) skills.value = [...skills.value, skillKey]
    saveToLS()
  }

  function clearBuild() {
    slots.value    = {}
    enchants.value = {}
    skills.value   = []
    saveToLS()
  }

  // ── URL share ─────────────────────────────────────────────────────────────
  function buildShareURL() {
    const params = new URLSearchParams()
    params.set('h', heroKey.value)
    const iKeys = BUILD_SLOTS.map(([s]) => slots.value[s] || '').join('.')
    if (iKeys.replace(/\./g, '')) params.set('i', iKeys)
    if (skills.value.length) params.set('k', skills.value.join('.'))
    const eParts = []
    BUILD_SLOTS.forEach(([slotId], partIdx) => {
      for (const [eKey, eVal] of Object.entries(enchants.value)) {
        const [eSlot, socketType, eIdx] = eKey.split(':')
        if (eSlot !== slotId) continue
        const abbr = socketType === 'decoration' ? 'd' : socketType === 'engraving' ? 'e' : 'i'
        eParts.push(`${partIdx}_${abbr}_${eIdx}-${eVal.key}.${eVal.optIdx ?? 0}`)
      }
    })
    if (eParts.length) params.set('e', eParts.join(','))
    return `${window.location.origin}/build?${params.toString()}`
  }

  // ── Firebase save/load ────────────────────────────────────────────────────
  async function saveSharedBuild(name) {
    const { db } = useFirebase()
    const heroName = BUILD_CLASS[heroKey.value] || ''
    // Collect first 10 equipped item icons for preview
    const itemIcons = BUILD_SLOTS
      .map(([s]) => wikiByKey.value[slots.value[s]]?.icon || null)
      .filter(Boolean)
      .slice(0, 10)
    const data = {
      name:      name || 'Build',
      heroKey:   heroKey.value,
      heroName,
      itemIcons,
      slots:     slots.value,
      enchants:  enchants.value,
      skills:    skills.value,
      createdAt: Date.now(),
    }
    const listRef = dbRef(db, 'builds')
    const newRef  = await push(listRef, data)
    return newRef.key
  }

  async function listBuilds() {
    const { db } = useFirebase()
    const snap = await get(dbRef(db, 'builds'))
    if (!snap.exists()) return []
    const entries = []
    snap.forEach(child => {
      entries.push({ id: child.key, ...child.val() })
    })
    return entries.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  }

  async function loadSharedBuild(id) {
    const { db } = useFirebase()
    const snap = await get(dbRef(db, `builds/${id}`))
    if (!snap.exists()) return null
    const data = snap.val()
    heroKey.value  = data.heroKey  || 401
    slots.value    = data.slots    || {}
    enchants.value = data.enchants || {}
    skills.value   = data.skills   || []
    return data
  }

  function loadFromURL(query) {
    try {
      const p = new URLSearchParams(query)
      if (p.has('h')) heroKey.value = Number(p.get('h'))
      if (p.has('i')) {
        const iKeys = p.get('i').split('.')
        const newSlots = {}
        BUILD_SLOTS.forEach(([s], idx) => { if (iKeys[idx]) newSlots[s] = Number(iKeys[idx]) })
        slots.value = newSlots
      }
      if (p.has('k')) skills.value = p.get('k').split('.').map(Number).filter(Boolean)
      if (p.has('e')) {
        const newEnchants = {}
        for (const part of p.get('e').split(',')) {
          const [left, right] = part.split('-')
          if (!left || !right) continue
          const [partIdxStr, abbrStr, idxStr] = left.split('_')
          const [enchKeyStr, optIdxStr] = right.split('.')
          const slotId = BUILD_SLOTS[Number(partIdxStr)]?.[0]
          if (!slotId) continue
          const socketType = abbrStr === 'd' ? 'decoration' : abbrStr === 'e' ? 'engraving' : 'inscription'
          newEnchants[`${slotId}:${socketType}:${idxStr}`] = { key: Number(enchKeyStr), optIdx: Number(optIdxStr) }
        }
        enchants.value = newEnchants
      }
    } catch (e) {
      console.error('loadFromURL error:', e)
    }
  }

  // ── LocalStorage ──────────────────────────────────────────────────────────
  function saveToLS() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        heroKey: heroKey.value,
        slots: slots.value,
        skills: skills.value,
        enchants: enchants.value,
      }))
    } catch {}
  }

  function loadFromLS() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEY) || 'null')
      if (!raw) return
      if (raw.heroKey) heroKey.value  = raw.heroKey
      if (raw.slots)   slots.value    = raw.slots
      if (raw.skills)  skills.value   = raw.skills
      if (raw.enchants) enchants.value = raw.enchants
    } catch {}
  }

  return {
    wikiData, enchantData, heroesBase, gearStats, gearTypesMap,
    dataLoaded, dataLoading,
    heroKey, slots, enchants, skills, heroStats,
    gearItems, wikiByKey, enchantByKey,
    loadData, loadFromLS, loadFromURL, loadSharedBuild, listBuilds,
    setSlot, setEnchant, toggleSkill, clearBuild,
    buildShareURL, saveSharedBuild, saveToLS,
    itemsForSlot, enchantsForSlot,
  }
})
