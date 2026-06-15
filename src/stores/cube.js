import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const GRADES     = ['COMMON','UNCOMMON','RARE','LEGENDARY','IMMORTAL','ARCANA','BEYOND','CELESTIAL','DIVINE','COSMIC']
export const GEAR_TYPES = ['WEAPON','ARMOR','ACCESSORY']
export const ITEM_TYPES = ['ALCHEMY','SYNTHESIS']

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

const STORAGE_KEY = 'cube_tracker_v1'

function defaultState() {
  return {
    cubeLevel: 50,
    cubeExpPercent: 0,
    // Base XP por grade — placeholder; usuário deve calibrar
    baseExp: {
      COMMON: 10, UNCOMMON: 25, RARE: 60, LEGENDARY: 150, IMMORTAL: 400,
      ARCANA: 1000, BEYOND: 2500, CELESTIAL: 6000, DIVINE: 15000, COSMIC: 40000,
    },
    scaleGearType: { WEAPON: 1.0, ARMOR: 1.0, ACCESSORY: 0.8 },
    scaleItemType: { ALCHEMY: 1.0, SYNTHESIS: 1.5 },
    // ScaleItemLevel = coeff * itemLevel
    scaleItemLevelCoeff: 0.01,
    // XP necessário por nível do cubo (índice 0 = nível 1→2)
    xpPerLevel: Array.from({ length: 200 }, (_, i) => Math.round(500 * Math.pow(1.12, i))),
    items: [],
    calibrationLogs: [],
  }
}

export const useCubeStore = defineStore('cube', () => {
  const cubeLevel          = ref(50)
  const cubeExpPercent     = ref(0)
  const baseExp            = ref({ ...defaultState().baseExp })
  const scaleGearType      = ref({ ...defaultState().scaleGearType })
  const scaleItemType      = ref({ ...defaultState().scaleItemType })
  const scaleItemLevelCoeff = ref(0.01)
  const xpPerLevel         = ref([...defaultState().xpPerLevel])
  const items              = ref([])
  const calibrationLogs    = ref([])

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
    const base      = baseExp.value[grade]          ?? 0
    const gearScale = scaleGearType.value[gearType] ?? 1
    const lvlScale  = scaleItemLevelCoeff.value * itemLevel
    const typeScale = scaleItemType.value[itemType] ?? 1
    const bonus     = 1 + (cubeExpPercent.value / 100)
    return Math.round(base * gearScale * lvlScale * typeScale * bonus)
  }

  // XP total acumulado para chegar ao nível N
  function xpToReach(targetLevel) {
    let total = 0
    for (let i = cubeLevel.value - 1; i < Math.min(targetLevel - 1, xpPerLevel.value.length); i++) {
      total += xpPerLevel.value[i] ?? 0
    }
    return total
  }

  // Quantos níveis ganhos com X de XP a partir do cubeLevel atual
  function levelsFromXp(xp) {
    let remaining = xp
    let lvl = cubeLevel.value
    while (remaining > 0 && lvl < xpPerLevel.value.length) {
      const needed = xpPerLevel.value[lvl - 1] ?? Infinity
      if (remaining >= needed) { remaining -= needed; lvl++ }
      else break
    }
    return { levels: lvl - cubeLevel.value, remainder: remaining }
  }

  function addItem(item)    { items.value.push({ id: Date.now() + Math.random(), ...item }); persist() }
  function removeItem(id)   { items.value = items.value.filter(i => i.id !== id);            persist() }
  function addLog(log)      { calibrationLogs.value.unshift({ id: Date.now(), ts: Date.now(), ...log }); persist() }
  function removeLog(id)    { calibrationLogs.value = calibrationLogs.value.filter(l => l.id !== id); persist() }

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      cubeLevel: cubeLevel.value, cubeExpPercent: cubeExpPercent.value,
      baseExp: baseExp.value, scaleGearType: scaleGearType.value,
      scaleItemType: scaleItemType.value, scaleItemLevelCoeff: scaleItemLevelCoeff.value,
      xpPerLevel: xpPerLevel.value, items: items.value, calibrationLogs: calibrationLogs.value,
    }))
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
      if (s.cubeLevel != null)          cubeLevel.value          = s.cubeLevel
      if (s.cubeExpPercent != null)     cubeExpPercent.value     = s.cubeExpPercent
      if (s.baseExp)                    baseExp.value            = { ...defaultState().baseExp, ...s.baseExp }
      if (s.scaleGearType)              scaleGearType.value      = { ...defaultState().scaleGearType, ...s.scaleGearType }
      if (s.scaleItemType)              scaleItemType.value      = { ...defaultState().scaleItemType, ...s.scaleItemType }
      if (s.scaleItemLevelCoeff != null) scaleItemLevelCoeff.value = s.scaleItemLevelCoeff
      if (s.xpPerLevel?.length)         xpPerLevel.value         = s.xpPerLevel
      if (s.items)                      items.value              = s.items
      if (s.calibrationLogs)            calibrationLogs.value    = s.calibrationLogs
    } catch {}
  }

  function exportJson()  { return JSON.stringify({ cubeLevel: cubeLevel.value, cubeExpPercent: cubeExpPercent.value, baseExp: baseExp.value, scaleGearType: scaleGearType.value, scaleItemType: scaleItemType.value, scaleItemLevelCoeff: scaleItemLevelCoeff.value, xpPerLevel: xpPerLevel.value, items: items.value, calibrationLogs: calibrationLogs.value }, null, 2) }
  function importJson(str) { try { const s = JSON.parse(str); Object.assign({ cubeLevel, cubeExpPercent, baseExp, scaleGearType, scaleItemType, scaleItemLevelCoeff, xpPerLevel, items, calibrationLogs }, {}); load(); persist() } catch(e) { throw new Error('JSON inválido: ' + e.message) } }

  return {
    cubeLevel, cubeExpPercent, baseExp, scaleGearType, scaleItemType,
    scaleItemLevelCoeff, xpPerLevel, items, calibrationLogs,
    validRange, itemStatus, calcXp, levelsFromXp,
    addItem, removeItem, addLog, removeLog,
    persist, load, exportJson, importJson,
    GRADES, GRADE_PT, GRADE_COLOR, GEAR_TYPES, ITEM_TYPES,
  }
})
