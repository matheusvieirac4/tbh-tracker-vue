<template>
  <Teleport to="body">
    <Transition name="wd-slide">
      <div v-if="wiki.selected" class="wd-backdrop" @click.self="wiki.clearSelected()">
        <div class="wd-panel">
          <!-- Header bar -->
          <div class="wd-top-bar">
            <button class="wd-close" @click="wiki.clearSelected()">
              <i class="ph ph-x"></i>
            </button>
            <span class="wd-top-type">{{ typeLabel }}</span>
          </div>

          <!-- ITEM detail -->
          <div v-if="e?.type === 'item'" class="wd-body">
            <div class="wd-hero-row">
              <div class="wd-icon-wrap" :class="`grade-${item.grade}`">
                <img v-if="item.icon" :src="`/icons/${item.icon}`" class="wd-icon" @error="e => e.target.style.display='none'" />
                <i v-else class="ph ph-package wd-icon-ph"></i>
              </div>
              <div class="wd-title-block">
                <div class="wd-name">{{ item.namePtBr || item.name }}</div>
                <div class="wd-name-en" v-if="item.namePtBr && item.namePtBr !== item.name">{{ item.name }}</div>
                <div class="wd-badges">
                  <span class="wd-badge-grade" :style="{ color: GRADE_COLOR[item.grade], borderColor: GRADE_COLOR[item.grade] + '55' }">
                    {{ GRADE_PT[item.grade] }}
                  </span>
                  <span class="wd-badge" v-if="item.gearType">{{ GEAR_PT[item.gearType] || item.gearType }}</span>
                  <span class="wd-badge" v-if="item.level">Nv {{ item.level }}</span>
                  <span class="wd-badge wd-badge-steam" v-if="item.tradable">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="11" height="11">
                      <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0z"/>
                    </svg>
                    Market
                  </span>
                  <span class="wd-badge-gold" v-if="item.gold">
                    {{ item.gold.toLocaleString() }} <span style="color:#c08000">g</span>
                  </span>
                </div>

                <!-- Classes -->
                <div class="wd-classes" v-if="item.classes?.length">
                  <span v-for="cl in item.classes" :key="cl" class="wd-class-chip">{{ CLASS_PT[cl] || cl }}</span>
                </div>
              </div>
            </div>

            <!-- Inherent Stats -->
            <template v-if="item.inherent?.length">
              <div class="wd-section-label">Stats Inerentes</div>
              <div class="wd-stat-list">
                <div v-for="s in item.inherent" :key="s.stat" class="wd-stat-row wd-stat-inherent">
                  <span class="wd-stat-name">{{ statLabelPt(s.stat) }}</span>
                  <span class="wd-stat-val">{{ fmtStat(s) }}</span>
                </div>
              </div>
            </template>

            <!-- Base Stats -->
            <template v-if="item.stats?.length">
              <div class="wd-section-label">Stats de Base</div>
              <div class="wd-stat-list">
                <div v-for="s in item.stats" :key="s.stat" class="wd-stat-row">
                  <span class="wd-stat-name">{{ statLabelPt(s.stat) }}</span>
                  <span class="wd-stat-val">{{ fmtStat(s) }}</span>
                </div>
              </div>
            </template>

            <!-- Material effects -->
            <template v-if="item.itemType === 'MATERIAL' && matEffectSlots.length">
              <div v-for="slot in matEffectSlots" :key="slot.name">
                <div class="wd-section-label">{{ slot.label }}</div>
                <div class="wd-stat-list">
                  <div v-for="ef in slot.effects" :key="ef.statType + ef.minTier" class="wd-stat-row">
                    <span :class="['wd-tier', tierClass(ef.maxTier || ef.minTier)]">T{{ ef.maxTier || ef.minTier || 1 }}</span>
                    <span class="wd-stat-name">{{ statLabelPt(ef.statType) }}</span>
                    <span class="wd-stat-val">{{ fmtMatEffect(ef) }}</span>
                  </div>
                </div>
              </div>
            </template>

            <!-- Slots -->
            <template v-if="item.itemType === 'GEAR' && (item.slots?.decoration || item.slots?.engraving || item.slots?.inscription)">
              <div class="wd-section-label">Encaixes</div>
              <div class="wd-slots-row">
                <div class="wd-slot-chip" v-if="item.slots?.decoration">
                  <i class="ph ph-diamond"></i>
                  Decoração ×{{ item.slots.decoration }}
                </div>
                <div class="wd-slot-chip" v-if="item.slots?.engraving">
                  <i class="ph ph-pen-nib"></i>
                  Entalhe ×{{ item.slots.engraving }}
                </div>
                <div class="wd-slot-chip" v-if="item.slots?.inscription">
                  <i class="ph ph-scroll"></i>
                  Inscrição ×{{ item.slots.inscription }}
                </div>
              </div>
            </template>

            <!-- Cube XP -->
            <template v-if="item.itemType === 'GEAR' && item.gearType && item.grade && item.level">
              <div class="wd-section-label">Cubo · XP Estimado</div>
              <div class="wd-cube-row">
                <div class="wd-cube-xp-val">{{ cubeXp.toLocaleString('pt-BR') }}</div>
                <div class="wd-cube-xp-label">XP base por item (sem bônus)</div>
              </div>
            </template>
          </div>

          <!-- HERO detail -->
          <div v-else-if="e?.type === 'hero'" class="wd-body">
            <div class="wd-hero-row">
              <div class="wd-hero-avatar">
                <img :src="`/icons/heroes/Hero_${hero.HeroKey}.png`" class="wd-hero-portrait" @error="e => e.target.style.display='none'" />
              </div>
              <div class="wd-title-block">
                <div class="wd-name">{{ hero['HeroNameKey_i18n']?.['pt-BR'] || hero['HeroNameKey_i18n']?.['en-US'] }}</div>
                <div class="wd-name-en">{{ hero['HeroNameKey_i18n']?.['en-US'] }}</div>
                <div class="wd-badges">
                  <span class="wd-badge">{{ hero.ClassType }}</span>
                  <span class="wd-badge" v-if="!hero.IsAvailable" style="color:var(--accent)">Bloqueado</span>
                  <span class="wd-badge" v-if="hero.DLCAppId">DLC</span>
                </div>
              </div>
            </div>

            <!-- Description -->
            <div class="wd-hero-desc" v-if="hero['DescriptionKey_i18n']?.['pt-BR']">
              {{ hero['DescriptionKey_i18n']['pt-BR'] }}
            </div>

            <!-- Weapons -->
            <div class="wd-section-label">Armas</div>
            <div class="wd-slots-row">
              <div class="wd-slot-chip"><i class="ph ph-sword"></i> {{ GEAR_PT[hero.MainWeaponGearType] || hero.MainWeaponGearType }}</div>
              <div class="wd-slot-chip" v-if="hero.SubWeaponGearType"><i class="ph ph-shield"></i> {{ GEAR_PT[hero.SubWeaponGearType] || hero.SubWeaponGearType }}</div>
            </div>

            <!-- Stats -->
            <div class="wd-section-label">Stats Base</div>
            <div class="wd-stat-list">
              <div class="wd-stat-row" v-for="s in heroStats" :key="s.key">
                <span class="wd-stat-name">{{ s.label }}</span>
                <span class="wd-stat-val">{{ s.value }}</span>
              </div>
            </div>

            <!-- Unlock -->
            <div class="wd-section-label" v-if="hero.UnlockCost">Desbloqueio</div>
            <div class="wd-cube-row" v-if="hero.UnlockCost">
              <div class="wd-cube-xp-val">{{ hero.UnlockCost.toLocaleString() }}</div>
              <div class="wd-cube-xp-label">gems para desbloquear</div>
            </div>
          </div>

          <!-- MONSTER detail -->
          <div v-else-if="e?.type === 'monster'" class="wd-body">
            <div class="wd-hero-row">
              <div class="wd-monster-avatar" :style="{ background: ELEM_COLOR[monster.element] + '22', borderColor: ELEM_COLOR[monster.element] + '66' }">
                <img :src="`/icons/monsters/${monster.key}.png`" class="wd-monster-portrait" @error="e => { e.target.style.display='none'; e.target.nextElementSibling.style.display='flex' }" />
                <i :class="`ph ${monster.boss ? 'ph-crown' : ELEM_ICON[monster.element]}`" :style="{ color: ELEM_COLOR[monster.element], display: 'none' }"></i>
              </div>
              <div class="wd-title-block">
                <div class="wd-name">{{ monster.namePtBr }}</div>
                <div class="wd-name-en">{{ monster.name }}</div>
                <div class="wd-badges">
                  <span class="wd-badge" :style="{ color: ELEM_COLOR[monster.element] }">{{ ELEM_PT[monster.element] || monster.element }}</span>
                  <span class="wd-badge" v-if="monster.boss" style="color:#f0a500">
                    {{ monster.bossAct ? `Boss — Ato ${monster.bossAct}` : 'Boss' }}
                  </span>
                </div>
              </div>
            </div>

            <div class="wd-section-label">Atributos</div>
            <div class="wd-stat-list">
              <div class="wd-stat-row">
                <span class="wd-stat-name">HP</span>
                <span class="wd-stat-val">{{ monster.hp.toLocaleString() }}</span>
              </div>
              <div class="wd-stat-row">
                <span class="wd-stat-name">Ataque</span>
                <span class="wd-stat-val">{{ monster.atq }}</span>
              </div>
            </div>
          </div>

          <!-- RUNE detail -->
          <div v-else-if="e?.type === 'rune'" class="wd-body">
            <div class="wd-hero-row">
              <div class="wd-rune-avatar" :style="runeAvatarStyle">
                <img :src="`/icons/runes/${rune.icon}.png`" class="wd-rune-portrait" @error="e => { e.target.style.display='none'; e.target.nextElementSibling.style.display='flex' }" />
                <i :class="`ph ${runeIcon}`" style="display:none"></i>
              </div>
              <div class="wd-title-block">
                <div class="wd-name">{{ rune.name }}</div>
                <div class="wd-name-en">{{ rune.nameEn }}</div>
                <div class="wd-badges">
                  <span class="wd-badge">Nv máx {{ rune.maxLevel }}</span>
                </div>
              </div>
            </div>

            <div class="wd-section-label">Identificador</div>
            <div class="wd-stat-list">
              <div class="wd-stat-row">
                <span class="wd-stat-name">Efeito</span>
                <span class="wd-stat-val">{{ rune.icon }}</span>
              </div>
              <div class="wd-stat-row">
                <span class="wd-stat-name">Próximas</span>
                <span class="wd-stat-val">{{ rune.next?.length || 0 }} opções</span>
              </div>
            </div>

            <template v-if="runeNext.length">
              <div class="wd-section-label">Ramas seguintes</div>
              <div class="wd-stat-list">
                <div class="wd-stat-row wd-rune-next" v-for="r in runeNext" :key="r.key" @click="wiki.selectRune(r)" style="cursor:pointer">
                  <span class="wd-stat-name">{{ r.name }}</span>
                  <span class="wd-stat-val">Nv máx {{ r.maxLevel }} <i class="ph ph-arrow-right" style="font-size:11px"></i></span>
                </div>
              </div>
            </template>
          </div>

        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { computed } from 'vue'
import { useWikiStore } from '@/stores/wiki.js'

const wiki = useWikiStore()

const e = computed(() => wiki.selected)

// Convenience aliases
const item    = computed(() => e.value?.data || {})
const hero    = computed(() => e.value?.data || {})
const monster = computed(() => e.value?.data || {})
const rune    = computed(() => e.value?.data || {})

// ── Constants ────────────────────────────────────────────────────────────────
const GRADE_PT = {
  COMMON:'Comum', UNCOMMON:'Incomum', RARE:'Raro', LEGENDARY:'Lendário',
  IMMORTAL:'Imortal', ARCANA:'Arcana', BEYOND:'Beyond', CELESTIAL:'Celestial',
  DIVINE:'Divino', COSMIC:'Cósmico',
}
const GRADE_COLOR = {
  COMMON:'#9a9ac0', UNCOMMON:'#40c070', RARE:'#5090ff', LEGENDARY:'#f0a500',
  IMMORTAL:'#e04040', ARCANA:'#c060ff', BEYOND:'#ff6030', CELESTIAL:'#40d0ff',
  DIVINE:'#ffe060', COSMIC:'#ffffff',
}
const GEAR_PT = {
  SWORD:'Espada', AXE:'Machado', BOW:'Arco', STAFF:'Cajado', SCEPTER:'Cetro',
  CROSSBOW:'Besta', ARMOR:'Armadura', HELMET:'Elmo', GLOVES:'Luvas', BOOTS:'Botas',
  ARROW:'Flecha', ORB:'Orbe', SHIELD:'Escudo', TOME:'Tomo', BOLT:'Parafuso',
  HATCHET:'Machadinha', EARING:'Brinco', RING:'Anel', BRACER:'Braçadeira', AMULET:'Amuleto',
}
const CLASS_PT = {
  KNIGHT:'Cavaleiro', RANGER:'Ranger', WIZARD:'Mago',
  BERSERKER:'Berserker', MONK:'Monge', TRICKSTER:'Trickster',
}
const ELEM_PT = {
  Physical:'Físico', Fire:'Fogo', Cold:'Gelo', Lightning:'Raio', Chaos:'Caos',
}
const ELEM_COLOR = {
  Physical:'#9a9ac8', Fire:'#f04020', Cold:'#40a0ff', Lightning:'#f0d020', Chaos:'#c060ff',
}
const ELEM_ICON = {
  Physical:'ph-sword', Fire:'ph-flame', Cold:'ph-snowflake', Lightning:'ph-lightning', Chaos:'ph-spiral',
}
const CLASS_ICON = {
  Knight:'ph-shield', Ranger:'ph-bow', Wizard:'ph-magic-wand', Sorcerer:'ph-magic-wand',
  Berserker:'ph-sword', Slayer:'ph-axe', Monk:'ph-hand-fist', Hunter:'ph-crosshair', Trickster:'ph-knife',
}
const CLASS_COLOR = {
  Knight:'#5090ff', Ranger:'#40c070', Wizard:'#c060ff', Sorcerer:'#c060ff',
  Berserker:'#e04040', Slayer:'#e04040', Monk:'#f0a500', Hunter:'#40d0ff', Trickster:'#ff6030',
}
const RUNE_ICON_MAP = {
  AllHeroAttackDamage:'ph-sword', AllHeroAttackDamagePercent:'ph-sword',
  AllHeroAttackSpeed:'ph-lightning', AllHeroArmor:'ph-shield', AllHeroArmorPercent:'ph-shield',
  AllHeroMoveSpeed:'ph-sneaker', IncreaseGoldAmount:'ph-coins', AdditionalGold:'ph-coins',
  AdditionalGoldStageBoss:'ph-coins', AdditionalGoldNormalMonster:'ph-coins', AdditionalGoldActBoss:'ph-coins',
  IncreaseExpAmount:'ph-star', AdditionalExp:'ph-star', AdditionalExpStageBoss:'ph-star',
  AdditionalExpNormalMonster:'ph-star', AdditionalExpActBoss:'ph-star',
  DropChanceNormalChest:'ph-treasure-chest', DropChanceStageBossChest:'ph-treasure-chest',
  MaxInventorySlot:'ph-briefcase', UnlockOfflineReward:'ph-moon',
  OfflineRewardGoldPercent:'ph-moon', OfflineRewardExpPercent:'ph-moon',
  MaxAmountNormalChest:'ph-box', MaxAmountStageBossChest:'ph-box', MaxAmountActBossChest:'ph-box',
  UnlockStashPageCount:'ph-archive-box', UnlockArrangeSlotCount:'ph-layout',
  UnlockSkillSlotCount:'ph-lightning', OpenOneTypeChestAllAtOnce:'ph-open-ai-logo',
  OpenAllTypeChestAllAtOnce:'ph-open-ai-logo', WaveCountReduction:'ph-fast-forward',
  UnlockAutoOpenNormalChest:'ph-robot', ReduceAutoOpenNormalChestTime:'ph-timer',
  UnlockAutoOpenStageBossChest:'ph-robot', ReduceAutoOpenStageBossChestTime:'ph-timer',
  UnlockAutoOpenActBossChest:'ph-robot', ReduceAutoOpenActBossChestTime:'ph-timer',
  CubeExpPercent:'ph-cube', CubeAlchemyGoldPercent:'ph-flask',
}
const RUNE_CATEGORY_COLOR = {
  Gold:'#f0a500', Exp:'#40c070', Drop:'#40d0ff', Inventory:'#9a9ac8',
  Auto:'#c060ff', Cube:'#4fe5b5', Skill:'#ff6030', Combat:'#e04040',
}

const STAT_NAMES_PT = {
  AttackDamage:'Dano de Ataque', AttackSpeed:'Velocidade de Ataque',
  CriticalChance:'Chance Crítica', CriticalDamage:'Dano Crítico',
  MaxHp:'HP Máximo', HpRegenPerSec:'Regen HP/s', HpLeech:'Roubo de Vida',
  AddHpPerHit:'HP por Acerto', AddHpPerKill:'HP por Abate',
  Armor:'Armadura', ArmorValue:'Armadura', BlockChance:'Chance de Bloqueio',
  DodgeChance:'Chance de Esquiva', DamageReduction:'Red. de Dano',
  DamageAbsorption:'Absorção de Dano', CooldownReduction:'Red. de Recarga',
  CastSpeed:'Vel. de Conjuração', MovementSpeed:'Velocidade',
  FireDamagePercent:'Dano de Fogo', ColdDamagePercent:'Dano de Gelo',
  LightningDamagePercent:'Dano de Raio', PhysicalDamagePercent:'Dano Físico',
  FireResistance:'Res. Fogo', ColdResistance:'Res. Gelo',
  LightningResistance:'Res. Raio', ChaosResistance:'Res. Caos',
  AllElementalResistance:'Res. Elemental', IncreaseMeleeDamage:'Dano Corpo-a-Corpo',
  IncreaseProjectileDamage:'Dano de Projétil', IncreaseSummonDamage:'Dano de Invocação',
  IncreaseAreaOfEffectDamage:'Dano em Área', AreaOfEffect:'Área de Efeito',
  ProjectileCount:'Qtd Projéteis', Multistrike:'Multigolpe',
  SkillDurationIncrease:'Duração de Skill', SkillHealIncrease:'Cura de Skill',
  SkillRangeExpansion:'Alcance de Skill', AddAllSkillLevel:'Nível de Skills',
  IncreaseExpAmount:'Bônus de EXP', BaseAttackCountReduction:'Red. de Ataques',
  FireDamage:'Dano de Fogo', ColdDamage:'Dano de Gelo',
  LightningDamage:'Dano de Raio', PoisonDamage:'Dano de Veneno',
  PhysicalDamage:'Dano Físico',
}

function statLabelPt(key) {
  return STAT_NAMES_PT[key] || key.replace(/([A-Z])/g, ' $1').trim()
}

function fmtStat(s) {
  const mod = s.mod || s.modType || ''
  const v   = s.value ?? null
  const min = s.min ?? null
  const max = s.max ?? null
  if (min !== null && max !== null) {
    if (mod === 'MULTIPLICATIVE') return `+${(min/10).toFixed(1)}~${(max/10).toFixed(1)}%`
    return `+${min}~${max}`
  }
  if (v !== null) {
    if (mod === 'MULTIPLICATIVE') return `+${(v/10).toFixed(1)}%`
    return `+${v}`
  }
  return '—'
}

function fmtMatEffect(e) {
  if (e.min !== undefined && e.max !== undefined) {
    return e.modType === 'MULTIPLICATIVE'
      ? `+${(e.min/10).toFixed(1)}~${(e.max/10).toFixed(1)}%`
      : `+${e.min}~${e.max}`
  }
  return '—'
}

function tierClass(t) {
  if (t >= 5) return 't5'
  if (t === 4) return 't4'
  if (t === 3) return 't3'
  if (t === 2) return 't2'
  return 't1'
}

// Cube XP estimate
const BASE_CUBE_EXP = {
  COMMON:10, UNCOMMON:30, RARE:90, LEGENDARY:270, IMMORTAL:810,
  ARCANA:2592, BEYOND:8294, CELESTIAL:29029, DIVINE:101602, COSMIC:355607,
}
const SCALE_ITEM_LEVEL = {
  5:10, 10:40, 15:120, 20:240, 25:408, 30:612, 35:816, 40:1020,
  45:1224, 50:1428, 55:1632, 60:1836, 65:2040, 70:2244, 75:2448,
  80:2652, 85:2856, 90:3060,
}
const SCALE_GEAR_TYPE = {
  SWORD:1.0, AXE:1.0, BOW:1.0, STAFF:1.0, SCEPTER:1.0, CROSSBOW:1.0,
  ARMOR:1.0, HELMET:0.8, GLOVES:0.75, BOOTS:0.7,
  ARROW:2.0, ORB:2.0, SHIELD:2.0, TOME:2.0, BOLT:2.0, HATCHET:2.0,
  EARING:3.0, RING:3.0, BRACER:3.0, AMULET:4.0,
}

function resolveItemLevelScale(level) {
  if (SCALE_ITEM_LEVEL[level]) return SCALE_ITEM_LEVEL[level]
  const keys = Object.keys(SCALE_ITEM_LEVEL).map(Number).sort((a, b) => a - b)
  let lo = keys[0], hi = keys[keys.length - 1]
  for (const k of keys) { if (k <= level) lo = k; if (k >= level && hi === keys[keys.length-1]) hi = k }
  if (lo === hi) return SCALE_ITEM_LEVEL[lo]
  const t = (level - lo) / (hi - lo)
  return Math.round(SCALE_ITEM_LEVEL[lo] + t * (SCALE_ITEM_LEVEL[hi] - SCALE_ITEM_LEVEL[lo]))
}

const cubeXp = computed(() => {
  const it = item.value
  if (!it.grade || !it.level || !it.gearType) return 0
  const base = BASE_CUBE_EXP[it.grade] ?? 0
  const lvl  = resolveItemLevelScale(it.level)
  const gear = SCALE_GEAR_TYPE[it.gearType] ?? 1
  return Math.floor(base * lvl * gear)
})

// Material effect slots
const matEffectSlots = computed(() => {
  const effects = item.value.material?.effects
  if (!effects) return []
  const SLOT_PT = { WEAPON:'Arma', ARMOR:'Armadura', ACCESSORY:'Acessório' }
  return Object.entries(effects)
    .filter(([, arr]) => arr?.length)
    .map(([slot, arr]) => ({ name: slot, label: SLOT_PT[slot] || slot, effects: arr }))
})

// Hero stats formatted
const heroStats = computed(() => {
  const h = hero.value
  return [
    { key: 'ATQ',  label: 'Dano de Ataque',    value: h.AttackDamage },
    { key: 'AS',   label: 'Vel. de Ataque',     value: `${h.AttackSpeed}%` },
    { key: 'CS',   label: 'Vel. de Conjuração', value: `${h.CastSpeed}%` },
    { key: 'CRIT', label: 'Chance Crítica',      value: `${h.CriticalChance}%` },
    { key: 'CD',   label: 'Dano Crítico',        value: `${(h.CriticalDamage / 10).toFixed(0)}%` },
    { key: 'HP',   label: 'HP Máximo',           value: h.MaxHp },
    { key: 'ARM',  label: 'Armadura',            value: h.Armor },
    { key: 'CDR',  label: 'Red. de Recarga',     value: `${h.CooldownReduction}%` },
    { key: 'MS',   label: 'Velocidade',          value: h.MovementSpeed },
  ].filter(s => s.value !== undefined && s.value !== null)
})

// Rune tree: find next rune objects
const runeNext = computed(() => {
  const r = rune.value
  if (!r?.next?.length) return []
  return r.next
    .map(k => wiki.runes.find(x => x.key === k))
    .filter(Boolean)
})

// Hero avatar style (colored by class)
const heroAvatarStyle = computed(() => {
  const cls = hero.value?.ClassType
  const color = CLASS_COLOR[cls] || '#9a9ac8'
  return { background: color + '18', borderColor: color + '55', color }
})

// Rune icon + avatar style
const runeIcon = computed(() => RUNE_ICON_MAP[rune.value?.icon] || 'ph-sparkle')
const runeAvatarStyle = computed(() => {
  const icon = rune.value?.icon || ''
  let color = '#4fe5b5'
  if (icon.includes('Gold')) color = '#f0a500'
  else if (icon.includes('Exp')) color = '#40c070'
  else if (icon.includes('Drop') || icon.includes('Chest')) color = '#40d0ff'
  else if (icon.includes('Cube')) color = '#4fe5b5'
  else if (icon.includes('Alchemy') || icon.includes('Flask')) color = '#c060ff'
  else if (icon.includes('Skill') || icon.includes('Attack')) color = '#e04040'
  else if (icon.includes('Armor') || icon.includes('Inventory') || icon.includes('Stash')) color = '#9a9ac8'
  return { background: color + '18', borderColor: color + '55', color }
})

// Tab label
const typeLabel = computed(() => {
  const map = { item: 'Item', hero: 'Herói', monster: 'Monstro', rune: 'Runa' }
  return map[e.value?.type] || ''
})
</script>
