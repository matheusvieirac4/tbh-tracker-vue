import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { computeHeroStats, BUILD_CLASS, BUILD_SLOTS, BUILD_SLOT_TYPE, SV_STAT_INT_KEY, gearTypesForSlot, CLASS_MAIN_WEAPONS, CLASS_SUB_WEAPONS } from '@/utils/buildStats.js'
import { useFirebase } from '@/composables/useFirebase.js'
import { getAuth } from 'firebase/auth'
import { ref as dbRef, push, get, set } from 'firebase/database'

const LS_KEY = 'tbh_build'

// Default party member state
function emptyMember(heroKey = 401) {
  return { heroKey, slots: {}, enchants: {}, skills: [], skillLevels: {} }
}

export const useBuildStore = defineStore('build', () => {
  // ── Data from server ──────────────────────────────────────────────────────
  const wikiData      = ref([])
  const enchantData   = ref([])
  const heroesBase    = ref({})
  const gearStats     = ref({})
  const gearTypesMap  = ref({})
  const skillData     = ref({})   // skill_data.json — hero skill trees
  const dataLoaded    = ref(false)
  const dataLoading   = ref(false)

  // ── Skill levels ─────────────────────────────────────────────────────────
  // skillLevels: { nodeKey: level } per member
  // For solo: stored on top-level ref; for party: in party[i].skillLevels
  const skillLevels = ref({})   // solo

  // ── Build mode ────────────────────────────────────────────────────────────
  // 'solo' = single hero | 'party' = 3 heroes
  const buildMode = ref('solo')

  // ── Solo build state ──────────────────────────────────────────────────────
  const heroKey  = ref(401)
  const slots    = ref({})
  const skills   = ref([])
  const enchants = ref({})

  // ── Party build state (3 members) ─────────────────────────────────────────
  const party         = ref([emptyMember(401), emptyMember(201), emptyMember(301)])
  const activePartyIdx = ref(0)

  // Convenience computed: current active member's data (works for both modes)
  const activeMember = computed(() => {
    if (buildMode.value === 'solo') return { heroKey: heroKey.value, slots: slots.value, enchants: enchants.value, skills: skills.value, skillLevels: skillLevels.value }
    return party.value[activePartyIdx.value]
  })
  const activeHeroKey  = computed(() => activeMember.value.heroKey)
  const activeSlots    = computed(() => activeMember.value.slots)
  const activeEnchants = computed(() => activeMember.value.enchants)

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

  // Items filtered by class and slot type (uses active member's heroKey)
  function itemsForSlot(slotId) {
    const heroName   = BUILD_CLASS[activeHeroKey.value]
    const validTypes = gearTypesForSlot(slotId)
    return gearItems.value.filter(item => {
      if (!validTypes.includes(item.gearType)) return false
      if (item.classes && item.classes.length && !item.classes.includes(heroName) && !item.classes.includes('All')) return false
      return true
    })
  }

  // ── Watch heroKey (solo) — clear incompatible weapons on class change ──────
  watch(heroKey, (newKey) => {
    if (buildMode.value !== 'solo') return
    _clearIncompatibleWeapons(newKey, slots, enchants)
    saveToLS()
  })

  function _clearIncompatibleWeapons(newKey, slotsRef, enchantsRef) {
    const heroName   = BUILD_CLASS[newKey]
    const validMain  = CLASS_MAIN_WEAPONS[heroName] || []
    const validSub   = CLASS_SUB_WEAPONS[heroName]  || []
    const mainItem   = wikiByKey.value[slotsRef.value.MAIN_WEAPON]
    const subItem    = wikiByKey.value[slotsRef.value.SUB_WEAPON]
    const s = { ...slotsRef.value }
    if (mainItem && !validMain.includes(mainItem.gearType)) delete s.MAIN_WEAPON
    if (subItem  && !validSub.includes(subItem.gearType))   delete s.SUB_WEAPON
    slotsRef.value = s
  }

  function enchantsForSlot(slotId, socketType) {
    const categoryMap = { decoration: 'DECORATION', engraving: 'ENGRAVING', inscription: 'INSCRIPTION' }
    const category    = categoryMap[socketType]
    const slotType    = BUILD_SLOT_TYPE[slotId]
    return enchantData.value.filter(e => {
      if (category && e.category !== category) return false
      return e.groups?.some(g => g.slot === slotType || g.slot === 'All')
    })
  }

  // ── Stats calculation (for a given member config) ─────────────────────────
  function _computeStats(memberHeroKey, memberSlots, memberEnchants, memberSkillLevels = {}) {
    if (!dataLoaded.value) return {}
    const itemByUid = {}
    for (const [slotId, itemKey] of Object.entries(memberSlots)) {
      if (!itemKey) continue
      const item = wikiByKey.value[itemKey]
      if (!item) continue
      const enchantList = []
      for (const [eKey, eVal] of Object.entries(memberEnchants)) {
        const [eSlot] = eKey.split(':')
        if (eSlot !== slotId) continue
        const enchant = enchantByKey.value[eVal.key]
        if (!enchant) continue
        const slotType = BUILD_SLOT_TYPE[slotId]
        const group = enchant.groups?.find(g => g.slot === slotType) || enchant.groups?.find(g => g.slot === 'All') || enchant.groups?.[0]
        const opt   = group?.options?.[eVal.optIdx ?? 0]
        if (!opt) continue
        enchantList.push({
          StatType:   opt.stat,
          StatModKey: 1,
          ModType:    opt.mod === 'ADDITIVE' ? 1 : opt.mod === 'MULTIPLICATIVE' ? 2 : 0,
          Value:      opt.max ?? opt.min ?? 0,
        })
      }
      itemByUid[slotId] = { ItemKey: itemKey, EnchantData: enchantList }
    }
    // Add passive skill bonuses
    const passiveEnchants = []
    const heroTiers = skillData.value[String(memberHeroKey)] || []
    heroTiers.forEach(tier => {
      tier.nodes.forEach(node => {
        if (node.type !== 'PASSIVESKILL') return
        const lvl = memberSkillLevels[node.key] || 0
        if (lvl <= 0) return
        const { stat, mod, valuePerLevel } = node.passive
        passiveEnchants.push({
          StatType:   stat,
          StatModKey: 1,
          ModType:    mod === 'ADDITIVE' ? 1 : 0,
          Value:      valuePerLevel * lvl,
        })
      })
    })
    // Inject passive bonuses into a fake slot
    if (passiveEnchants.length) {
      itemByUid['__passives__'] = { ItemKey: '__passives__', EnchantData: passiveEnchants, _isPassives: true }
    }

    const equippedIds = Object.keys(memberSlots).filter(s => memberSlots[s])
    if (passiveEnchants.length) equippedIds.push('__passives__')
    return computeHeroStats(memberHeroKey, equippedIds, itemByUid, wikiByKey.value, heroesBase.value, gearStats.value, gearTypesMap.value)
  }

  // Stats for current active member (gear + enchants + passives)
  const heroStats = computed(() => _computeStats(activeHeroKey.value, activeSlots.value, activeEnchants.value, activeMember.value.skillLevels || {}))

  // Stats for all party members (party mode only)
  const partyStats = computed(() => {
    if (buildMode.value !== 'party') return []
    return party.value.map(m => _computeStats(m.heroKey, m.slots, m.enchants, m.skillLevels || {}))
  })

  // ── Load data ─────────────────────────────────────────────────────────────
  async function loadData() {
    if (dataLoaded.value || dataLoading.value) return
    dataLoading.value = true
    try {
      const [wikiRes, enchRes, heroRes, gearRes, gtRes, skillRes] = await Promise.all([
        fetch('/wiki_data.json'),
        fetch('/enchant_data.json'),
        fetch('/heroes_base.json'),
        fetch('/gear_stats.json'),
        fetch('/gear_types_map.json'),
        fetch('/skill_data.json'),
      ])
      wikiData.value     = await wikiRes.json()
      enchantData.value  = await enchRes.json()
      heroesBase.value   = await heroRes.json()
      gearStats.value    = await gearRes.json()
      gearTypesMap.value = await gtRes.json()
      skillData.value    = await skillRes.json()
      dataLoaded.value   = true
    } catch (e) {
      console.error('BuildStore loadData error:', e)
    } finally {
      dataLoading.value = false
    }
  }

  // ── Slot / enchant actions (route to solo or active party member) ──────────
  function setSlot(slotId, itemKey) {
    if (buildMode.value === 'solo') {
      if (!itemKey) { const s = { ...slots.value }; delete s[slotId]; slots.value = s }
      else slots.value = { ...slots.value, [slotId]: itemKey }
      const ec = { ...enchants.value }
      for (const k of Object.keys(ec)) if (k.startsWith(slotId + ':')) delete ec[k]
      enchants.value = ec
    } else {
      const m = { ...party.value[activePartyIdx.value] }
      const s = { ...m.slots }
      if (!itemKey) delete s[slotId]; else s[slotId] = itemKey
      const ec = { ...m.enchants }
      for (const k of Object.keys(ec)) if (k.startsWith(slotId + ':')) delete ec[k]
      party.value = party.value.map((p, i) => i === activePartyIdx.value ? { ...m, slots: s, enchants: ec } : p)
    }
    saveToLS()
  }

  function setEnchant(slotId, socketType, idx, enchKey, optIdx) {
    const eKey = `${slotId}:${socketType}:${idx}`
    if (buildMode.value === 'solo') {
      if (!enchKey) { const ec = { ...enchants.value }; delete ec[eKey]; enchants.value = ec }
      else enchants.value = { ...enchants.value, [eKey]: { key: enchKey, optIdx: optIdx ?? 0 } }
    } else {
      const m  = { ...party.value[activePartyIdx.value] }
      const ec = { ...m.enchants }
      if (!enchKey) delete ec[eKey]; else ec[eKey] = { key: enchKey, optIdx: optIdx ?? 0 }
      party.value = party.value.map((p, i) => i === activePartyIdx.value ? { ...m, enchants: ec } : p)
    }
    saveToLS()
  }

  function setPartyHeroKey(idx, key) {
    // Prevent duplicate heroes in the same party
    const alreadyUsed = party.value.some((p, i) => i !== idx && p.heroKey === key)
    if (alreadyUsed) return
    const m = party.value[idx]
    const heroName  = BUILD_CLASS[key]
    const validMain = CLASS_MAIN_WEAPONS[heroName] || []
    const validSub  = CLASS_SUB_WEAPONS[heroName]  || []
    const s = { ...m.slots }
    const mw = wikiByKey.value[s.MAIN_WEAPON]
    const sw = wikiByKey.value[s.SUB_WEAPON]
    if (mw && !validMain.includes(mw.gearType)) delete s.MAIN_WEAPON
    if (sw && !validSub.includes(sw.gearType))  delete s.SUB_WEAPON
    party.value = party.value.map((p, i) => i === idx ? { ...p, heroKey: key, slots: s } : p)
    saveToLS()
  }

  function toggleSkill(skillKey) {
    if (buildMode.value === 'solo') {
      const idx = skills.value.indexOf(skillKey)
      if (idx >= 0) skills.value = skills.value.filter(k => k !== skillKey)
      else if (skills.value.length < 3) skills.value = [...skills.value, skillKey]
    } else {
      const m = party.value[activePartyIdx.value]
      const sk = m.skills || []
      const idx = sk.indexOf(skillKey)
      const newSk = idx >= 0 ? sk.filter(k => k !== skillKey) : sk.length < 3 ? [...sk, skillKey] : sk
      party.value = party.value.map((p, i) => i === activePartyIdx.value ? { ...p, skills: newSk } : p)
    }
    saveToLS()
  }

  function setSkillLevel(nodeKey, level) {
    if (buildMode.value === 'solo') {
      const sl = { ...skillLevels.value }
      if (level <= 0) delete sl[nodeKey]; else sl[nodeKey] = level
      skillLevels.value = sl
    } else {
      const m  = party.value[activePartyIdx.value]
      const sl = { ...(m.skillLevels || {}) }
      if (level <= 0) delete sl[nodeKey]; else sl[nodeKey] = level
      party.value = party.value.map((p, i) => i === activePartyIdx.value ? { ...p, skillLevels: sl } : p)
    }
    saveToLS()
  }

  function clearBuild() {
    if (buildMode.value === 'solo') {
      slots.value       = {}
      enchants.value    = {}
      skills.value      = []
      skillLevels.value = {}
    } else {
      party.value = party.value.map((p, i) =>
        i === activePartyIdx.value ? emptyMember(p.heroKey) : p
      )
    }
    saveToLS()
  }

  function clearAllBuilds() {
    slots.value    = {}
    enchants.value = {}
    skills.value   = []
    party.value    = [emptyMember(401), emptyMember(201), emptyMember(301)]
    saveToLS()
  }

  function startNewBuild(mode) {
    buildMode.value     = mode
    activePartyIdx.value = 0
    clearAllBuilds()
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
  async function saveSharedBuild(name, guide = '', youtubeUrl = '', currentUser = null) {
    const { db, app } = useFirebase()
    const user = currentUser || getAuth(app).currentUser
    const uid        = user?.uid || null
    const authorName = user?.displayName || user?.email?.split('@')[0] || null

    const collectIcons = (memberSlots) =>
      BUILD_SLOTS.map(([s]) => wikiByKey.value[memberSlots[s]]?.icon || null).filter(Boolean).slice(0, 10)

    let data
    if (buildMode.value === 'solo') {
      data = {
        name,
        mode:      'solo',
        heroKey:   heroKey.value,
        heroName:  BUILD_CLASS[heroKey.value] || '',
        itemIcons: collectIcons(slots.value),
        slots:     slots.value,
        enchants:  enchants.value,
        skills:    skills.value,
        guide:      guide || '',
        youtubeUrl: youtubeUrl || '',
        uid, authorName,
        createdAt: Date.now(),
      }
    } else {
      const heroName = BUILD_CLASS[party.value[0]?.heroKey] || ''
      data = {
        name,
        mode:      'party',
        heroName,
        itemIcons: collectIcons(party.value[0]?.slots || {}),
        party:     party.value,
        guide:      guide || '',
        youtubeUrl: youtubeUrl || '',
        uid, authorName,
        createdAt: Date.now(),
      }
    }
    const newRef = await push(dbRef(db, 'builds'), data)
    return newRef.key
  }

  async function updateSharedBuild(id, name, guide = '', youtubeUrl = '', currentUser = null) {
    const { db, app } = useFirebase()
    const user = currentUser || getAuth(app).currentUser
    const uid        = user?.uid || null
    const authorName = user?.displayName || user?.email?.split('@')[0] || null

    const collectIcons = (memberSlots) =>
      BUILD_SLOTS.map(([s]) => wikiByKey.value[memberSlots[s]]?.icon || null).filter(Boolean).slice(0, 10)

    let patch
    if (buildMode.value === 'solo') {
      patch = {
        name, mode: 'solo',
        heroKey:   heroKey.value,
        heroName:  BUILD_CLASS[heroKey.value] || '',
        itemIcons: collectIcons(slots.value),
        slots:     slots.value,
        enchants:  enchants.value,
        skills:    skills.value,
        guide:      guide || '',
        youtubeUrl: youtubeUrl || '',
        uid, authorName,
        updatedAt: Date.now(),
      }
    } else {
      const heroName = BUILD_CLASS[party.value[0]?.heroKey] || ''
      patch = {
        name, mode: 'party',
        heroName,
        itemIcons: collectIcons(party.value[0]?.slots || {}),
        party:     party.value,
        guide:      guide || '',
        youtubeUrl: youtubeUrl || '',
        uid, authorName,
        updatedAt: Date.now(),
      }
    }
    await set(dbRef(db, `builds/${id}`), patch)
    return id
  }

  async function listBuilds() {
    const { db } = useFirebase()
    const snap = await get(dbRef(db, 'builds'))
    if (!snap.exists()) return []
    const entries = []
    snap.forEach(child => { entries.push({ id: child.key, ...child.val() }) })
    return entries.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  }

  async function loadSharedBuild(id) {
    const { db } = useFirebase()
    const snap = await get(dbRef(db, `builds/${id}`))
    if (!snap.exists()) return null
    const data = snap.val()
    buildMode.value = data.mode || 'solo'
    if (buildMode.value === 'party' && data.party) {
      party.value         = data.party
      activePartyIdx.value = 0
    } else {
      heroKey.value  = data.heroKey  || 401
      slots.value    = data.slots    || {}
      enchants.value = data.enchants || {}
      skills.value   = data.skills   || []
    }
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
        buildMode: buildMode.value,
        heroKey: heroKey.value,
        slots: slots.value,
        skills: skills.value,
        enchants: enchants.value,
        skillLevels: skillLevels.value,
        party: party.value,
        activePartyIdx: activePartyIdx.value,
      }))
    } catch {}
  }

  function loadFromLS() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_KEY) || 'null')
      if (!raw) return
      if (raw.buildMode)      buildMode.value      = raw.buildMode
      if (raw.heroKey)        heroKey.value        = raw.heroKey
      if (raw.slots)          slots.value          = raw.slots
      if (raw.skills)         skills.value         = raw.skills
      if (raw.enchants)       enchants.value       = raw.enchants
      if (raw.skillLevels)    skillLevels.value    = raw.skillLevels
      if (raw.party)          party.value          = raw.party
      if (raw.activePartyIdx != null) activePartyIdx.value = raw.activePartyIdx
    } catch {}
  }

  return {
    wikiData, enchantData, heroesBase, gearStats, gearTypesMap,
    dataLoaded, dataLoading,
    buildMode, activePartyIdx,
    heroKey, slots, enchants, skills,
    party, activeMember, activeHeroKey, activeSlots, activeEnchants,
    heroStats, partyStats,
    gearItems, wikiByKey, enchantByKey,
    skillData, skillLevels,
    loadData, loadFromLS, loadFromURL, loadSharedBuild, listBuilds,
    setSlot, setEnchant, setPartyHeroKey, setSkillLevel, toggleSkill, clearBuild, clearAllBuilds, startNewBuild,
    buildShareURL, saveSharedBuild, updateSharedBuild, saveToLS,
    itemsForSlot, enchantsForSlot,
  }
})
