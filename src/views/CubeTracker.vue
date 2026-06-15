<template>
  <div class="cube-page">

    <!-- ── Header config ── -->
    <div class="cube-header-bar">
      <div class="cube-header-field">
        <label class="cube-label">Nível do cubo</label>
        <input class="cube-input" type="number" min="1" :max="cs.CUBE_MAX_LEVEL" v-model.number="cs.cubeLevel" @change="cs.persist()" />
      </div>
      <div class="cube-header-field">
        <label class="cube-label" title="Bônus permanente de conta que aumenta o XP ganho no cubo (campo EAccountStatus no jogo)">
          Bônus de XP da Conta (%) <i class="ph ph-question" style="font-size:11px;opacity:0.6;"></i>
        </label>
        <div style="display:flex;align-items:center;gap:6px;">
          <input class="cube-input" type="number" min="0" max="500" v-model.number="cs.cubeExpPercent" @change="cs.persist()" />
          <span v-if="live.cubeData.expPercent != null" class="cube-sync-badge" title="Sincronizado do save">
            <i class="ph ph-check-circle"></i> Save
          </span>
        </div>
      </div>
      <div class="cube-range-banner">
        <i class="ph ph-info"></i>
        Faixa válida: nv <strong>5</strong> a <strong>{{ cs.validRange.max }}</strong>
        <span class="cube-range-sub">· acima de {{ cs.cubeLevel + 15 }} = BLOQUEADO</span>
      </div>
    </div>

    <!-- ── Como usar ── -->
    <div class="cube-howto">
      <button class="cube-howto-toggle" @click="showHowto = !showHowto">
        <i class="ph ph-info"></i>
        Como usar esta aba
        <i :class="showHowto ? 'ph ph-caret-up' : 'ph ph-caret-down'" style="margin-left:auto;"></i>
      </button>
      <div v-if="showHowto" class="cube-howto-body">
        <div class="cube-howto-grid">
          <div class="cube-howto-item">
            <div class="cube-howto-icon"><i class="ph ph-sliders"></i></div>
            <div>
              <div class="cube-howto-title">Configure seu cubo</div>
              <div class="cube-howto-desc">Informe o nível atual do seu cubo e o bônus de XP da conta (campo <code>CubeExpPercent</code> do save — preenchido automaticamente se você usar o modo ao vivo).</div>
            </div>
          </div>
          <div class="cube-howto-item">
            <div class="cube-howto-icon"><i class="ph ph-lock"></i></div>
            <div>
              <div class="cube-howto-title">Trava de nível</div>
              <div class="cube-howto-desc">Itens com nível <strong>mais de 15 acima</strong> do cubo não concedem XP. Fique dentro da faixa válida para maximizar o ganho. Itens em risco (nv +10 a +15) ainda dão XP mas estarão bloqueados se o cubo subir.</div>
            </div>
          </div>
          <div class="cube-howto-item">
            <div class="cube-howto-icon"><i class="ph ph-calculator"></i></div>
            <div>
              <div class="cube-howto-title">Calculadora</div>
              <div class="cube-howto-desc">Adicione os itens que você tem em mãos. O XP de cada item é calculado pela fórmula do jogo: Grade × Nível × Tipo de equip × Bônus da conta. AMULETs e RINGs dão muito mais XP que armas.</div>
            </div>
          </div>
          <div class="cube-howto-item">
            <div class="cube-howto-icon"><i class="ph ph-play-circle"></i></div>
            <div>
              <div class="cube-howto-title">Simulador</div>
              <div class="cube-howto-desc">Selecione os itens que pretende usar em uma sessão. Veja o XP total estimado e quantos níveis você vai ganhar antes de consumir os itens.</div>
            </div>
          </div>
          <div class="cube-howto-item">
            <div class="cube-howto-icon"><i class="ph ph-star"></i></div>
            <div>
              <div class="cube-howto-title">Recomendação</div>
              <div class="cube-howto-desc">Lista os melhores itens do jogo para o seu nível de cubo atual, ordenados por XP. Use para saber o que focar ao farmar.</div>
            </div>
          </div>
          <div class="cube-howto-item">
            <div class="cube-howto-icon"><i class="ph ph-flask"></i></div>
            <div>
              <div class="cube-howto-title">Alchemy vs Synthesis</div>
              <div class="cube-howto-desc">Ambas as operações concedem XP ao cubo com a mesma fórmula. As demais (Crafting, Engraving, Inscription etc.) <strong>não dão XP</strong>.</div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Tabs ── -->
    <div class="cube-tabs">
      <button v-for="t in TABS" :key="t.id" class="cube-tab" :class="{ active: tab === t.id }" @click="tab = t.id">
        <i :class="t.icon"></i> {{ t.label }}
      </button>
    </div>

    <!-- ══════════════ CALCULADORA ══════════════ -->
    <div v-if="tab === 'calc'" class="cube-section">

      <button class="cube-btn primary" @click="openPicker">
        <i class="ph ph-plus"></i> Adicionar item
      </button>

      <div v-if="!cs.items.length" class="cube-empty">
        <i class="ph ph-flask"></i>
        <span>Nenhum item adicionado. Clique em "Adicionar item" para selecionar da lista do jogo.</span>
      </div>

      <template v-else>
        <div class="cube-list-header">
          <span class="cube-list-count">{{ filteredItems.length }} item(ns)</span>
          <label class="cube-toggle-label">
            <input type="checkbox" v-model="onlyValid" /> Apenas válidos
          </label>
        </div>
        <div class="cube-items-list">
          <div v-for="item in filteredItems" :key="item.id" class="cube-item-row" :class="statusClass(item.level)">
            <img v-if="item.icon" :src="`/icons/${item.icon}`" class="cube-item-icon" onerror="this.style.display='none'" />
            <div class="cube-item-main">
              <span class="cube-item-name">{{ item.name }}</span>
              <span class="cube-item-meta">Nv {{ item.level }} · {{ item.gearType }}</span>
            </div>
            <span class="grade-badge" :style="{ color: GRADE_COLOR[item.grade] }">{{ GRADE_PT[item.grade] }}</span>
            <div class="cube-item-xp" :class="statusClass(item.level)">
              {{ xpLabel(item) }}
            </div>
            <span class="cube-status-badge" :class="statusClass(item.level)">{{ cs.itemStatus(item.level) }}</span>
            <button class="cube-icon-btn" @click="cs.removeItem(item.id)" title="Remover"><i class="ph ph-trash"></i></button>
          </div>
        </div>
      </template>
    </div>

    <!-- ══════════════ SIMULADOR ══════════════ -->
    <div v-if="tab === 'sim'" class="cube-section">
      <div v-if="!cs.items.length" class="cube-empty">
        <i class="ph ph-flask"></i>
        <span>Adicione itens na aba Calculadora primeiro.</span>
      </div>

      <template v-else>
        <div class="cube-card">
          <div class="cube-sim-header">
            <div class="cube-card-title">Selecionar itens para a sessão</div>
            <button class="cube-select-all-btn" @click="toggleSelectAll">
              {{ allValidSelected ? 'Desmarcar todos' : 'Selecionar todos' }}
            </button>
          </div>
          <div class="cube-sim-list">
            <div v-for="item in cs.items" :key="item.id" class="cube-sim-row" :class="{ blocked: cs.itemStatus(item.level) === 'BLOQUEADO' }">
              <label class="cube-sim-check">
                <input type="checkbox" :value="item.id" v-model="selectedIds" :disabled="cs.itemStatus(item.level) === 'BLOQUEADO'" />
                <img v-if="item.icon" :src="`/icons/${item.icon}`" class="cube-item-icon sm" onerror="this.style.display='none'" />
                <span class="cube-item-name">{{ item.name }}</span>
                <span class="cube-item-meta">Nv {{ item.level }} · {{ item.gearType }}</span>
              </label>
              <span class="cube-item-xp" :class="statusClass(item.level)">
                {{ selectedIds.includes(item.id) ? fmtNum(cs.calcXp(item.grade, item.level, item.gearType)) + ' XP' : '—' }}
              </span>
              <span class="cube-status-badge sm" :class="statusClass(item.level)">{{ cs.itemStatus(item.level) }}</span>
            </div>
          </div>
        </div>

        <div v-if="hasBlockedSelected" class="cube-warning">
          <i class="ph ph-warning"></i>
          Itens BLOQUEADOS selecionados não darão XP (nível &gt; {{ cs.cubeLevel + 15 }}).
        </div>

        <div class="cube-result-card">
          <div class="cube-result-row">
            <span class="cube-result-label">XP total estimado</span>
            <span class="cube-result-val primary">{{ fmtNum(totalXp) }} XP</span>
          </div>
          <div class="cube-result-row">
            <span class="cube-result-label">Itens selecionados</span>
            <span class="cube-result-val">{{ validSelectedIds.length }}</span>
          </div>
          <div class="cube-result-row">
            <span class="cube-result-label">Níveis ganhos</span>
            <span class="cube-result-val primary">+{{ projection.levels }} nível(is)</span>
          </div>
          <div class="cube-result-row">
            <span class="cube-result-label">XP restante no nível</span>
            <span class="cube-result-val">{{ fmtNum(projection.remainder) }} XP</span>
          </div>
          <div v-if="projection.levels > 0" class="cube-result-row">
            <span class="cube-result-label">Cubo após sessão</span>
            <span class="cube-result-val">Nível {{ cs.cubeLevel + projection.levels }}</span>
          </div>
        </div>
      </template>
    </div>

    <!-- ══════════════ RECOMENDAÇÃO ══════════════ -->
    <div v-if="tab === 'rec'" class="cube-section">
      <div class="cube-range-banner" style="margin-bottom:4px">
        <i class="ph ph-info"></i>
        Cubo nível <strong>{{ cs.cubeLevel }}</strong> — melhores itens do jogo para a faixa atual (nv 5 a {{ cs.validRange.max }})
      </div>

      <div v-if="!wikiGearItems.length" class="cube-empty">
        <i class="ph ph-circle-notch ph-spin"></i>
        <span>Carregando itens do jogo…</span>
      </div>

      <template v-else>
        <div class="cube-items-list">
          <div v-for="(item, idx) in bestItems" :key="item.key" class="cube-item-row valid">
            <div class="cube-rec-rank">#{{ idx + 1 }}</div>
            <img v-if="item.icon" :src="`/icons/${item.icon}`" class="cube-item-icon" onerror="this.style.display='none'" />
            <div class="cube-item-main">
              <span class="cube-item-name">{{ item.namePtBr || item.name }}</span>
              <span class="cube-item-meta">Nv {{ item.level }} · {{ item.gearType }}</span>
            </div>
            <span class="grade-badge" :style="{ color: GRADE_COLOR[item.grade] }">{{ GRADE_PT[item.grade] }}</span>
            <div class="cube-item-xp valid">{{ fmtNum(item._xp) }} XP</div>
          </div>
        </div>
      </template>
    </div>

    <!-- ══════════════ MODAL PICKER ══════════════ -->
    <Teleport to="body">
      <div v-if="pickerOpen" class="cube-picker-overlay" @click.self="closePicker">
        <div class="cube-picker-modal">
          <div class="cube-picker-header">
            <span class="cube-picker-title">Selecionar item</span>
            <button class="cube-icon-btn" @click="closePicker"><i class="ph ph-x"></i></button>
          </div>

          <div class="cube-picker-search-row">
            <div class="cube-picker-search">
              <i class="ph ph-magnifying-glass"></i>
              <input ref="searchRef" class="cube-picker-input" v-model="pickerSearch" placeholder="Buscar por nome…" @keydown.escape="closePicker" />
            </div>
            <select class="cube-select" v-model="pickerGrade">
              <option value="">Todos grades</option>
              <option v-for="g in GRADES" :key="g" :value="g">{{ GRADE_PT[g] }}</option>
            </select>
          </div>

          <div class="cube-picker-list">
            <div v-if="!pickerItems.length" class="cube-empty sm">Nenhum item encontrado.</div>
            <div
              v-for="item in pickerItems"
              :key="item.key"
              class="cube-picker-item"
              :class="[statusClass(item.level), { 'in-cart': pickerCart[item.key] > 0 }]"
            >
              <img v-if="item.icon" :src="`/icons/${item.icon}`" class="cube-item-icon" onerror="this.style.display='none'" />
              <div class="cube-item-main">
                <span class="cube-item-name">{{ item.namePtBr || item.name }}</span>
                <span class="cube-item-meta">Nv {{ item.level }} · {{ item.gearType }}</span>
              </div>
              <span class="grade-badge" :style="{ color: GRADE_COLOR[item.grade] }">{{ GRADE_PT[item.grade] }}</span>
              <div class="cube-item-xp" :class="statusClass(item.level)">
                {{ fmtNum(cs.calcXp(item.grade, item.level, item.gearType)) }} XP
              </div>
              <span class="cube-status-badge sm" :class="statusClass(item.level)">{{ cs.itemStatus(item.level) }}</span>

              <!-- Controle de quantidade -->
              <div v-if="pickerCart[item.key] > 0" class="picker-qty">
                <button class="picker-qty-btn" @click.stop="removeFromCart(item)"><i class="ph ph-minus"></i></button>
                <span class="picker-qty-count">{{ pickerCart[item.key] }}</span>
                <button class="picker-qty-btn add" @click.stop="addToCart(item)"><i class="ph ph-plus"></i></button>
              </div>
              <button v-else class="picker-add-btn" @click.stop="addToCart(item)" :disabled="statusClass(item.level) === 'blocked'">
                <i class="ph ph-plus"></i>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import { useCubeStore, GRADE_PT, GRADE_COLOR } from '@/stores/cube.js'
import { useWikiStore } from '@/stores/wiki.js'
import { useLiveStore } from '@/stores/live.js'

const cs   = useCubeStore()
const wiki = useWikiStore()
const live = useLiveStore()

onMounted(async () => {
  cs.load()
  if (!wiki.loaded) await wiki.load()
})

// Auto-sync from save when live store reads cube data
watch(() => live.cubeData, (data) => {
  if (data.expPercent != null) {
    cs.cubeExpPercent = data.expPercent
    cs.persist()
  }
  if (data.level != null) {
    cs.cubeLevel = data.level
    cs.persist()
  }
}, { deep: true })

const GRADES = ['COMMON','UNCOMMON','RARE','LEGENDARY','IMMORTAL','ARCANA','BEYOND','CELESTIAL','DIVINE','COSMIC']

const showHowto = ref(false)

const TABS = [
  { id: 'calc', label: 'Calculadora',  icon: 'ph ph-calculator' },
  { id: 'sim',  label: 'Simulador',    icon: 'ph ph-play-circle' },
  { id: 'rec',  label: 'Recomendação', icon: 'ph ph-star' },
]
const tab = ref('calc')

// ── Calculadora ──────────────────────────────────────────
const onlyValid = ref(false)

const sortedItems = computed(() =>
  [...cs.items].sort((a, b) =>
    cs.calcXp(b.grade, b.level, b.gearType) -
    cs.calcXp(a.grade, a.level, a.gearType)
  )
)

const filteredItems = computed(() =>
  onlyValid.value ? sortedItems.value.filter(i => cs.itemStatus(i.level) !== 'BLOQUEADO') : sortedItems.value
)

function xpLabel(item) {
  if (cs.itemStatus(item.level) === 'BLOQUEADO') return '0 XP'
  return fmtNum(cs.calcXp(item.grade, item.level, item.gearType)) + ' XP'
}

// ── Simulador ────────────────────────────────────────────
const selectedIds = ref([])

// IDs que ainda existem em cs.items (filtra stale IDs)
const validSelectedIds = computed(() =>
  selectedIds.value.filter(id => cs.items.some(i => i.id === id))
)

const validItems = computed(() =>
  cs.items.filter(i => cs.itemStatus(i.level) !== 'BLOQUEADO')
)

const allValidSelected = computed(() =>
  validItems.value.length > 0 &&
  validItems.value.every(i => selectedIds.value.includes(i.id))
)

function toggleSelectAll() {
  if (allValidSelected.value) {
    selectedIds.value = []
  } else {
    selectedIds.value = validItems.value.map(i => i.id)
  }
}

const totalXp = computed(() =>
  validSelectedIds.value.reduce((sum, id) => {
    const item = cs.items.find(i => i.id === id)
    return item ? sum + cs.calcXp(item.grade, item.level, item.gearType) : sum
  }, 0)
)

const projection = computed(() => cs.levelsFromXp(totalXp.value))

const hasBlockedSelected = computed(() =>
  validSelectedIds.value.some(id => {
    const item = cs.items.find(i => i.id === id)
    return item && cs.itemStatus(item.level) === 'BLOQUEADO'
  })
)

// ── Recomendação ─────────────────────────────────────────
const wikiGearItems = computed(() =>
  (wiki.items || []).filter(i => i.gearType && i.level != null && i.grade)
)

const bestItems = computed(() =>
  wikiGearItems.value
    .filter(i => cs.itemStatus(i.level) !== 'BLOQUEADO')
    .map(i => ({ ...i, _xp: cs.calcXp(i.grade, i.level, i.gearType) }))
    .sort((a, b) => b._xp - a._xp)
    .slice(0, 15)
)

// ── Item Picker ──────────────────────────────────────────
const pickerOpen   = ref(false)
const pickerSearch = ref('')
const pickerGrade  = ref('')
const searchRef    = ref(null)
const pickerCart   = ref({})   // wikiKey → count

const pickerItems = computed(() => {
  const q  = pickerSearch.value.trim().toLowerCase()
  const gr = pickerGrade.value
  const words = q ? q.split(/\s+/).filter(Boolean) : []

  return wikiGearItems.value
    .filter(i => {
      if (gr && i.grade !== gr) return false
      if (!words.length) return true
      const haystack = ((i.namePtBr || '') + ' ' + (i.name || '')).toLowerCase()
      return words.every(w => haystack.includes(w))
    })
    .map(i => ({ ...i, _xp: cs.calcXp(i.grade, i.level, i.gearType) }))
    .sort((a, b) => {
      const sa = statusOrder(a.level), sb = statusOrder(b.level)
      if (sa !== sb) return sa - sb
      return b._xp - a._xp
    })
    .slice(0, 80)
})

function statusOrder(lvl) {
  const s = cs.itemStatus(lvl)
  if (s === 'VÁLIDO')   return 0
  if (s === 'RISCO')    return 1
  return 2
}

async function openPicker() {
  pickerOpen.value = true
  await nextTick()
  searchRef.value?.focus()
}

function closePicker() {
  pickerOpen.value = false
  pickerSearch.value = ''
  pickerGrade.value = ''
  pickerCart.value = {}
}

function addToCart(wikiItem) {
  cs.addItem(wikiItem)
  pickerCart.value[wikiItem.key] = (pickerCart.value[wikiItem.key] || 0) + 1
}

function removeFromCart(wikiItem) {
  const count = pickerCart.value[wikiItem.key] || 0
  if (count <= 0) return
  // remove the last added item with this wikiKey
  const idx = [...cs.items].reverse().findIndex(i => i.wikiKey === wikiItem.key)
  if (idx !== -1) cs.removeItem(cs.items[cs.items.length - 1 - idx].id)
  pickerCart.value[wikiItem.key] = count - 1
}

// ── Helpers ──────────────────────────────────────────────
function statusClass(itemLevel) {
  const s = cs.itemStatus(itemLevel)
  if (s === 'BLOQUEADO') return 'blocked'
  if (s === 'RISCO')     return 'risk'
  return 'valid'
}

function fmtNum(n) { return n == null ? '—' : n.toLocaleString('pt-BR') }
</script>
