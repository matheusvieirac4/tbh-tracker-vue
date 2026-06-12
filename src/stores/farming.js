import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'

const FARM_LS  = 'tbh-farming-v1'
export const FO_DIFF   = ['NORMAL', 'NIGHTMARE', 'HELL', 'TORMENT']
export const FO_DLABEL = { NORMAL: 'Normal', NIGHTMARE: 'Nightmare', HELL: 'Hell', TORMENT: 'Torment' }
export const FO_DCOLOR = { NORMAL: '#d9b86a', NIGHTMARE: '#65aee0', HELL: '#d96a5e', TORMENT: '#d66f98' }

// ── Math helpers ──────────────────────────────────────────────────────────────
export function farmParseTime(s) {
  if (!s) return null
  s = String(s).trim().replace(',', '.')
  if (s.includes(':')) {
    const p = s.split(':').map(Number)
    if (p.some(x => !isFinite(x) || x < 0)) return null
    if (p.length === 2) return p[0] * 60 + p[1]
    if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2]
    return null
  }
  const n = Number(s)
  return isFinite(n) && n > 0 ? n : null
}

export function farmFmtTime(s) {
  if (s == null || !isFinite(s)) return '-'
  if (s < 60) return `${Math.max(1, Math.round(s))}s`
  return `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`
}

export function farmTimeHint(s) {
  const sec = farmParseTime(s)
  return sec == null ? '' : farmFmtTime(sec)
}

export function farmFmtNum(n) {
  if (n == null || !isFinite(n)) return '-'
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`
  return String(Math.round(n))
}

export function farmFmtInt(n) {
  return n == null || !isFinite(n) ? '-' : Math.round(n).toLocaleString()
}

export function farmExpMult(heroLv, stageLv) {
  const ahead = heroLv >= stageLv, r = ahead ? 0.5 : 0.4
  const i = Math.log(heroLv + 1) / 10 + 1
  const a = Math.trunc(i * (ahead ? 2 : 5)), o = Math.trunc(i * (ahead ? 5 : 6))
  const diff = Math.abs(heroLv - stageLv)
  if (diff <= a) return 1
  if (diff <= a + o) { const e = (diff - a) / o; return Math.max(1 - (1 - r) * e * e, 0.01) }
  return Math.max((0.01 / r) ** ((diff - a - o) / Math.max(heroLv / 3, 1)) * r, 0.01)
}

function farmBuildModel(points) {
  if (points.length < 2) return null
  let t = 0, n = 0, r = 0, ii = 0, a = 0
  for (const p of points) {
    t  += p.stage.totalHP * p.stage.totalHP
    n  += p.stage.totalHP * p.stage.waves
    r  += p.stage.waves * p.stage.waves
    ii += p.stage.totalHP * p.seconds
    a  += p.stage.waves * p.seconds
  }
  const o = t * r - n * n
  if (Math.abs(o) < 0.001) return null
  let hpSec = (ii * r - a * n) / o, waveSec = (t * a - n * ii) / o
  if (waveSec < 0) { waveSec = 0; hpSec = ii / t }
  if (!isFinite(hpSec) || hpSec <= 0) return null
  const pred = s => hpSec * s.totalHP + waveSec * s.waves
  const avg = points.reduce((s, p) => s + p.seconds, 0) / points.length
  const rmse = Math.sqrt(points.reduce((s, p) => s + (pred(p.stage) - p.seconds) ** 2, 0) / points.length)
  const errPct = points.length >= 3 ? Math.min(30, Math.max(6, Math.round(rmse / avg * 100))) : 18
  const conf = points.length < 3 ? 'baseline' : points.length < 5 ? 'tuned' : 'stable'
  return { hpSec, waveSec, dps: 1 / hpSec, errPct, conf }
}

function farmPredictTime(model, stage) {
  return model.hpSec * stage.totalHP + model.waveSec * stage.waves
}

// ── Store ─────────────────────────────────────────────────────────────────────
export const useFarmingStore = defineStore('farming', () => {
  const stages    = ref([])   // sorted farm_stages.json
  const loaded    = ref(false)
  const loading   = ref(false)
  const loadError = ref(false)

  // User inputs
  const heroLevel   = ref('')
  const expBonus    = ref('')
  const goldBonus   = ref('')
  const mode        = ref('exp')       // 'exp' | 'gold'
  const floorTime   = ref('')
  const ceilingKey  = ref(null)        // stage.key of ceiling
  const ceilingTime = ref('')
  const extras      = ref({})          // { [key]: timeString }
  const diffFilter  = ref('ALL')
  const actFilter   = ref(0)

  // Ceiling dropdown UI state
  const cddOpen       = ref(false)
  const cddSearch     = ref('')
  const cddDiffFilter = ref('ALL')

  // ── Persistence ──────────────────────────────────────────────────────────
  function saveState() {
    try {
      localStorage.setItem(FARM_LS, JSON.stringify({
        heroLevel: heroLevel.value, expBonus: expBonus.value, goldBonus: goldBonus.value,
        mode: mode.value, floorTime: floorTime.value, ceilingKey: ceilingKey.value,
        ceilingTime: ceilingTime.value, extras: extras.value,
        diffFilter: diffFilter.value, actFilter: actFilter.value,
      }))
    } catch {}
  }

  function loadState() {
    try {
      const sv = JSON.parse(localStorage.getItem(FARM_LS) || '{}')
      if (sv.heroLevel)  heroLevel.value  = sv.heroLevel
      if (sv.expBonus)   expBonus.value   = sv.expBonus
      if (sv.goldBonus)  goldBonus.value  = sv.goldBonus
      if (sv.mode)       mode.value       = sv.mode
      if (sv.floorTime)  floorTime.value  = sv.floorTime
      if (typeof sv.ceilingKey === 'number') ceilingKey.value = sv.ceilingKey
      if (sv.ceilingTime) ceilingTime.value = sv.ceilingTime
      if (sv.extras)     extras.value     = sv.extras
      if (sv.diffFilter) diffFilter.value = sv.diffFilter
      if (sv.actFilter != null) actFilter.value = sv.actFilter
    } catch {}
  }

  // ── Load data ─────────────────────────────────────────────────────────────
  async function load() {
    if (loaded.value || loading.value) return
    loading.value  = true
    loadError.value = false
    try {
      const res = await fetch('/farm_stages.json')
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const data = await res.json()
      data.sort((a, b) =>
        FO_DIFF.indexOf(a.difficulty) - FO_DIFF.indexOf(b.difficulty) ||
        a.act - b.act || a.stageNo - b.stageNo
      )
      stages.value = data
      loaded.value = true

      loadState()

      // Default ceiling = last TORMENT stage
      if (ceilingKey.value == null) {
        const t = data.filter(s => s.difficulty === 'TORMENT')
        ceilingKey.value = (t.length ? t[t.length - 1] : data[data.length - 1])?.key ?? null
      }
    } catch {
      loadError.value = true
    } finally {
      loading.value = false
    }
  }

  // ── Rune helpers (from tbh-save-cache) ────────────────────────────────────
  function runeGold() {
    try { return JSON.parse(localStorage.getItem('tbh-save-cache') || 'null')?.runeGold || null } catch { return null }
  }

  function applyRuneBonus(kind) {
    const rg = runeGold()
    if (!rg) return
    if (kind === 'exp'  && rg.expMultiplier)  expBonus.value  = String(Math.round(rg.expMultiplier * 100))
    if (kind === 'gold' && rg.goldMultiplier) goldBonus.value = String(Math.round(rg.goldMultiplier * 100))
    saveState()
  }

  const runeHintExp = computed(() => {
    const rg = runeGold()
    const pct = rg?.expMultiplier ? Math.round(rg.expMultiplier * 100) : 0
    if (!pct) return null
    const applied = Math.abs((Number(expBonus.value) || 0) - pct) < 0.5
    return { pct, applied }
  })

  const runeHintGold = computed(() => {
    const rg = runeGold()
    const pct = rg?.goldMultiplier ? Math.round(rg.goldMultiplier * 100) : 0
    if (!pct) return null
    const applied = Math.abs((Number(goldBonus.value) || 0) - pct) < 0.5
    return { pct, applied }
  })

  const runeFlatBadge = computed(() => {
    const rg = runeGold()
    if (!rg) return null
    const parts = []
    if (rg.additionalGoldStageBoss)      parts.push(`+${farmFmtInt(rg.additionalGoldStageBoss)}/boss`)
    if (rg.additionalGoldNormalMonster)  parts.push(`+${farmFmtInt(rg.additionalGoldNormalMonster)}/mob`)
    if (rg.additionalGold)               parts.push(`+${farmFmtInt(rg.additionalGold)}/kill`)
    if (rg.additionalGoldActBoss)        parts.push(`+${farmFmtInt(rg.additionalGoldActBoss)}/act-boss`)
    return parts.length ? parts.join(' · ') : null
  })

  // ── Ceiling dropdown ──────────────────────────────────────────────────────
  const cddFiltered = computed(() => {
    const q = cddSearch.value.toLowerCase().trim()
    return stages.value.filter(s => {
      if (cddDiffFilter.value !== 'ALL' && s.difficulty !== cddDiffFilter.value) return false
      if (!q) return true
      const name = (s.name['pt-BR'] || s.name['en-US'] || '').toLowerCase()
      return name.includes(q) || s.label.toLowerCase().includes(q) || String(s.level).includes(q)
    })
  })

  const ceilingStage = computed(() => stages.value.find(s => s.key === ceilingKey.value) || null)

  function cddToggle() {
    cddOpen.value = !cddOpen.value
    if (cddOpen.value && ceilingStage.value) {
      cddDiffFilter.value = ceilingStage.value.difficulty
    }
  }

  function cddSelect(key) {
    ceilingKey.value = key
    cddOpen.value = false
    saveState()
  }

  function ceilingStep(dir) {
    const i = stages.value.findIndex(s => s.key === ceilingKey.value)
    const ni = i + dir
    if (ni < 0 || ni >= stages.value.length) return
    ceilingKey.value = stages.value[ni].key
    saveState()
  }

  // ── Extras ───────────────────────────────────────────────────────────────
  const extraKeys = computed(() => Object.keys(extras.value).map(Number))

  const availableExtras = computed(() => {
    const exclude = new Set([1101, ceilingKey.value, ...extraKeys.value])
    return stages.value.filter(s => !exclude.has(s.key))
  })

  function addExtra(key) {
    if (!key) return
    extras.value = { ...extras.value, [key]: extras.value[key] ?? '' }
    saveState()
  }

  function removeExtra(key) {
    const e = { ...extras.value }
    delete e[key]
    extras.value = e
    saveState()
  }

  function setExtraTime(key, val) {
    extras.value = { ...extras.value, [key]: val }
  }

  function clearTimes() {
    floorTime.value = ''
    ceilingTime.value = ''
    extras.value = {}
    saveState()
  }

  // ── Main computation ──────────────────────────────────────────────────────
  const results = computed(() => {
    if (!loaded.value || !stages.value.length) return []
    const floor   = stages.value.find(s => s.key === 1101)
    const ceiling = ceilingStage.value
    if (!ceiling) return []

    const floorSec   = farmParseTime(floorTime.value)
    const ceilSec    = farmParseTime(ceilingTime.value)
    const points     = []
    const measuredMap = new Map()

    if (floor && floorSec != null)   { points.push({ stage: floor,   seconds: floorSec });   measuredMap.set(floor.key, floorSec) }
    if (ceiling && ceilSec != null)  { points.push({ stage: ceiling, seconds: ceilSec });    measuredMap.set(ceiling.key, ceilSec) }

    for (const [k, v] of Object.entries(extras.value)) {
      const sec = farmParseTime(v)
      const s   = stages.value.find(st => st.key === Number(k))
      if (s && sec != null) { points.push({ stage: s, seconds: sec }); measuredMap.set(s.key, sec) }
    }

    const model = farmBuildModel(points)
    if (!model) return []

    const heroLv  = parseInt(heroLevel.value)
    const heroOk  = isFinite(heroLv) && heroLv > 0
    const expB    = Number(expBonus.value)  || 0
    const goldB   = Number(goldBonus.value) || 0
    const expMul  = isFinite(expB)  && expB  > 0 ? 1 + expB  / 100 : 1
    const goldMul = isFinite(goldB) && goldB > 0 ? 1 + goldB / 100 : 1

    const rg = runeGold()
    const goldNt = rg ? s => {
      const count = s.count ?? (s.waves * s.perWave)
      const stageBoss = s.stageNo < 10 ? 1 : 0
      return rg.additionalGold * (count + stageBoss) +
             rg.additionalGoldNormalMonster * count +
             rg.additionalGoldStageBoss * stageBoss
    } : null

    const ceilIdx = stages.value.indexOf(ceiling)
    return stages.value
      .filter((_, i) => i <= ceilIdx)
      .map(s => {
        const meas    = measuredMap.get(s.key)
        const time    = meas != null ? meas : farmPredictTime(model, s)
        const em      = heroOk ? farmExpMult(heroLv, s.level) : 1
        const effExp  = s.expectedEXP * em * expMul
        const expH    = time > 0 ? effExp / time * 3600 : 0
        const effGold = (s.expectedGold + (goldNt ? goldNt(s) : 0)) * goldMul
        const goldH   = time > 0 ? effGold / time * 3600 : 0
        const score   = mode.value === 'gold' ? goldH : expH
        return { stage: s, time, expMult: em, expH, goldH, score, measured: meas != null }
      })
      .filter(r => r.score > 0)
      .sort((a, b) => b.score - a.score)
  })

  const model = computed(() => {
    if (!loaded.value) return null
    const floor   = stages.value.find(s => s.key === 1101)
    const ceiling = ceilingStage.value
    const floorSec = farmParseTime(floorTime.value)
    const ceilSec  = farmParseTime(ceilingTime.value)
    const points   = []
    if (floor && floorSec != null)   points.push({ stage: floor,   seconds: floorSec })
    if (ceiling && ceilSec != null)  points.push({ stage: ceiling, seconds: ceilSec })
    for (const [k, v] of Object.entries(extras.value)) {
      const sec = farmParseTime(v), s = stages.value.find(st => st.key === Number(k))
      if (s && sec != null) points.push({ stage: s, seconds: sec })
    }
    return farmBuildModel(points)
  })

  const hasCalib = computed(() => results.value.length > 0)

  const filteredResults = computed(() => {
    return results.value.filter(r => {
      if (diffFilter.value !== 'ALL' && r.stage.difficulty !== diffFilter.value) return false
      if (actFilter.value !== 0 && r.stage.act !== actFilter.value) return false
      return true
    }).slice(0, 42)
  })

  const rawFiltered = computed(() => {
    return stages.value
      .filter(s => {
        if (diffFilter.value !== 'ALL' && s.difficulty !== diffFilter.value) return false
        if (actFilter.value !== 0 && s.act !== actFilter.value) return false
        return true
      })
      .sort((a, b) => b.expPerHP - a.expPerHP)
      .slice(0, 42)
  })

  const floorStage = computed(() => stages.value.find(s => s.key === 1101) || null)

  const ceilIdx = computed(() => stages.value.findIndex(s => s.key === ceilingKey.value))

  return {
    stages, loaded, loading, loadError,
    heroLevel, expBonus, goldBonus, mode, floorTime, ceilingKey, ceilingTime, extras,
    diffFilter, actFilter,
    cddOpen, cddSearch, cddDiffFilter, cddFiltered,
    ceilingStage, floorStage, ceilIdx,
    extraKeys, availableExtras,
    results, model, hasCalib, filteredResults, rawFiltered,
    runeHintExp, runeHintGold, runeFlatBadge,
    load, saveState, applyRuneBonus,
    cddToggle, cddSelect, ceilingStep,
    addExtra, removeExtra, setExtraTime, clearTimes,
  }
})
