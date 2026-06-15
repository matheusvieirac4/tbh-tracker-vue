<template>
  <div class="tab-panel active">
    <div class="wiki-layout">

      <!-- Loading / Error -->
      <div v-if="wiki.loading" class="wiki-state-center">
        <i class="ph ph-circle-notch ph-spin" style="font-size:28px;color:var(--primary)"></i>
        <span>Carregando wiki…</span>
      </div>
      <div v-else-if="wiki.loadError" class="wiki-state-center">
        <i class="ph ph-warning" style="font-size:28px;color:var(--accent)"></i>
        <span>Erro ao carregar dados da wiki.</span>
      </div>

      <template v-else-if="wiki.loaded">
        <!-- Tab bar -->
        <div class="wiki-tabs">
          <button
            v-for="t in TABS"
            :key="t.id"
            class="wiki-tab-btn"
            :class="{ active: activeTab === t.id }"
            @click="activeTab = t.id"
          >
            <i :class="`ph ${t.icon}`"></i>
            {{ t.label }}
          </button>
        </div>

        <!-- ─── ITENS ─────────────────────────────────────────────────────── -->
        <div v-if="activeTab === 'itens'" class="wiki-tab-panel">
          <!-- Filters -->
          <div class="wiki-filters">
            <div class="wiki-search-wrap">
              <i class="ph ph-magnifying-glass wiki-search-ico"></i>
              <input
                class="wiki-search"
                type="text"
                placeholder="Buscar item…"
                :value="wiki.search"
                @input="wiki.setSearch($event.target.value)"
              />
              <button v-if="wiki.search" class="wiki-search-clr" @click="wiki.setSearch('')"><i class="ph ph-x"></i></button>
            </div>

            <select class="wiki-select" :value="wiki.grade" @change="wiki.setGrade($event.target.value)">
              <option value="">Todos os graus</option>
              <option v-for="g in GRADES" :key="g.v" :value="g.v">{{ g.l }}</option>
            </select>

            <div class="wiki-filter-group">
              <button
                v-for="t in TYPE_OPTIONS"
                :key="t.value"
                class="wiki-filter-btn"
                :class="{ active: wiki.typeFilter === t.value }"
                @click="wiki.setType(t.value)"
              >{{ t.label }}</button>
            </div>

            <select
              v-if="wiki.typeFilter === 'GEAR' || !wiki.typeFilter"
              class="wiki-select"
              :value="wiki.gearType"
              @change="wiki.setGearType($event.target.value)"
            >
              <option value="">Tipo de equip.</option>
              <option v-for="g in GEAR_TYPES" :key="g.v" :value="g.v">{{ g.l }}</option>
            </select>

            <select class="wiki-select" :value="wiki.classFilter" @change="wiki.setClassFilter($event.target.value)">
              <option value="">Todos os heróis</option>
              <option v-for="c in CLASSES" :key="c.v" :value="c.v">{{ c.l }}</option>
            </select>

            <select class="wiki-select" :value="wiki.statFilter" @change="wiki.setStatFilter($event.target.value)">
              <option value="">Qualquer stat</option>
              <option v-for="s in STAT_OPTIONS" :key="s.value" :value="s.value">{{ s.label }}</option>
            </select>

            <button
              v-if="hasActiveFilters"
              class="wiki-reset-btn"
              @click="wiki.resetFilters()"
            >
              <i class="ph ph-x-circle"></i> Limpar
            </button>
          </div>

          <div class="wiki-results-count">
            {{ wiki.filtered.length }} {{ wiki.filtered.length === 1 ? 'item' : 'itens' }}
          </div>

          <div class="wiki-grid">
            <div
              v-for="item in wiki.currentPage"
              :key="item.key || item.name"
              class="wiki-item-card"
              :class="`grade-${item.grade || ''}`"
              @click="wiki.selectItem(item)"
            >
              <div class="wic-top">
                <div class="wic-icon-wrap">
                  <img
                    v-if="item.icon"
                    :src="`/icons/${item.icon}`"
                    class="wic-icon"
                    loading="lazy"
                    @error="e => e.target.style.display='none'"
                  />
                  <i v-else class="ph ph-package wic-icon-ph"></i>
                </div>
                <div class="wic-info">
                  <div class="wic-name">{{ item.namePtBr || item.name }}</div>
                  <div class="wic-meta">
                    <span :style="{ color: GRADE_COLOR[item.grade] }">{{ GRADE_PT[item.grade] }}</span>
                    <span v-if="item.gearType"> · {{ GEAR_PT[item.gearType] }}</span>
                    <span v-if="item.level"> · Nv {{ item.level }}</span>
                  </div>
                </div>
              </div>

              <!-- Preview stats -->
              <div class="wic-stats" v-if="item.itemType === 'GEAR' && (item.inherent?.length || item.stats?.length)">
                <div v-for="s in (item.inherent || item.stats || []).slice(0,3)" :key="s.stat" class="wic-stat">
                  <span class="wic-stat-name">{{ STAT_SHORT[s.stat] || s.stat }}</span>
                  <span class="wic-stat-val">{{ fmtStatShort(s) }}</span>
                </div>
              </div>
              <div class="wic-mat-label" v-else-if="item.itemType === 'MATERIAL'">
                {{ MAT_TYPE_PT[item.material?.materialType] || item.material?.materialType || 'Material' }}
              </div>
            </div>
          </div>

          <div v-if="wiki.hasMore" class="wiki-load-more-wrap">
            <button class="btn-wiki-load-more" @click="wiki.loadMore()">
              Carregar mais ({{ wiki.remaining }} restantes)
            </button>
          </div>
        </div>

        <!-- ─── HERÓIS ─────────────────────────────────────────────────────── -->
        <div v-else-if="activeTab === 'herois'" class="wiki-tab-panel">
          <div class="wiki-results-count">{{ wiki.heroes.length }} heróis</div>
          <div class="wiki-hero-grid">
            <div
              v-for="hero in wiki.heroes"
              :key="hero.HeroKey"
              class="wiki-hero-card"
              @click="wiki.selectHero(hero)"
            >
              <div class="whc-avatar">
                <img :src="`/icons/heroes/Hero_${hero.HeroKey}.png`" class="whc-portrait" @error="e => e.target.style.display='none'" />
              </div>
              <div class="whc-info">
                <div class="whc-name">{{ hero['HeroNameKey_i18n']?.['pt-BR'] || hero['HeroNameKey_i18n']?.['en-US'] }}</div>
                <div class="whc-class">{{ hero.ClassType }}</div>
                <div class="whc-weapons">
                  <span class="whc-weapon-chip">{{ GEAR_PT[hero.MainWeaponGearType] || hero.MainWeaponGearType }}</span>
                  <span class="whc-weapon-chip" v-if="hero.SubWeaponGearType">{{ GEAR_PT[hero.SubWeaponGearType] || hero.SubWeaponGearType }}</span>
                </div>
                <div class="whc-desc">{{ hero['DescriptionKey_i18n']?.['pt-BR']?.split('\n')[0] }}</div>
              </div>
            </div>
          </div>
        </div>

        <!-- ─── MONSTROS ──────────────────────────────────────────────────── -->
        <div v-else-if="activeTab === 'monstros'" class="wiki-tab-panel">
          <div class="wiki-filters">
            <input
              class="wiki-search"
              type="text"
              placeholder="Buscar monstro…"
              v-model="monsterSearch"
            />
            <div class="wiki-filter-group">
              <button
                v-for="el in ELEMENTS"
                :key="el"
                class="wiki-filter-btn"
                :class="{ active: monsterElem === el }"
                @click="monsterElem = monsterElem === el ? '' : el"
                :style="monsterElem === el ? { borderColor: ELEM_COLOR[el], color: ELEM_COLOR[el] } : {}"
              >{{ ELEM_PT[el] }}</button>
            </div>
          </div>

          <!-- Bosses -->
          <template v-if="filteredBosses.length">
            <div class="wiki-section-title"><i class="ph ph-skull"></i> Bosses</div>
            <div class="wiki-monster-grid">
              <div
                v-for="mon in filteredBosses"
                :key="mon.key"
                class="wiki-monster-card wiki-monster-boss"
                @click="wiki.selectMonster(mon)"
              >
                <div class="wmc-portrait-wrap"><img :src="`/icons/monsters/${mon.key}.png`" class="wmc-portrait" @error="e => e.target.style.display='none'" /></div>
                <div class="wmc-info">
                  <div class="wmc-name">{{ mon.namePtBr }}</div>
                  <div class="wmc-sub">
                    <span :style="{ color: ELEM_COLOR[mon.element] }">{{ ELEM_PT[mon.element] }}</span>
                    <span v-if="mon.bossAct"> · Ato {{ mon.bossAct }}</span>
                  </div>
                </div>
                <div class="wmc-stats">
                  <span class="wmc-hp">❤ {{ mon.hp.toLocaleString() }}</span>
                  <span class="wmc-atq">⚔ {{ mon.atq }}</span>
                </div>
              </div>
            </div>
          </template>

          <!-- Normal monsters -->
          <div class="wiki-section-title"><i class="ph ph-bug"></i> Monstros</div>
          <div class="wiki-monster-grid">
            <div
              v-for="mon in filteredMonsters"
              :key="mon.key"
              class="wiki-monster-card"
              @click="wiki.selectMonster(mon)"
            >
              <div class="wmc-portrait-wrap"><img :src="`/icons/monsters/${mon.key}.png`" class="wmc-portrait" @error="e => e.target.style.display='none'" /></div>
              <div class="wmc-info">
                <div class="wmc-name">{{ mon.namePtBr }}</div>
                <div class="wmc-sub" :style="{ color: ELEM_COLOR[mon.element] }">{{ ELEM_PT[mon.element] }}</div>
              </div>
              <div class="wmc-stats">
                <span class="wmc-hp">❤ {{ mon.hp }}</span>
                <span class="wmc-atq">⚔ {{ mon.atq }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- ─── RUNAS ──────────────────────────────────────────────────────── -->
        <div v-else-if="activeTab === 'runas'" class="wiki-tab-panel">
          <div class="wiki-filters">
            <input
              class="wiki-search"
              type="text"
              placeholder="Buscar runa…"
              v-model="runeSearch"
            />
          </div>
          <div class="wiki-results-count">{{ filteredRunes.length }} runas</div>
          <div class="wiki-rune-grid">
            <div
              v-for="rune in filteredRunes"
              :key="rune.key"
              class="wiki-rune-card"
              @click="wiki.selectRune(rune)"
            >
              <div class="wrc-icon" :style="runeIconStyle(rune.icon)">
                <img :src="`/icons/runes/${rune.icon}.png`" class="wrc-img" @error="e => e.target.replaceWith(Object.assign(document.createElement('i'), {className: 'ph ph-sparkle'}))" />
              </div>
              <div class="wrc-info">
                <div class="wrc-name">{{ rune.name }}</div>
                <div class="wrc-sub">{{ rune.nameEn }}</div>
              </div>
              <div class="wrc-level">Nv máx {{ rune.maxLevel }}</div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- Detail drawer (shared across all tabs) -->
    <WikiDetailDrawer />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useWikiStore } from '@/stores/wiki.js'
import WikiDetailDrawer from '@/components/WikiDetailDrawer.vue'

const wiki  = useWikiStore()
const route = useRoute()

const activeTab = ref('itens')

const TABS = [
  { id: 'itens',    label: 'Itens',     icon: 'ph-sword' },
  { id: 'herois',   label: 'Heróis',    icon: 'ph-user-circle' },
  { id: 'monstros', label: 'Monstros',  icon: 'ph-skull' },
  { id: 'runas',    label: 'Runas',     icon: 'ph-sparkle' },
]

const GRADES = [
  { v:'COMMON',    l:'Comum' },      { v:'UNCOMMON', l:'Incomum' },
  { v:'RARE',      l:'Raro' },       { v:'LEGENDARY',l:'Lendário' },
  { v:'IMMORTAL',  l:'Imortal' },    { v:'ARCANA',   l:'Arcana' },
  { v:'BEYOND',    l:'Beyond' },     { v:'CELESTIAL',l:'Celestial' },
  { v:'DIVINE',    l:'Divino' },     { v:'COSMIC',   l:'Cósmico' },
]
const TYPE_OPTIONS = [
  { value:'',         label:'Todos' },
  { value:'GEAR',     label:'Equip.' },
  { value:'MATERIAL', label:'Material' },
  { value:'BOX',      label:'Caixa' },
]
const GEAR_TYPES = [
  { v:'SWORD',    l:'Espada' },  { v:'AXE',    l:'Machado' },
  { v:'BOW',      l:'Arco' },    { v:'STAFF',  l:'Cajado' },
  { v:'SCEPTER',  l:'Cetro' },   { v:'CROSSBOW',l:'Besta' },
  { v:'ARMOR',    l:'Armadura'}, { v:'HELMET', l:'Elmo' },
  { v:'GLOVES',   l:'Luvas' },   { v:'BOOTS',  l:'Botas' },
  { v:'ARROW',    l:'Flecha' },  { v:'ORB',    l:'Orbe' },
  { v:'SHIELD',   l:'Escudo' },  { v:'TOME',   l:'Tomo' },
  { v:'BOLT',     l:'Parafuso'}, { v:'HATCHET',l:'Machadinha' },
  { v:'EARING',   l:'Brinco' },  { v:'RING',   l:'Anel' },
  { v:'BRACER',   l:'Braçadeira'},{ v:'AMULET',l:'Amuleto' },
]
const CLASSES = [
  { v:'KNIGHT',    l:'Cavaleiro' }, { v:'RANGER',  l:'Ranger' },
  { v:'WIZARD',    l:'Mago' },      { v:'BERSERKER',l:'Berserker' },
  { v:'MONK',      l:'Monge' },     { v:'TRICKSTER',l:'Trickster' },
]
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
const MAT_TYPE_PT = {
  WEAPON_MATERIAL:'Material de Arma', ARMOR_MATERIAL:'Material de Armadura',
  ACCESSORY_MATERIAL:'Material de Acessório', SPECIAL_MATERIAL:'Material Especial',
}
const ELEM_PT    = { Physical:'Físico', Fire:'Fogo', Cold:'Gelo', Lightning:'Raio', Chaos:'Caos' }
const ELEM_COLOR = { Physical:'#9a9ac8', Fire:'#f04020', Cold:'#40a0ff', Lightning:'#f0d020', Chaos:'#c060ff' }
const ELEM_ICON  = { Physical:'ph-sword', Fire:'ph-flame', Cold:'ph-snowflake', Lightning:'ph-lightning', Chaos:'ph-spiral' }
const ELEMENTS   = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos']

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
  UnlockSkillSlotCount:'ph-lightning', WaveCountReduction:'ph-fast-forward',
  UnlockAutoOpenNormalChest:'ph-robot', ReduceAutoOpenNormalChestTime:'ph-timer',
  UnlockAutoOpenStageBossChest:'ph-robot', ReduceAutoOpenStageBossChestTime:'ph-timer',
  UnlockAutoOpenActBossChest:'ph-robot', ReduceAutoOpenActBossChestTime:'ph-timer',
  CubeExpPercent:'ph-cube', CubeAlchemyGoldPercent:'ph-flask',
}

function heroAvatarStyle(cls) {
  const color = CLASS_COLOR[cls] || '#9a9ac8'
  return { background: color + '18', borderColor: color + '55', color }
}

function runeIconStyle(icon) {
  let color = '#4fe5b5'
  if (!icon) return { background: color + '18', borderColor: color + '55', color }
  if (icon.includes('Gold')) color = '#f0a500'
  else if (icon.includes('Exp')) color = '#40c070'
  else if (icon.includes('Drop') || icon.includes('Chest') || icon.includes('Inventory')) color = '#40d0ff'
  else if (icon.includes('Cube')) color = '#4fe5b5'
  else if (icon.includes('Alchemy') || icon.includes('Flask')) color = '#c060ff'
  else if (icon.includes('Attack') || icon.includes('Armor') || icon.includes('Move') || icon.includes('AllHero')) color = '#e04040'
  return { background: color + '18', borderColor: color + '55', color }
}

const STAT_SHORT = {
  AttackDamage:'ATQ', AttackSpeed:'Vel.Atq', CriticalChance:'Crit%',
  CriticalDamage:'DanoCrit', MaxHp:'HP', Armor:'Armadura',
  FireResistance:'Res.Fogo', ColdResistance:'Res.Gelo',
  LightningResistance:'Res.Raio', ChaosResistance:'Res.Caos',
  AllElementalResistance:'Res.Elem', DamageReduction:'Red.Dano',
  CooldownReduction:'Red.Recarga', MovementSpeed:'Velocidade',
  HpRegenPerSec:'HP Regen', DodgeChance:'Esquiva', BlockChance:'Bloqueio',
  IncreaseExpAmount:'EXP%', IncreaseMeleeDamage:'DanoCorpo',
  IncreaseProjectileDamage:'DanoProjétil', IncreaseAreaOfEffectDamage:'DanoÁrea',
}

const STAT_OPTIONS = [
  { value:'AttackDamage',            label:'Dano de Ataque' },
  { value:'AttackSpeed',             label:'Velocidade de Ataque' },
  { value:'CriticalChance',          label:'Chance Crítica' },
  { value:'CriticalDamage',          label:'Dano Crítico' },
  { value:'MaxHp',                   label:'HP Máximo' },
  { value:'HpRegenPerSec',           label:'HP Regen' },
  { value:'HpLeech',                 label:'Roubo de Vida' },
  { value:'Armor',                   label:'Armadura' },
  { value:'BlockChance',             label:'Bloqueio' },
  { value:'DodgeChance',             label:'Esquiva' },
  { value:'DamageReduction',         label:'Red. de Dano' },
  { value:'CooldownReduction',       label:'Red. de Recarga' },
  { value:'MovementSpeed',           label:'Velocidade' },
  { value:'FireResistance',          label:'Res. Fogo' },
  { value:'ColdResistance',          label:'Res. Gelo' },
  { value:'LightningResistance',     label:'Res. Raio' },
  { value:'ChaosResistance',         label:'Res. Caos' },
  { value:'AllElementalResistance',  label:'Res. Elemental' },
  { value:'IncreaseMeleeDamage',     label:'Dano Corpo-a-Corpo' },
  { value:'IncreaseProjectileDamage',label:'Dano de Projétil' },
  { value:'IncreaseAreaOfEffectDamage',label:'Dano em Área' },
  { value:'IncreaseSummonDamage',    label:'Dano de Invocação' },
  { value:'CastSpeed',               label:'Vel. de Conjuração' },
  { value:'SkillDurationIncrease',   label:'Duração de Skill' },
  { value:'AddAllSkillLevel',        label:'Nível de Skills' },
  { value:'IncreaseExpAmount',       label:'Bônus de EXP' },
  { value:'ProjectileCount',         label:'Qtd Projéteis' },
]

// Monsters
const monsterSearch = ref('')
const monsterElem   = ref('')
const filteredMonsters = computed(() => {
  const q = monsterSearch.value.toLowerCase()
  return wiki.monsters
    .filter(m => !m.boss)
    .filter(m => !q || m.namePtBr.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
    .filter(m => !monsterElem.value || m.element === monsterElem.value)
})
const filteredBosses = computed(() => {
  const q = monsterSearch.value.toLowerCase()
  return wiki.monsters
    .filter(m => m.boss)
    .filter(m => !q || m.namePtBr.toLowerCase().includes(q) || m.name.toLowerCase().includes(q))
    .filter(m => !monsterElem.value || m.element === monsterElem.value)
})

// Runes
const runeSearch = ref('')
const filteredRunes = computed(() => {
  const q = runeSearch.value.toLowerCase()
  if (!q) return wiki.runes
  return wiki.runes.filter(r => r.name.toLowerCase().includes(q) || r.nameEn.toLowerCase().includes(q))
})

// Active filters check
const hasActiveFilters = computed(() =>
  wiki.search || wiki.grade || wiki.typeFilter || wiki.gearType || wiki.statFilter || wiki.classFilter
)

// Format stat value (short)
function fmtStatShort(s) {
  const mod = s.mod || s.modType || ''
  const v   = s.value ?? null
  const min = s.min ?? null
  const max = s.max ?? null
  if (min !== null && max !== null) {
    if (mod === 'MULTIPLICATIVE') return `+${(max/10).toFixed(0)}%`
    return `+${max}`
  }
  if (v !== null) {
    if (mod === 'MULTIPLICATIVE') return `+${(v/10).toFixed(0)}%`
    return `+${v}`
  }
  return ''
}

// Handle global search query ?q=
onMounted(async () => {
  await wiki.load()
  const q = route.query.q
  if (q) {
    wiki.setSearch(q)
    activeTab.value = 'itens'
    const found = wiki.items.find(i =>
      (i.namePtBr || '').toLowerCase() === q.toLowerCase() ||
      (i.name || '').toLowerCase() === q.toLowerCase()
    )
    if (found) wiki.selectItem(found)
  }
})

watch(() => route.query.q, q => {
  if (q) {
    wiki.setSearch(q)
    activeTab.value = 'itens'
  }
})
</script>
