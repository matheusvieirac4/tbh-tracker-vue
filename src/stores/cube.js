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

// ── Valores extraídos de sharedassets0.assets ──────────────────────────────
const BASE_CUBE_EXP = {
  COMMON: 10, UNCOMMON: 30, RARE: 90, LEGENDARY: 270, IMMORTAL: 810,
  ARCANA: 2592, BEYOND: 8294, CELESTIAL: 29029, DIVINE: 101602, COSMIC: 355607,
}

// ScaleItemLevel — lookup por nível (itens existem de 5 em 5)
const SCALE_ITEM_LEVEL = {
   5: 10,   10: 40,   15: 120,  20: 240,  25: 408,
  30: 612,  35: 816,  40: 1020, 45: 1224, 50: 1428,
  55: 1632, 60: 1836, 65: 2040, 70: 2244, 75: 2448,
  80: 2652, 85: 2856, 90: 3060,
}

// ScaleGearType — por tipo de equipamento
const SCALE_GEAR_TYPE = {
  SWORD: 1.0, AXE: 1.0, BOW: 1.0, STAFF: 1.0, SCEPTER: 1.0, CROSSBOW: 1.0,
  ARMOR: 1.0,
  HELMET: 0.8, GLOVES: 0.75, BOOTS: 0.7,
  ARROW: 2.0, ORB: 2.0, SHIELD: 2.0, TOME: 2.0, BOLT: 2.0, HATCHET: 2.0,
  EARING: 3.0, RING: 3.0, BRACER: 3.0,
  AMULET: 4.0,
}

// ScaleItemType — tipo do item (GEAR = equipamento, MATERIAL = material)
const SCALE_ITEM_TYPE = { GEAR: 1.0, MATERIAL: 12.0 }

// XP necessário por nível do cubo — extraído de CubeLevelInfoData
// índice 0 = XP para subir do nível 1 para o 2; nível máximo = 100
const XP_PER_LEVEL = [
  15, 40, 100, 250, 400, 600, 850, 1150, 1550, 2150,
  2950, 4050, 5450, 7250, 9450, 12150, 15350, 19050, 23250, 27950,
  33250, 39250, 46050, 53750, 62450, 72250, 83250, 95550, 109250, 124450,
  141250, 159750, 180050, 202250, 226450, 252750, 281250, 312050, 345250, 380950,
  419250, 460250, 504050, 550750, 600450, 653250, 709250, 768550, 831250, 897450,
  967250, 1040750, 1118050, 1199250, 1284450, 1373750, 1467250, 1565050, 1667250, 1773950,
  1885250, 2001250, 2122050, 2247750, 2378450, 2514250, 2655250, 2801550, 2953250, 3110450,
  3273250, 3441750, 3616050, 3796250, 3982450, 4174750, 4373250, 4578050, 4789250, 5006950,
  5231250, 5462250, 5700050, 5944750, 6196450, 6455250, 6721250, 6994550, 7275250, 7563450,
  7859250, 8162750, 8474050, 8793250, 9120450, 9455750, 9799250, 10151050, 10511250,
]

const CUBE_MAX_LEVEL = 100

const STORAGE_KEY = 'cube_tracker_v3'

export const useCubeStore = defineStore('cube', () => {
  const cubeLevel      = ref(50)
  const cubeExpPercent = ref(0)
  const items          = ref([])   // { id, wikiKey, name, grade, gearType, level, icon }

  const validRange = computed(() => ({
    min: 5,
    max: cubeLevel.value + 15,
  }))

  // Trava de nível: itens mais de 15 acima do cubo não concedem XP
  function itemStatus(itemLevel) {
    if (itemLevel > cubeLevel.value + 15) return 'BLOQUEADO'
    if (itemLevel > cubeLevel.value + 9)  return 'RISCO'
    return 'VÁLIDO'
  }

  function calcXp(grade, itemLevel, gearType) {
    if (itemStatus(itemLevel) === 'BLOQUEADO') return 0
    const base      = BASE_CUBE_EXP[grade]          ?? 0
    const lvlScale  = resolveItemLevelScale(itemLevel)
    const gearScale = SCALE_GEAR_TYPE[gearType]     ?? 1.0
    const typeScale = SCALE_ITEM_TYPE['GEAR']        // todos os itens wiki são gear
    const bonus     = 1 + (cubeExpPercent.value / 100)
    return Math.round(base * lvlScale * gearScale * typeScale * bonus)
  }

  function resolveItemLevelScale(level) {
    if (SCALE_ITEM_LEVEL[level] !== undefined) return SCALE_ITEM_LEVEL[level]
    // interpolação linear para níveis fora da tabela
    const rounded = Math.round(level / 5) * 5
    return SCALE_ITEM_LEVEL[Math.max(5, Math.min(90, rounded))] ?? 1
  }

  function levelsFromXp(xp) {
    let remaining = xp
    let lvl = cubeLevel.value
    while (remaining > 0 && lvl < CUBE_MAX_LEVEL) {
      const needed = XP_PER_LEVEL[lvl - 1] ?? Infinity
      if (remaining >= needed) { remaining -= needed; lvl++ }
      else break
    }
    return { levels: lvl - cubeLevel.value, remainder: remaining }
  }

  function addItem(wikiItem) {
    items.value.push({
      id: Date.now() + Math.random(),
      wikiKey: wikiItem.key,
      name: wikiItem.namePtBr || wikiItem.name,
      grade: wikiItem.grade,
      gearType: wikiItem.gearType,
      level: wikiItem.level,
      icon: wikiItem.icon,
    })
    persist()
  }

  function removeItem(id) { items.value = items.value.filter(i => i.id !== id); persist() }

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
    CUBE_MAX_LEVEL,
  }
})
