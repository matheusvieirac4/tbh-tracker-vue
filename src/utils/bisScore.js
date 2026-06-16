export const SLOT_PARTS = [
  { idx: 0, part: 'MAIN_WEAPON', label: 'Arma Principal' },
  { idx: 1, part: 'SUB_WEAPON',  label: 'Arma Secundária' },
  { idx: 2, part: 'HELMET',      label: 'Capacete' },
  { idx: 3, part: 'ARMOR',       label: 'Armadura' },
  { idx: 4, part: 'GLOVES',      label: 'Luvas' },
  { idx: 5, part: 'BOOTS',       label: 'Botas' },
  { idx: 6, part: 'AMULET',      label: 'Amuleto' },
  { idx: 7, part: 'EARING',      label: 'Brinco' },
  { idx: 8, part: 'RING',        label: 'Anel' },
  { idx: 9, part: 'BRACER',      label: 'Bracelete' },
]

// Stat names exactly as they appear in wiki_data.json
// FLAT/ADDITIVE stats → DPS weight
const DPS_FLAT = {
  AttackDamage:   1.0,
  CriticalChance: 0.4,
  CriticalDamage: 0.25,
  AttackSpeed:    0.06,
  HpLeech:        0.15,
  AddHpPerHit:    0.05,
  AddHpPerKill:   0.03,
  Multistrike:    2.0,
}
// MULTIPLICATIVE stats (value/10 = %) → DPS weight per %
const DPS_MULT = {
  AttackDamage:   30,
  AttackSpeed:    20,
  CriticalChance: 8,
  CriticalDamage: 5,
}

// FLAT/ADDITIVE stats → SURVIVAL weight
const SURV_FLAT = {
  MaxHp:                  0.012,   // 1000 HP = 12 pts
  Armor:                  1.2,     // main defensive stat on helmets/armor
  DamageReduction:        4.0,     // % flat reduction — very impactful
  DamageAbsorption:       3.0,     // absorbs damage
  BlockChance:            0.8,
  DodgeChance:            0.8,
  HpRegenPerSec:          3.0,
  AllElementalResistance: 0.5,
  CooldownReduction:      0.5,     // helps healing skills
  SkillHealIncrease:      0.6,
}
// No MULTIPLICATIVE survival stats in current wiki data

function _scoreStats(stats, flatMap, multMap) {
  let s = 0
  for (const st of (stats || [])) {
    const key = st.stat || st.statType || ''
    const val = st.value ?? st.min ?? 0
    const mod = st.mod || st.modType || ''
    if (mod === 'MULTIPLICATIVE') {
      s += (val / 10) * ((multMap && multMap[key]) || 0)
    } else {
      // FLAT and ADDITIVE both treated as flat contribution
      s += val * (flatMap[key] || 0)
    }
  }
  return s
}

export function scoreItem(item, goal) {
  if (!item) return 0
  const all = [...(item.stats || []), ...(item.inherent || [])]
  if (goal === 'DPS')      return _scoreStats(all, DPS_FLAT, DPS_MULT)
  if (goal === 'SURVIVAL') return _scoreStats(all, SURV_FLAT, null)
  // STAT: raw sum of all values
  return all.reduce((s, st) => s + (st.value ?? st.min ?? 0), 0)
}

// Map hero save class (cls) to wiki class name
export const WIKI_CLASS = {
  Knight: 'Knight', Ranger: 'Ranger', Sorcerer: 'Sorcerer',
  Priest: 'Priest', Abalist: 'Hunter', Slayer: 'Slayer',
}
