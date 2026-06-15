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

// Flat stat → DPS weight
const DPS_FLAT = {
  AttackDamage: 1.0,
  CriticalChance: 0.3,
  CriticalDamage: 0.2,
  AttackSpeed: 0.05,
  FireDamage: 0.7, ColdDamage: 0.7, LightningDamage: 0.7,
  PoisonDamage: 0.7, PhysicalDamage: 0.7,
  HpLeech: 0.1, MpLeech: 0.05, AddHpPerHit: 0.05,
}
// Multiplicative stat (value/10 = %) → DPS weight per %
const DPS_MULT = {
  AttackDamage: 30, AttackSpeed: 20,
  CriticalChance: 8, CriticalDamage: 5,
  FireDamage: 18, ColdDamage: 18, LightningDamage: 18,
  PoisonDamage: 18, PhysicalDamage: 18,
}

const SURV_FLAT = {
  HpMax: 0.01, ArmorValue: 1.0, HpRegenPerSec: 2.0,
  BlockChance: 0.5, DodgeChance: 0.5,
  FireResistance: 0.3, ColdResistance: 0.3, LightningResistance: 0.3,
  DamageReduction: 3.0,
}
const SURV_MULT = {
  HpMax: 5, DamageReduction: 30,
  BlockChance: 15, DodgeChance: 15, HpRegenPerSec: 5,
  FireResistance: 3, ColdResistance: 3, LightningResistance: 3,
}

function _scoreStats(stats, flatMap, multMap) {
  let s = 0
  for (const st of (stats || [])) {
    const key = st.stat || st.statType || ''
    const val = st.value ?? st.min ?? 0
    if ((st.mod || st.modType || '') === 'MULTIPLICATIVE') {
      s += (val / 10) * (multMap[key] || 0)
    } else {
      s += val * (flatMap[key] || 0)
    }
  }
  return s
}

export function scoreItem(item, goal) {
  if (!item) return 0
  const all = [...(item.stats || []), ...(item.inherent || [])]
  if (goal === 'DPS')      return _scoreStats(all, DPS_FLAT,  DPS_MULT)
  if (goal === 'SURVIVAL') return _scoreStats(all, SURV_FLAT, SURV_MULT)
  // STAT: raw sum of all flat values
  return all.reduce((s, st) => s + (st.value ?? st.min ?? 0), 0)
}

// Map hero save class (cls) to wiki class name
export const WIKI_CLASS = {
  Knight: 'Knight', Ranger: 'Ranger', Sorcerer: 'Sorcerer',
  Priest: 'Priest', Abalist: 'Hunter', Slayer: 'Slayer',
}
