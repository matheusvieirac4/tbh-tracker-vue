export const SV_HERO_META = {
  101: { name: 'Cavaleiro',  cls: 'Knight'   },
  201: { name: 'Explorador', cls: 'Ranger'   },
  301: { name: 'Feiticeiro', cls: 'Sorcerer' },
  401: { name: 'Sacerdote',  cls: 'Priest'   },
  501: { name: 'Caçador',    cls: 'Abalist'  },
  601: { name: 'Matador',    cls: 'Slayer'   },
}

export const PROF_CLASS_GIF = {
  Knight:   'knight.gif',
  Ranger:   'ranger.gif',
  Sorcerer: 'sorcerer.gif',
  Priest:   'priest.gif',
  Abalist:  'hunter.gif',
  Slayer:   'slayer.gif',
}

export const PROF_DIFF_NAME = { 1: 'Normal', 2: 'Nightmare', 3: 'Hell', 4: 'Torment' }

export const SV_SKILL_NAMES = {
  10101:'Estocada Perfurante',10201:'Investida do Escudo',10301:'Golpe de Retribuição',
  10401:'Campo de Égide',10501:'Lâmina Sagrada',10601:'Vontade Inabalável',
  20101:'Tiro Rápido',20201:'Tiro Disperso',20301:'Chuva de Flechas',
  20401:'Surto Veloz',20501:'Flecha Perfurante',20601:'Disparo Espetador',
  30101:'Bola de Fogo',30201:'Orbe de Gelo',30301:'Raio',
  30401:'Hidra de Chamas',30501:'Nevasca',30601:'Golpe Meteórico',
  40101:'Cura',40201:'Bênção do Poder',40301:'Ira dos Céus',
  40401:'Santuário',40501:'Bênção de Proteção',40601:'Ressurreição',
  50101:'Virote Explosivo',50201:'Virote de Gelo',50301:'Recarga Rápida',
  50401:'Armadilha de Carga',50501:'Torre de Besta',50601:'Virote de Choque',
  60101:'Salto Devastador',60201:'Golpe Esmagador',60301:'Grito do Comandante',
  60401:'Golpe no Chão',60501:'Giro de Machado',60601:'Sede de Sangue',
}

export const SV_GRADE_PT = {
  COMMON:'Comum', UNCOMMON:'Incomum', RARE:'Raro', LEGENDARY:'Lendário',
  IMMORTAL:'Imortal', ARCANA:'Arcana', BEYOND:'Beyond',
  CELESTIAL:'Celestial', DIVINE:'Divino', COSMIC:'Cósmico',
}

export function svSkillName(key) {
  if (!key || key === -1) return null
  if (key % 10000 === 1) return 'Ataque Base'
  return SV_SKILL_NAMES[key] || ('Skill ' + key)
}

export function profDotNetTicksToDate(ticks) {
  try { return new Date(Number(ticks) / 10000 - 62135596800000) } catch { return null }
}

export function profDecodeStage(key) {
  if (!key) return '—'
  const tier = Math.floor(key / 1000), rest = key % 1000
  const act = Math.floor(rest / 100), stage = rest % 100
  return `${act}-${stage} ${PROF_DIFF_NAME[tier] || ''}`.trim()
}

export function profAggSub0(player, type) {
  return (player.aggregateSaveDatas || []).find(e => e.Type === type && e.SubKey === 0)?.Value ?? null
}

// Build normalized profile object from parsed player save
export function buildProfileFromPlayer(player) {
  const cs = player.commonSaveData || {}
  const heroByKey = {}
  ;(player.heroSaveDatas || []).forEach(h => { heroByKey[h.heroKey] = h })
  const party = (cs.arrangedHeroKey || []).filter(k => k).map(k => {
    const h = heroByKey[k]
    if (!h) return null
    const meta   = SV_HERO_META[k] || { name: 'Herói ' + k, cls: '' }
    const skills = (h.equippedSKillKey || []).filter(s => s > 0).map(s => SV_SKILL_NAMES[s] || ('#' + s))
    return { key: k, name: meta.name, cls: meta.cls, level: h.HeroLevel, skills }
  }).filter(Boolean)

  return {
    meta: {
      activeTs:  profDotNetTicksToDate(cs.lastSavedTime)?.getTime() || null,
      playTime:  cs.playTime || 0,
      version:   cs.version  || '',
    },
    stats: {
      maxStageKey:  cs.maxCompletedStage || 0,
      totalDamage:  profAggSub0(player, 2),
      xpGained:     (player.heroSaveDatas || []).reduce((s, h) => s + (Number(h.HeroExp) || 0), 0),
      gold:         (player.currenySaveDatas || []).find(c => c.Key === 100001)?.Quantity ?? 0,
      mobsKilled:   profAggSub0(player, 0),
      runs:         profAggSub0(player, 15),
    },
    party,
  }
}

// Build compact bag snapshot from a list of slots
function _slotsToSnapshot(slots, itemByUid, wikiByKey) {
  const seen = new Set()
  const result = []
  slots.forEach(slot => {
    const uid = String(slot.ItemUniqueId || slot.ItemUniqueID || 0)
    if (!uid || uid === '0' || seen.has(uid)) return
    seen.add(uid)
    const saved = itemByUid[uid]
    if (!saved?.ItemKey) return
    const witem = wikiByKey[String(saved.ItemKey)]
    result.push({
      k:  saved.ItemKey,
      g:  witem?.grade    || '',
      ic: witem?.icon     || '',
      n:  witem?.name     || ('Item ' + saved.ItemKey),
      pt: witem?.namePtBr || '',
      tr: witem?.tradable ?? false,
    })
  })
  return result
}

function _buildLookups(player, wikiItems) {
  const itemByUid = {}
  ;(player.itemSaveDatas || []).forEach(i => { itemByUid[String(i.UniqueId)] = i })
  const wikiByKey = {}
  wikiItems.forEach(i => { wikiByKey[String(i.key)] = i })
  return { itemByUid, wikiByKey }
}

// Player inventory only (equipped bag slots)
export function buildBagSnapshot(player, wikiItems = []) {
  const { itemByUid, wikiByKey } = _buildLookups(player, wikiItems)
  return _slotsToSnapshot(player.inventorySaveDatas || [], itemByUid, wikiByKey)
}

// Stash (baús) only
export function buildStashSnapshot(player, wikiItems = []) {
  const { itemByUid, wikiByKey } = _buildLookups(player, wikiItems)
  return _slotsToSnapshot(player.stashSaveDatas || [], itemByUid, wikiByKey)
}

// Extract cube data (CubeExpPercent = permanent account bonus from EAccountStatus)
// Tries multiple known field paths — update if game save structure changes
export function extractCubeData(player) {
  const candidates = [
    player.cubeSaveData,
    player.accountSaveData,
    player.commonSaveData,
  ]
  for (const src of candidates) {
    if (!src) continue
    const level      = src.CubeLevel      ?? src.cubeLevel      ?? null
    const expPercent = src.CubeExpPercent ?? src.cubeExpPercent ?? null
    if (level != null || expPercent != null) return { level, expPercent }
  }
  return { level: null, expPercent: null }
}

// All unlocked heroes (not just party) for BIS
export function buildAllHeroesSnapshot(player) {
  return (player.heroSaveDatas || [])
    .filter(h => h.IsUnLock)
    .map(h => {
      const meta = SV_HERO_META[h.heroKey] || { name: 'Herói ' + h.heroKey, cls: '' }
      return { key: h.heroKey, name: meta.name, cls: meta.cls, level: h.HeroLevel || 0 }
    })
    .sort((a, b) => b.level - a.level)
}

// Build equipped snapshot: { heroKey: [{idx, uid, item}] }
// item = wiki item object or null
export function buildEquippedSnapshot(player, wikiItems = []) {
  const itemByUid = {}
  ;(player.itemSaveDatas || []).forEach(i => { itemByUid[String(i.UniqueId)] = i })
  const wikiByKey = {}
  wikiItems.forEach(i => { wikiByKey[String(i.key)] = i })

  const result = {}
  for (const hero of (player.heroSaveDatas || [])) {
    result[hero.heroKey] = (hero.equippedItemIds || []).map((uid, idx) => {
      if (!uid) return { idx, uid: 0, item: null }
      const saved = itemByUid[String(uid)]
      const item  = saved ? (wikiByKey[String(saved.ItemKey)] || null) : null
      return { idx, uid, item }
    })
  }
  return result
}

// Build rune snapshot from player save
export function buildRuneSnapshot(player, runeMeta = []) {
  const metaMap = Object.fromEntries(runeMeta.map(r => [r.key, r]))
  const saveMap = Object.fromEntries((player.RuneSaveData || []).map(r => [r.RuneKey, r.Level]))
  return runeMeta.map(meta => {
    const level = saveMap[meta.key] || 0
    return {
      k:    meta.key,
      n:    meta.name,
      ic:   meta.icon || '',
      lv:   level,
      max:  meta.maxLevel || 1,
    }
  })
}
