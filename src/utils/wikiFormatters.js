export const STAT_NAMES = {
  AttackDamage: 'Attack Damage',
  AttackSpeed: 'Attack Speed',
  CriticalChance: 'Critical Chance',
  CriticalDamage: 'Critical Damage',
  HpMax: 'Max HP',
  HpRegenPerSec: 'HP Regen per Sec',
  BlockChance: 'Block Chance',
  DodgeChance: 'Dodge Chance',
  DamageReduction: 'Damage Reduction',
  FireDamage: 'Fire Damage',
  ColdDamage: 'Cold Damage',
  LightningDamage: 'Lightning Damage',
  PoisonDamage: 'Poison Damage',
  PhysicalDamage: 'Physical Damage',
  FireResistance: 'Fire Resistance',
  ColdResistance: 'Cold Resistance',
  LightningResistance: 'Lightning Resistance',
  ArmorValue: 'Armor',
  HpLeech: 'HP Leech',
  MpLeech: 'MP Leech',
  AddHpPerHit: 'Add HP per Hit',
  CooldownReduction: 'Cooldown Reduction',
}

export function statLabel(key) {
  return STAT_NAMES[key] || key.replace(/([A-Z])/g, ' $1').trim()
}

export function formatStatValue(stat) {
  const mod = stat.mod || stat.modType || ''
  const val = stat.value !== undefined ? stat.value : null
  const min = stat.min !== undefined ? stat.min : null
  const max = stat.max !== undefined ? stat.max : null
  const name = statLabel(stat.stat || stat.statType || '')

  if (min !== null && max !== null) {
    if (mod === 'MULTIPLICATIVE') return `+${(min / 10).toFixed(1)}~${(max / 10).toFixed(1)}% ${name}`
    return `+${min}~${max} ${name}`
  }
  if (val !== null) {
    if (mod === 'MULTIPLICATIVE') return `+${(val / 10).toFixed(1)}% ${name}`
    return `+${val} ${name}`
  }
  return name
}

export function tierBadgeClass(tier) {
  if (tier >= 5) return 't5'
  if (tier === 4) return 't4'
  if (tier === 3) return 't3'
  if (tier === 2) return 't2'
  return 't1'
}

export function gradeLabel(g) {
  if (!g) return ''
  return g.charAt(0) + g.slice(1).toLowerCase()
}

export function gearTypeLabel(g) {
  if (!g) return ''
  return g.charAt(0) + g.slice(1).toLowerCase()
}

export function matTypeLabel(t) {
  if (!t) return ''
  return t.replace(/_/g, ' ').replace(/\w/g, c => c.toUpperCase()).toLowerCase().replace(/^\w/, c => c.toUpperCase())
}

export function steamMarketUrl(item) {
  const isGear = item.itemType === 'GEAR'
  const rarityCapital = item.grade ? item.grade.charAt(0) + item.grade.slice(1).toLowerCase() : ''
  let mktName = item.name
  if (isGear && rarityCapital && item.grade !== 'COMMON') mktName = `${item.name} (${rarityCapital}) A`
  return `https://steamcommunity.com/market/listings/3678970/${encodeURIComponent(mktName)}`
}
