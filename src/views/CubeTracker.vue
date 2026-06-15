<template>
  <div class="cube-page">

    <!-- ── Header config (sempre visível) ── -->
    <div class="cube-header-bar">
      <div class="cube-header-field">
        <label class="cube-label">Nível do cubo</label>
        <input class="cube-input" type="number" min="1" max="500" v-model.number="cs.cubeLevel" @change="cs.persist()" />
      </div>
      <div class="cube-header-field">
        <label class="cube-label">Bônus CubeExpPercent (%)</label>
        <input class="cube-input" type="number" min="0" max="500" v-model.number="cs.cubeExpPercent" @change="cs.persist()" />
      </div>
      <div class="cube-range-banner">
        <i class="ph ph-info"></i>
        Faixa válida: nível <strong>{{ cs.validRange.min }}</strong> a <strong>{{ cs.validRange.max }}</strong>
        <span class="cube-range-sub">· acima de {{ cs.cubeLevel + 14 }} = BLOQUEADO</span>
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
            <div class="cube-item-status-dot" :class="statusClass(item.level)"></div>
            <div class="cube-item-main">
              <span class="cube-item-name">{{ item.name }}</span>
              <span class="cube-item-meta">Nv {{ item.level }} · {{ item.gearType }} · {{ item.itemType }}</span>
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
          <div class="cube-card-title">Selecionar itens para a sessão</div>
          <div class="cube-sim-list">
            <div v-for="item in cs.items" :key="item.id" class="cube-sim-row" :class="{ blocked: cs.itemStatus(item.level) === 'BLOQUEADO' }">
              <label class="cube-sim-check">
                <input type="checkbox" :value="item.id" v-model="selectedIds" :disabled="cs.itemStatus(item.level) === 'BLOQUEADO'" />
                <img v-if="item.icon" :src="`/icons/${item.icon}`" class="cube-item-icon sm" onerror="this.style.display='none'" />
                <span class="cube-item-name">{{ item.name }}</span>
                <span class="cube-item-meta">Nv {{ item.level }} · {{ item.gearType }}</span>
              </label>
              <select class="cube-select sm" v-model="simOps[item.id]">
                <option v-for="t in ITEM_TYPES" :key="t" :value="t">{{ t }}</option>
              </select>
              <span class="cube-item-xp" :class="statusClass(item.level)">
                {{ selectedIds.includes(item.id) ? fmtNum(cs.calcXp(item.grade, item.level, item.gearType, simOps[item.id])) + ' XP' : '—' }}
              </span>
              <span class="cube-status-badge sm" :class="statusClass(item.level)">{{ cs.itemStatus(item.level) }}</span>
            </div>
          </div>
        </div>

        <div v-if="hasBlockedSelected" class="cube-warning">
          <i class="ph ph-warning"></i>
          Itens BLOQUEADOS selecionados não darão XP (nível > {{ cs.cubeLevel + 14 }}).
        </div>

        <div class="cube-result-card">
          <div class="cube-result-row">
            <span class="cube-result-label">XP total estimado</span>
            <span class="cube-result-val primary">{{ fmtNum(totalXp) }} XP</span>
          </div>
          <div class="cube-result-row">
            <span class="cube-result-label">Itens selecionados</span>
            <span class="cube-result-val">{{ selectedIds.length }}</span>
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
        Cubo nível <strong>{{ cs.cubeLevel }}</strong> — mostrando os melhores itens disponíveis no jogo para a faixa atual
      </div>

      <div v-if="!wikiGearItems.length" class="cube-empty">
        <i class="ph ph-circle-notch ph-spin"></i>
        <span>Carregando itens do jogo…</span>
      </div>

      <template v-else>
        <div v-for="op in ITEM_TYPES" :key="op" class="cube-rec-section">
          <div class="cube-card-title" style="margin-bottom:10px">
            <i class="ph ph-flask"></i> Melhores itens para {{ op }}
          </div>
          <div class="cube-items-list">
            <div v-for="(item, idx) in bestFor(op)" :key="item.key" class="cube-item-row" :class="statusClass(item.level)">
              <div class="cube-rec-rank">#{{ idx + 1 }}</div>
              <img v-if="item.icon" :src="`/icons/${item.icon}`" class="cube-item-icon" onerror="this.style.display='none'" />
              <div class="cube-item-main">
                <span class="cube-item-name">{{ item.namePtBr || item.name }}</span>
                <span class="cube-item-meta">Nv {{ item.level }} · {{ item.gearType }}</span>
              </div>
              <span class="grade-badge" :style="{ color: GRADE_COLOR[item.grade] }">{{ GRADE_PT[item.grade] }}</span>
              <div class="cube-item-xp valid">{{ fmtNum(cs.calcXp(item.grade, item.level, item.gearType, op)) }} XP</div>
              <span class="cube-status-badge" :class="statusClass(item.level)">{{ cs.itemStatus(item.level) }}</span>
            </div>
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
            <select class="cube-select" v-model="pickerOp">
              <option v-for="t in ITEM_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>

          <div class="cube-picker-list">
            <div v-if="!pickerItems.length" class="cube-empty sm">Nenhum item encontrado.</div>
            <div
              v-for="item in pickerItems"
              :key="item.key"
              class="cube-picker-item"
              :class="statusClass(item.level)"
              @click="selectItem(item)"
            >
              <img v-if="item.icon" :src="`/icons/${item.icon}`" class="cube-item-icon" onerror="this.style.display='none'" />
              <div class="cube-item-main">
                <span class="cube-item-name">{{ item.namePtBr || item.name }}</span>
                <span class="cube-item-meta">Nv {{ item.level }} · {{ item.gearType }}</span>
              </div>
              <span class="grade-badge" :style="{ color: GRADE_COLOR[item.grade] }">{{ GRADE_PT[item.grade] }}</span>
              <div class="cube-item-xp" :class="statusClass(item.level)">
                {{ fmtNum(cs.calcXp(item.grade, item.level, item.gearType, pickerOp)) }} XP
              </div>
              <span class="cube-status-badge sm" :class="statusClass(item.level)">{{ cs.itemStatus(item.level) }}</span>
            </div>
          </div>
        </div>
      </div>
    </Teleport>

  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted, nextTick } from 'vue'
import { useCubeStore, GRADE_PT, GRADE_COLOR, ITEM_TYPES } from '@/stores/cube.js'
import { useWikiStore } from '@/stores/wiki.js'

const cs   = useCubeStore()
const wiki = useWikiStore()
onMounted(async () => {
  cs.load()
  if (!wiki.loaded) await wiki.loadData()
})

const GRADES = ['COMMON','UNCOMMON','RARE','LEGENDARY','IMMORTAL','ARCANA','BEYOND','CELESTIAL','DIVINE','COSMIC']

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
    cs.calcXp(b.grade, b.level, b.gearType, b.itemType) -
    cs.calcXp(a.grade, a.level, a.gearType, a.itemType)
  )
)

const filteredItems = computed(() =>
  onlyValid.value ? sortedItems.value.filter(i => cs.itemStatus(i.level) !== 'BLOQUEADO') : sortedItems.value
)

function xpLabel(item) {
  if (cs.itemStatus(item.level) === 'BLOQUEADO') return '0 XP'
  return fmtNum(cs.calcXp(item.grade, item.level, item.gearType, item.itemType)) + ' XP'
}

// ── Simulador ────────────────────────────────────────────
const selectedIds = ref([])
const simOps = reactive({})

cs.items.forEach(i => { if (!simOps[i.id]) simOps[i.id] = i.itemType || 'ALCHEMY' })

const totalXp = computed(() =>
  selectedIds.value.reduce((sum, id) => {
    const item = cs.items.find(i => i.id === id)
    if (!item) return sum
    return sum + cs.calcXp(item.grade, item.level, item.gearType, simOps[item.id] || item.itemType)
  }, 0)
)

const projection = computed(() => cs.levelsFromXp(totalXp.value))

const hasBlockedSelected = computed(() =>
  selectedIds.value.some(id => {
    const item = cs.items.find(i => i.id === id)
    return item && cs.itemStatus(item.level) === 'BLOQUEADO'
  })
)

// ── Recomendação ─────────────────────────────────────────
const wikiGearItems = computed(() =>
  (wiki.items || []).filter(i => i.gearType && i.level != null && i.grade)
)

function bestFor(op) {
  return wikiGearItems.value
    .filter(i => cs.itemStatus(i.level) !== 'BLOQUEADO')
    .map(i => ({ ...i, _xp: cs.calcXp(i.grade, i.level, i.gearType, op) }))
    .sort((a, b) => b._xp - a._xp)
    .slice(0, 10)
}

// ── Item Picker ──────────────────────────────────────────
const pickerOpen   = ref(false)
const pickerSearch = ref('')
const pickerGrade  = ref('')
const pickerOp     = ref('ALCHEMY')
const searchRef    = ref(null)

const pickerItems = computed(() => {
  const q  = pickerSearch.value.trim().toLowerCase()
  const gr = pickerGrade.value
  return wikiGearItems.value
    .filter(i => {
      if (q && !(i.namePtBr || i.name || '').toLowerCase().includes(q)) return false
      if (gr && i.grade !== gr) return false
      return true
    })
    .map(i => ({ ...i, _xp: cs.calcXp(i.grade, i.level, i.gearType, pickerOp.value) }))
    .sort((a, b) => {
      // Válidos primeiro, depois por XP desc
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
}

function selectItem(wikiItem) {
  cs.addItem(wikiItem, pickerOp.value)
  simOps[cs.items[cs.items.length - 1]?.id] = pickerOp.value
  closePicker()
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
