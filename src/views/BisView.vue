<template>
  <div class="bis-wrap" @mousemove="onMouseMove">

    <!-- No save loaded -->
    <div v-if="!live.connected || !live.profile" class="bis-empty">
      <i class="ph ph-upload-simple bis-empty-icon"></i>
      <div class="bis-empty-title">Nenhum save carregado</div>
      <div class="bis-empty-sub">Suba ou conecte seu save na aba <strong>Sessão</strong> para usar o BIS Finder.</div>
    </div>

    <template v-else>
      <!-- Hero selector -->
      <div class="bis-hero-bar">
        <button
          v-for="hero in heroes"
          :key="hero.key"
          class="bis-hero-btn"
          :class="{ active: heroKey === hero.key }"
          @click="heroKey = hero.key"
        >
          <img :src="`/icons/heroes/Hero_${hero.key}.png`" class="bis-hero-img" :alt="hero.name" />
          <span class="bis-hero-info">
            <span class="bis-hero-name">{{ hero.name }}</span>
            <span class="bis-hero-lv">Nv {{ hero.level }}</span>
          </span>
        </button>
      </div>

      <!-- Goal + filters -->
      <div class="bis-controls">
        <div class="bis-goal-group">
          <button
            v-for="g in GOALS"
            :key="g.id"
            class="bis-goal-btn"
            :class="{ active: goal === g.id }"
            @click="goal = g.id"
          >{{ g.label }}</button>
        </div>
        <label class="bis-check">
          <input type="checkbox" v-model="levelFilter" />
          ≤ meu nível
        </label>
        <label class="bis-check">
          <input type="checkbox" v-model="ownedFilter" />
          Apenas possuídos
        </label>
      </div>

      <div v-if="!wiki.loaded" class="bis-notice">Carregando dados da wiki…</div>

      <div v-else class="bis-slots">
        <div v-for="slot in rankings" :key="slot.part" class="bis-slot">
          <div class="bis-slot-head" @click="toggleSlot(slot.part)">
            <div class="bis-slot-left">
              <i class="ph" :class="openSlots.has(slot.part) ? 'ph-caret-down' : 'ph-caret-right'"></i>
              <span class="bis-slot-label">{{ slot.label }}</span>
              <span v-if="slot.equippedItem" class="bis-slot-current">
                {{ slot.equippedItem.namePtBr || slot.equippedItem.name }}
              </span>
              <span v-else class="bis-slot-empty">— vazio —</span>
            </div>
            <div v-if="slot.ranked.length" class="bis-slot-best">
              <span class="bis-best-label">MELHOR</span>
              <span class="bis-best-name" :style="{ color: GRADE_COLOR[slot.ranked[0].item.grade] }">
                {{ slot.ranked[0].item.namePtBr || slot.ranked[0].item.name }}
              </span>
            </div>
          </div>

          <div v-if="openSlots.has(slot.part)" class="bis-slot-body">
            <div v-if="!slot.ranked.length" class="bis-no-items">
              Nenhum item encontrado para este slot com os filtros atuais.
            </div>
            <table v-else class="bis-table">
              <thead>
                <tr>
                  <th class="bis-th-rank">#</th>
                  <th class="bis-th-item">Item</th>
                  <th class="bis-th-lv">Nv</th>
                  <th class="bis-th-score">Score</th>
                  <th class="bis-th-delta">Δ</th>
                  <th class="bis-th-badge"></th>
                  <th class="bis-th-mkt">Preço</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, i) in slot.ranked"
                  :key="row.item.key"
                  class="bis-row"
                  :class="{ 'bis-row-equipped': row.equipped }"
                  @mouseenter="tooltipItem = row.item"
                  @mouseleave="tooltipItem = null"
                >
                  <td class="bis-td-rank">{{ i + 1 }}</td>
                  <td class="bis-td-item">
                    <img
                      v-if="row.item.icon"
                      :src="`/icons/${row.item.icon}`"
                      class="bis-item-icon"
                      @error="$event.target.style.display='none'"
                    />
                    <div class="bis-item-info">
                      <span class="bis-item-name" :style="{ color: GRADE_COLOR[row.item.grade] }">
                        {{ row.item.namePtBr || row.item.name }}
                      </span>
                      <span class="bis-item-grade">{{ GRADE_PT[row.item.grade] || row.item.grade }}</span>
                    </div>
                  </td>
                  <td class="bis-td-lv">{{ row.item.level ?? '—' }}</td>
                  <td class="bis-td-score">{{ fmtScore(row.score) }}</td>
                  <td class="bis-td-delta" :class="deltaCls(row.delta, row.equipped)">
                    {{ row.equipped ? '—' : (row.delta > 0 ? '+' : '') + fmtScore(row.delta) }}
                  </td>
                  <td class="bis-td-badge">
                    <span v-if="row.equipped" class="bis-badge bis-badge-equipped">Equipado</span>
                    <span v-else-if="row.owned" class="bis-badge bis-badge-owned">Possuído</span>
                  </td>
                  <td class="bis-td-mkt">
                    <span class="bis-price-val" :class="priceState(row.item)">
                      {{ fmtPrice(row.item) }}
                    </span>
                    <a
                      v-if="row.item.tradable"
                      :href="steamUrl(row.item)"
                      target="_blank"
                      class="bis-mkt-btn"
                      title="Ver no Steam Market"
                      @click.stop
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="12" height="12">
                        <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z"/>
                      </svg>
                    </a>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </template>

    <BisItemTooltip :item="tooltipItem" :pos="tooltipPos" />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useLiveStore } from '@/stores/live.js'
import { useWikiStore } from '@/stores/wiki.js'
import { scoreItem, SLOT_PARTS, WIKI_CLASS } from '@/utils/bisScore.js'
import { steamMarketUrl } from '@/utils/wikiFormatters.js'
import BisItemTooltip from '@/components/BisItemTooltip.vue'

const live = useLiveStore()
const wiki = useWikiStore()

const GOALS = [
  { id: 'DPS',      label: 'DPS' },
  { id: 'SURVIVAL', label: 'Survival' },
  { id: 'STAT',     label: 'Stat' },
]

const GRADE_COLOR = {
  COMMON: '#9a9ac0', UNCOMMON: '#40c070', RARE: '#5090ff',
  LEGENDARY: '#f0a500', IMMORTAL: '#e04040', ARCANA: '#c060ff',
  BEYOND: '#ff6030', CELESTIAL: '#40d0ff', DIVINE: '#ffe060', COSMIC: '#ffffff',
}
const GRADE_PT = {
  COMMON:'Comum', UNCOMMON:'Incomum', RARE:'Raro', LEGENDARY:'Lendário',
  IMMORTAL:'Imortal', ARCANA:'Arcana', BEYOND:'Beyond',
  CELESTIAL:'Celestial', DIVINE:'Divino', COSMIC:'Cósmico',
}

const heroKey     = ref(null)
const goal        = ref('DPS')
const levelFilter = ref(false)
const ownedFilter = ref(false)
const openSlots   = ref(new Set(SLOT_PARTS.map(s => s.part)))

// Tooltip
const tooltipItem = ref(null)
const tooltipPos  = ref({ x: 0, y: 0 })
const TOOLTIP_W   = 260
function onMouseMove(e) {
  const x = e.clientX + 16
  tooltipPos.value = {
    x: x + TOOLTIP_W > window.innerWidth ? e.clientX - TOOLTIP_W - 8 : x,
    y: e.clientY - 20,
  }
}

// Price cache: itemKey → { brl, usd } | null (null = loading) | undefined (not fetched)
const priceCache = ref({})
let   _priceQueue  = []
let   _priceBusy   = false

async function _drainQueue() {
  if (_priceBusy || !_priceQueue.length) return
  _priceBusy = true
  while (_priceQueue.length) {
    const item = _priceQueue.shift()
    const k = String(item.key)
    if (priceCache.value[k] !== undefined) continue
    priceCache.value[k] = null   // loading sentinel
    try {
      const p = new URLSearchParams({ name: item.name, rarity: item.grade, icon: item.icon || '', isGear: 'true' })
      const res = await fetch('/api/prices?' + p)
      const data = await res.json()
      priceCache.value = { ...priceCache.value, [k]: data }
    } catch {
      priceCache.value = { ...priceCache.value, [k]: { brl: null, usd: null } }
    }
    await new Promise(r => setTimeout(r, 350))
  }
  _priceBusy = false
}

function queueItems(items) {
  for (const item of items) {
    if (!item.tradable) continue
    const k = String(item.key)
    if (priceCache.value[k] !== undefined) continue
    if (_priceQueue.find(i => String(i.key) === k)) continue
    _priceQueue.push(item)
  }
  _drainQueue()
}

function priceOf(item) {
  return priceCache.value[String(item.key)]
}
function priceState(item) {
  if (!item.tradable) return 'bis-price-none'
  const p = priceOf(item)
  if (p === undefined) return 'bis-price-none'
  if (p === null) return 'bis-price-loading'
  if (!p.brl && !p.usd) return 'bis-price-none'
  return 'bis-price-ok'
}
function fmtPrice(item) {
  if (!item.tradable) return ''
  const p = priceOf(item)
  if (p === undefined) return ''
  if (p === null) return '…'
  if (p.brl) return p.brl
  if (p.usd) return p.usd
  return '—'
}

// Heroes
const heroes = computed(() => live.allHeroes.filter(h => h.level > 0))
onMounted(() => {
  if (!wiki.loaded) wiki.load()
  if (heroes.value.length && !heroKey.value) heroKey.value = heroes.value[0].key
})
watch(heroes, (h) => { if (h.length && !heroKey.value) heroKey.value = h[0].key })

const selectedHero = computed(() => heroes.value.find(h => h.key === heroKey.value) || null)

const ownedKeys = computed(() => {
  const s = new Set()
  for (const i of live.bag)   s.add(String(i.k))
  for (const i of live.stash) s.add(String(i.k))
  for (const slots of Object.values(live.equipped || {}))
    for (const sl of slots)
      if (sl.item) s.add(String(sl.item.key))
  return s
})

function toggleSlot(part) {
  const next = new Set(openSlots.value)
  if (next.has(part)) next.delete(part)
  else next.add(part)
  openSlots.value = next
}

const rankings = computed(() => {
  const hero = selectedHero.value
  if (!hero || !wiki.items.length) return []

  const wikiCls       = WIKI_CLASS[hero.cls] || hero.cls
  const equippedSlots = live.equipped[hero.key] || []
  const gearItems     = wiki.items.filter(i => i.itemType === 'GEAR')

  return SLOT_PARTS.map(({ idx, part, label }) => {
    const equippedSlot  = equippedSlots[idx] || {}
    const equippedItem  = equippedSlot.item || null
    const equippedScore = equippedItem ? scoreItem(equippedItem, goal.value) : 0

    let candidates = gearItems.filter(item => {
      if (item.parts !== part) return false
      const cls = item.classes || []
      if (cls.length && !cls.includes('All') && !cls.includes(wikiCls)) return false
      return true
    })
    if (levelFilter.value && hero.level)
      candidates = candidates.filter(item => (item.level || 0) <= hero.level)

    const ranked = candidates
      .map(item => ({
        item,
        score:    scoreItem(item, goal.value),
        owned:    ownedKeys.value.has(String(item.key)),
        equipped: equippedItem?.key === item.key,
        delta:    scoreItem(item, goal.value) - equippedScore,
      }))
      .filter(r => !ownedFilter.value || r.owned || r.equipped)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)

    return { idx, part, label, equippedItem, equippedScore, ranked }
  })
})

// Queue prices when slots open or rankings change
watch([rankings, openSlots], () => {
  for (const slot of rankings.value) {
    if (!openSlots.value.has(slot.part)) continue
    queueItems(slot.ranked.map(r => r.item))
  }
}, { immediate: true })

function steamUrl(item) { return steamMarketUrl(item) }

function fmtScore(v) {
  if (v == null || !isFinite(v)) return '—'
  return Math.round(v).toLocaleString('pt-BR')
}
function deltaCls(delta, equipped) {
  if (equipped) return ''
  return delta > 0 ? 'bis-delta-pos' : delta < 0 ? 'bis-delta-neg' : ''
}
</script>
