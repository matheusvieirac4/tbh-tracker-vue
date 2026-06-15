import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const GRADE_PT = {
  COMMON:'Comum', UNCOMMON:'Incomum', RARE:'Raro', LEGENDARY:'Lendário',
  IMMORTAL:'Imortal', ARCANA:'Arcana', BEYOND:'Beyond', CELESTIAL:'Celestial',
  DIVINE:'Divino', COSMIC:'Cósmico',
}
export const GRADE_COLOR = {
  COMMON:'#9a9ac0', UNCOMMON:'#40c070', RARE:'#5090ff', LEGENDARY:'#f0a500',
  IMMORTAL:'#e04040', ARCANA:'#c060ff', BEYOND:'#ff6030', CELESTIAL:'#40d0ff',
  DIVINE:'#ffe060', COSMIC:'#ffffff',
}
export const ITEM_TYPES = ['ALCHEMY','SYNTHESIS']

// ── Valores fixos extraídos do IL2CPP ─────────────────────────────────────
const BASE_CUBE_EXP = {
  COMMON: 10, UNCOMMON: 25, RARE: 60, LEGENDARY: 150, IMMORTAL: 400,
  ARCANA: 1000, BEYOND: 2500, CELESTIAL: 6000, DIVINE: 15000, COSMIC: 40000,
}

// Mapeamento gearType do jogo → categoria de scale
const GEAR_CATEGORY = {
  SWORD:'WEAPON', BOW:'WEAPON', STAFF:'WEAPON', SCEPTER:'WEAPON',
  CROSSBOW:'WEAPON', AXE:'WEAPON', HATCHET:'WEAPON',
  SHIELD:'OFFHAND', ARROW:'OFFHAND', ORB:'OFFHAND', TOME:'OFFHAND', BOLT:'OFFHAND',
  HELMET:'ARMOR', ARMOR:'ARMOR', GLOVES:'ARMOR', BOOTS:'ARMOR',
  AMULET:'ACCESSORY', EARING:'ACCESSORY', RING:'ACCESSORY', BRACER:'ACCESSORY',
}

const SCALE_GEAR = { WEAPON: 1.0, OFFHAND: 1.0, ARMOR: 1.0, ACCESSORY: 0.8 }
const SCALE_TYPE = { ALCHEMY: 1.0, SYNTHESIS: 1.5 }
const SCALE_LEVEL_COEFF = 0.01   // ScaleItemLevel = coeff × itemLevel

// XP necessário por nível do cubo (índice 0 = nível 1→2)
const XP_PER_LEVEL = Array.from({ length: 300 }, (_, i) => Math.round(500 * Math.pow(1.12, i)))

const STORAGE_KEY = 'cube_tracker_v2'

export const useCubeStore = defineStore('cube', () => {
  const cubeLevel      = ref(50)
  const cubeExpPercent = ref(0)
  const items          = ref([])   // { id, wikiKey, name, namePtBr, grade, gearType, level, icon, itemType }

  const validRange = computed(() => ({
    min: Math.max(1, cubeLevel.value - 30),
    max: cubeLevel.value + 14,
  }))

  function itemStatus(itemLevel) {
    if (itemLevel > cubeLevel.value + 14) return 'BLOQUEADO'
    if (itemLevel > cubeLevel.value + 9)  return 'RISCO'
    return 'VÁLIDO'
  }

  function calcXp(grade, itemLevel, gearType, itemType) {
    if (itemStatus(itemLevel) === 'BLOQUEADO') return 0
    const base      = BASE_CUBE_EXP[grade]                               ?? 0
    const gearScale = SCALE_GEAR[GEAR_CATEGORY[gearType] ?? 'WEAPON']   ?? 1
    const lvlScale  = SCALE_LEVEL_COEFF * itemLevel
    const typeScale = SCALE_TYPE[itemType]                               ?? 1
    const bonus     = 1 + (cubeExpPercent.value / 100)
    return Math.round(base * gearScale * lvlScale * typeScale * bonus)
  }

  function levelsFromXp(xp) {
    let remaining = xp
    let lvl = cubeLevel.value
    while (remaining > 0 && lvl < XP_PER_LEVEL.length) {
      const needed = XP_PER_LEVEL[lvl - 1] ?? Infinity
      if (remaining >= needed) { remaining -= needed; lvl++ }
      else break
    }
    return { levels: lvl - cubeLevel.value, remainder: remaining }
  }

  function addItem(wikiItem, itemType) {
    items.value.push({
      id: Date.now() + Math.random(),
      wikiKey: wikiItem.key,
      name: wikiItem.namePtBr || wikiItem.name,
      grade: wikiItem.grade,
      gearType: wikiItem.gearType,
      level: wikiItem.level,
      icon: wikiItem.icon,
      itemType,
    })
    persist()
  }

  function removeItem(id)  { items.value = items.value.filter(i => i.id !== id); persist() }

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      cubeLevel: cubeLevel.value,
      cubeExpPercent: cubeExpPercent.value,
      items: items.value,
    }))
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
      if (s.cubeLevel      != null) cubeLevel.value      = s.cubeLevel
      if (s.cubeExpPercent != null) cubeExpPercent.value = s.cubeExpPercent
      if (s.items)                  items.value          = s.items
    } catch {}
  }

  return {
    cubeLevel, cubeExpPercent, items, validRange,
    itemStatus, calcXp, levelsFromXp,
    addItem, removeItem, persist, load,
    GRADE_PT, GRADE_COLOR, ITEM_TYPES,
  }
})
