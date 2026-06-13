// Build stat constants & computation — ported from monolith

export const BUILD_CLASS    = { 101:'Knight', 201:'Ranger', 301:'Sorcerer', 401:'Priest', 501:'Hunter', 601:'Slayer' }
export const BUILD_CLASS_GIF = { Knight:'knight.gif', Ranger:'ranger.gif', Sorcerer:'sorcerer.gif', Priest:'priest.gif', Hunter:'hunter.gif', Slayer:'slayer.gif' }
export const BUILD_CLASS_PT  = { Knight:'Cavaleiro', Ranger:'Explorador', Sorcerer:'Feiticeiro', Priest:'Sacerdote', Hunter:'Caçador', Slayer:'Matador' }

export const BUILD_SLOTS = [
  ['MAIN_WEAPON','Arma principal','fa-wand-sparkles'], ['SUB_WEAPON','Arma secundária','fa-shield-halved'],
  ['HELMET','Elmo','fa-helmet-safety'],                ['ARMOR','Armadura','fa-shirt'],
  ['GLOVES','Luvas','fa-mitten'],                      ['BOOTS','Botas','fa-shoe-prints'],
  ['AMULET','Amuleto','fa-gem'],                       ['EARING','Brinco','fa-circle-dot'],
  ['RING','Anel','fa-ring'],                           ['BRACER','Bracelete','fa-link'],
]

export const BUILD_SLOT_TYPE = {
  MAIN_WEAPON:'Weapon', SUB_WEAPON:'Weapon',
  HELMET:'Armor', ARMOR:'Armor', GLOVES:'Armor', BOOTS:'Armor',
  AMULET:'Accessory', EARING:'Accessory', RING:'Accessory', BRACER:'Accessory',
}

// gearTypes that go in each slot category
export const MAIN_WEAPON_TYPES = ['SWORD','BOW','STAFF','SCEPTER','CROSSBOW','AXE','HATCHET']
export const SUB_WEAPON_TYPES  = ['SHIELD','ARROW','ORB','TOME','BOLT']
export const ARMOR_TYPES       = ['HELMET','ARMOR','GLOVES','BOOTS']
export const ACCESSORY_TYPES   = ['AMULET','EARING','RING','BRACER']

export function gearTypesForSlot(slotId) {
  if (slotId === 'MAIN_WEAPON') return MAIN_WEAPON_TYPES
  if (slotId === 'SUB_WEAPON')  return SUB_WEAPON_TYPES
  if (ARMOR_TYPES.includes(slotId))     return [slotId]
  if (ACCESSORY_TYPES.includes(slotId)) return [slotId]
  return []
}

// Class name → which weapon gearTypes are valid main/sub weapons
export const CLASS_MAIN_WEAPONS = {
  Knight:['SWORD'], Ranger:['BOW'], Sorcerer:['STAFF'],
  Priest:['SCEPTER'], Hunter:['CROSSBOW'], Slayer:['AXE','HATCHET'],
}
export const CLASS_SUB_WEAPONS = {
  Knight:['SHIELD'], Ranger:['ARROW'], Sorcerer:['ORB'],
  Priest:['TOME'], Hunter:['BOLT'], Slayer:[],
}

export const BUILD_GRADE_COLOR = {
  COMMON:'#9a9ac0', UNCOMMON:'#40c070', RARE:'#5090ff', LEGENDARY:'#f0a500',
  IMMORTAL:'#e04040', ARCANA:'#c060ff', BEYOND:'#ff6030', CELESTIAL:'#40d0ff',
  DIVINE:'#ffe060', COSMIC:'#ffffff',
}

export const SOCKET_COLOR = { decoration:'#f0a500', engraving:'#4fe5b5', inscription:'#a065d0' }
export const SOCKET_ICON  = { decoration:'fa-gem', engraving:'fa-feather', inscription:'fa-scroll' }
export const SOCKET_PT    = { decoration:'Decoração', engraving:'Gravação', inscription:'Inscrição' }

export const SV_STAT_INT_KEY = {
  1:'AttackDamage',2:'AttackSpeed',3:'CriticalChance',4:'CriticalDamage',5:'MaxHp',6:'Armor',
  7:'MovementSpeed',8:'AreaOfEffect',9:'BaseAttackCountReduction',10:'CooldownReduction',
  11:'SkillRangeExpansion',12:'FireResistance',13:'ColdResistance',14:'LightningResistance',
  15:'ChaosResistance',16:'DodgeChance',17:'BlockChance',20:'Multistrike',21:'HpLeech',
  22:'ProjectileCount',23:'HpRegenPerSec',24:'PhysicalDamagePercent',25:'FireDamagePercent',
  26:'ColdDamagePercent',27:'LightningDamagePercent',28:'ChaosDamagePercent',
  33:'AddHpPerHit',34:'DamageReduction',49:'CastSpeed',50:'SkillHealIncrease',
  51:'SkillDurationIncrease',52:'AllElementalResistance',53:'IncreaseProjectileDamage',
  54:'IncreaseMeleeDamage',55:'IncreaseAreaOfEffectDamage',56:'IncreaseSummonDamage',
  57:'IncreaseProjectileSpeed',58:'AddHpPerKill',
}

export const SV_STAT_PT_NAME = {
  AttackDamage:'Dano de Ataque', AttackSpeed:'Vel. de Ataque', CriticalChance:'Chance de Crítico',
  CriticalDamage:'Dano Crítico', MaxHp:'HP Máximo', Armor:'Armadura', MovementSpeed:'Vel. Movimento',
  CooldownReduction:'Redução de CD', CastSpeed:'Vel. de Conjuração', HpRegenPerSec:'Regen. de HP',
  HpLeech:'Roubo de Vida', DodgeChance:'Chance de Esquiva', BlockChance:'Chance de Bloqueio',
  DamageReduction:'Redução de Dano', PhysicalDamagePercent:'% Dano Físico',
  FireDamagePercent:'% Dano de Fogo', ColdDamagePercent:'% Dano de Gelo',
  LightningDamagePercent:'% Dano Elétrico', ChaosDamagePercent:'% Dano de Caos',
  AreaOfEffect:'Área de Efeito', IncreaseMeleeDamage:'% Dano Corpo a Corpo',
  IncreaseProjectileDamage:'% Dano de Projétil', SkillHealIncrease:'% Cura de Habilidade',
  SkillDurationIncrease:'% Duração de Habilidade', ProjectileCount:'Qtd. Projéteis',
  Multistrike:'Multi-ataque', AllElementalResistance:'Res. Elemental',
  FireResistance:'Res. Fogo', ColdResistance:'Res. Gelo',
  LightningResistance:'Res. Elétrica', ChaosResistance:'Res. Caos',
}

export const SV_STAT_SCALE = {
  AttackDamage:1, MaxHp:1, Armor:1, ProjectileCount:1, Multistrike:1,
  AddHpPerHit:1, AddHpPerKill:1,
  AttackSpeed:100, CastSpeed:100, MovementSpeed:100,
  CriticalChance:1000, CooldownReduction:1000, DodgeChance:1000, BlockChance:100,
  AreaOfEffect:1000, SkillRangeExpansion:100, BaseAttackCountReduction:1000,
  CriticalDamage:1000, PhysicalDamagePercent:1000, FireDamagePercent:1000,
  ColdDamagePercent:1000, LightningDamagePercent:1000, ChaosDamagePercent:1000,
  HpLeech:10, HpRegenPerSec:100,
  IncreaseMeleeDamage:1000, IncreaseProjectileDamage:1000, IncreaseAreaOfEffectDamage:1000,
  IncreaseSummonDamage:1000, IncreaseProjectileSpeed:1000,
  SkillHealIncrease:1000, SkillDurationIncrease:1000,
  FireResistance:1, ColdResistance:1, LightningResistance:1, ChaosResistance:1,
  AllElementalResistance:1, DamageReduction:1,
}

const SV_STAT_FMT = {
  AttackDamage:'int', MaxHp:'int', Armor:'int', ProjectileCount:'int', Multistrike:'int',
  AddHpPerHit:'int', AddHpPerKill:'int',
  AttackSpeed:'spd', CastSpeed:'spd',
  MovementSpeed:'move',
  CriticalChance:'pct1', CooldownReduction:'pct1', DodgeChance:'pct1',
  SkillRangeExpansion:'pct1', BaseAttackCountReduction:'pct1',
  BlockChance:'pct1', ElementalDodgeChance:'pct1', ElementalBlockChance:'pct1',
  CriticalDamage:'pctI', PhysicalDamagePercent:'pctI', FireDamagePercent:'pctI',
  ColdDamagePercent:'pctI', LightningDamagePercent:'pctI', ChaosDamagePercent:'pctI',
  AreaOfEffect:'pctI', IncreaseMeleeDamage:'pct1', IncreaseProjectileDamage:'pct1',
  IncreaseAreaOfEffectDamage:'pct1', IncreaseSummonDamage:'pct1', IncreaseProjectileSpeed:'pct1',
  SkillHealIncrease:'pct1', SkillDurationIncrease:'pct1',
  HpLeech:'leech', HpRegenPerSec:'regen',
  FireResistance:'rawpct', ColdResistance:'rawpct', LightningResistance:'rawpct',
  ChaosResistance:'rawpct', AllElementalResistance:'rawpct', DamageReduction:'rawpct',
}

export function svFmtStat(key, val) {
  if (val == null || isNaN(val)) return '0'
  switch (SV_STAT_FMT[key]) {
    case 'spd':    return val.toFixed(2)
    case 'move':   return Math.round(val * 100).toLocaleString('pt-BR')
    case 'pct1':   return (val * 100).toFixed(1) + '%'
    case 'pctI':   return Math.round(val * 100) + '%'
    case 'leech':  return (+val.toFixed(1)) + '%'
    case 'rawpct': return (+val.toFixed(1)) + '%'
    case 'regen':  return String(+val.toFixed(1))
    default:       return Math.round(val).toLocaleString('pt-BR')
  }
}

export function computeHeroStats(heroKey, equippedItemIds, itemByUid, wikiByKey, heroesBase, gearStats, gearTypesMap) {
  const mods = []
  const heroBase = heroesBase?.[heroKey]
  if (heroBase) {
    for (const [stat, raw] of Object.entries(heroBase)) {
      if (raw != null) mods.push({ stat, mod: 'FLAT', raw })
    }
  }
  for (const uid of (equippedItemIds || [])) {
    if (!uid) continue
    const saved = itemByUid[String(uid)]
    if (!saved) continue
    const witem = wikiByKey[saved.ItemKey]
    const gearStat = gearStats?.[String(saved.ItemKey)]
    if (gearStat && witem?.gearType) {
      const gt = gearTypesMap?.[witem.gearType]
      if (gt?.s1 && gt.s1 !== 'NONE') mods.push({ stat: gt.s1, mod: gt.m1 || 'FLAT', raw: gearStat.b1 || 0 })
      if (gt?.s2 && gt.s2 !== 'NONE') mods.push({ stat: gt.s2, mod: gt.m2 || 'FLAT', raw: gearStat.b2 || 0 })
      for (const inh of (gearStat.inh || [])) {
        if (inh.st && inh.st !== 'NONE') mods.push({ stat: inh.st, mod: inh.mt || 'FLAT', raw: inh.v || 0 })
      }
    }
    for (const e of (saved.EnchantData || [])) {
      if (!e.StatType) continue
      // StatType can be a string name ("FireDamagePercent") or an integer ID
      const key = typeof e.StatType === 'string' && isNaN(Number(e.StatType))
        ? e.StatType
        : SV_STAT_INT_KEY[Number(e.StatType)]
      if (!key) continue
      const mod = e.ModType === 1 ? 'ADDITIVE' : e.ModType === 2 ? 'MULTIPLICATIVE' : 'FLAT'
      mods.push({ stat: key, mod, raw: e.Value || 0 })
    }
  }
  const result = {}
  const allStats = [...new Set(mods.map(m => m.stat))]
  for (const key of allStats) {
    const scale = SV_STAT_SCALE[key] || 1
    let base = 0, addPct = 0, mult = 1
    for (const m of mods) {
      if (m.stat !== key) continue
      if (m.mod === 'ADDITIVE')           addPct += m.raw / 1000
      else if (m.mod === 'MULTIPLICATIVE') mult   *= 1 + m.raw / 1000
      else                                 base   += m.raw / scale
    }
    result[key] = (base + addPct * base) * mult
  }
  return result
}
