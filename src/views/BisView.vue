<template>
  <div class="bis-wrap">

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
          v-for="hero in party"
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

      <!-- Notice if no wiki data -->
      <div v-if="!wiki.loaded" class="bis-notice">Carregando dados da wiki…</div>

      <!-- Slot sections -->
      <div v-else class="bis-slots">
        <div
          v-for="slot in rankings"
          :key="slot.part"
          class="bis-slot"
        >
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
              <span
                class="bis-best-name"
                :style="{ color: GRADE_COLOR[slot.ranked[0].item.grade] }"
              >{{ slot.ranked[0].item.namePtBr || slot.ranked[0].item.name }}</span>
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
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="(row, i) in slot.ranked"
                  :key="row.item.key"
                  class="bis-row"
                  :class="{ 'bis-row-equipped': row.equipped }"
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
                      <span
                        class="bis-item-name"
                        :style="{ color: GRADE_COLOR[row.item.grade] }"
                      >{{ row.item.namePtBr || row.item.name }}</span>
                      <span class="bis-item-grade">{{ GRADE_PT[row.item.grade] || row.item.grade }}</span>
                    </div>
                  </td>
                  <td class="bis-td-lv">{{ row.item.level ?? '—' }}</td>
                  <td class="bis-td-score">{{ fmtScore(row.score) }}</td>
                  <td class="bis-td-delta" :class="deltaCls(row.delta, row.equipped)">
                    {{ row.equipped ? '0' : (row.delta > 0 ? '+' : '') + fmtScore(row.delta) }}
                  </td>
                  <td class="bis-td-badge">
                    <span v-if="row.equipped" class="bis-badge bis-badge-equipped">Equipado</span>
                    <span v-else-if="row.owned" class="bis-badge bis-badge-owned">Possuído</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useLiveStore } from '@/stores/live.js'
import { useWikiStore } from '@/stores/wiki.js'
import { scoreItem, SLOT_PARTS, WIKI_CLASS } from '@/utils/bisScore.js'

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

const heroKey    = ref(null)
const goal       = ref('DPS')
const levelFilter = ref(false)
const ownedFilter = ref(false)
const openSlots  = ref(new Set(SLOT_PARTS.map(s => s.part)))

const party = computed(() =>
  (live.profile?.party || []).filter(h => h.level > 0)
)

// Auto-select first hero
onMounted(() => {
  if (!wiki.loaded) wiki.load()
  if (party.value.length && !heroKey.value) heroKey.value = party.value[0].key
})
watch(party, (p) => {
  if (p.length && !heroKey.value) heroKey.value = p[0].key
})

const selectedHero = computed(() =>
  party.value.find(h => h.key === heroKey.value) || null
)

// All unique item keys owned (bag + stash + equipped)
const ownedKeys = computed(() => {
  const s = new Set()
  for (const i of live.bag)   s.add(String(i.k))
  for (const i of live.stash) s.add(String(i.k))
  for (const slots of Object.values(live.equipped || {})) {
    for (const sl of slots) {
      if (sl.item) s.add(String(sl.item.key))
    }
  }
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

  const wikiCls  = WIKI_CLASS[hero.cls] || hero.cls
  const equippedSlots = live.equipped[hero.key] || []
  const gearItems = wiki.items.filter(i => i.itemType === 'GEAR')

  return SLOT_PARTS.map(({ idx, part, label }) => {
    const equippedSlot = equippedSlots[idx] || {}
    const equippedItem = equippedSlot.item || null
    const equippedScore = equippedItem ? scoreItem(equippedItem, goal.value) : 0

    let candidates = gearItems.filter(item => {
      if (item.parts !== part) return false
      const cls = item.classes || []
      if (cls.length && !cls.includes('All') && !cls.includes(wikiCls)) return false
      return true
    })

    if (levelFilter.value && hero.level) {
      candidates = candidates.filter(item => (item.level || 0) <= hero.level)
    }

    const ranked = candidates
      .map(item => ({
        item,
        score: scoreItem(item, goal.value),
        owned: ownedKeys.value.has(String(item.key)),
        equipped: equippedItem?.key === item.key,
        delta: scoreItem(item, goal.value) - equippedScore,
      }))
      .filter(r => !ownedFilter.value || r.owned || r.equipped)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10)

    return { idx, part, label, equippedItem, equippedScore, ranked }
  })
})

function fmtScore(v) {
  if (v == null || !isFinite(v)) return '—'
  return Math.round(v).toLocaleString('pt-BR')
}

function deltaCls(delta, equipped) {
  if (equipped) return ''
  return delta > 0 ? 'bis-delta-pos' : delta < 0 ? 'bis-delta-neg' : ''
}
</script>
