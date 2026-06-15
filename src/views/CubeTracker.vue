<template>
  <div class="cube-page">

    <!-- Inner tabs -->
    <div class="cube-tabs">
      <button v-for="t in TABS" :key="t.id" class="cube-tab" :class="{ active: tab === t.id }" @click="tab = t.id">
        <i :class="t.icon"></i> {{ t.label }}
      </button>
    </div>

    <!-- ══════════════ CONFIGURAÇÃO ══════════════ -->
    <div v-if="tab === 'config'" class="cube-section">
      <div class="cube-config-grid">

        <!-- Nível e bônus -->
        <div class="cube-card">
          <div class="cube-card-title">Parâmetros do Cubo</div>
          <div class="cube-field-row">
            <label class="cube-label">Nível atual do cubo</label>
            <input class="cube-input" type="number" min="1" max="500" v-model.number="cs.cubeLevel" @change="cs.persist()" />
          </div>
          <div class="cube-field-row">
            <label class="cube-label">Bônus CubeExpPercent (%)</label>
            <input class="cube-input" type="number" min="0" max="500" v-model.number="cs.cubeExpPercent" @change="cs.persist()" />
          </div>
          <div class="cube-range-banner">
            <i class="ph ph-info"></i>
            Use itens nível <strong>{{ cs.validRange.min }}</strong> a <strong>{{ cs.validRange.max }}</strong>
            <span class="cube-range-sub">· itens acima do nível {{ cs.validRange.max }} são BLOQUEADOS</span>
          </div>
        </div>

        <!-- Base XP por Grade -->
        <div class="cube-card">
          <div class="cube-card-title">BaseCubeExp por Grade <span class="cube-card-hint">(calibrar)</span></div>
          <table class="cube-table">
            <thead><tr><th>Grade</th><th>XP Base</th></tr></thead>
            <tbody>
              <tr v-for="g in GRADES" :key="g">
                <td><span class="grade-badge" :style="{ color: GRADE_COLOR[g] }">{{ GRADE_PT[g] }}</span></td>
                <td><input class="cube-input sm" type="number" min="0" v-model.number="cs.baseExp[g]" @change="cs.persist()" /></td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Multiplicadores -->
        <div class="cube-card">
          <div class="cube-card-title">Multiplicadores <span class="cube-card-hint">(calibrar)</span></div>

          <div class="cube-card-sub">ScaleGearType</div>
          <table class="cube-table">
            <thead><tr><th>Tipo de Gear</th><th>Scale</th></tr></thead>
            <tbody>
              <tr v-for="g in GEAR_TYPES" :key="g">
                <td>{{ g }}</td>
                <td><input class="cube-input sm" type="number" min="0" step="0.01" v-model.number="cs.scaleGearType[g]" @change="cs.persist()" /></td>
              </tr>
            </tbody>
          </table>

          <div class="cube-card-sub" style="margin-top:14px">ScaleItemType</div>
          <table class="cube-table">
            <thead><tr><th>Operação</th><th>Scale</th></tr></thead>
            <tbody>
              <tr v-for="t in ITEM_TYPES" :key="t">
                <td>{{ t }}</td>
                <td><input class="cube-input sm" type="number" min="0" step="0.01" v-model.number="cs.scaleItemType[t]" @change="cs.persist()" /></td>
              </tr>
            </tbody>
          </table>

          <div class="cube-card-sub" style="margin-top:14px">ScaleItemLevel</div>
          <div class="cube-field-row">
            <label class="cube-label">Coeficiente × nível do item</label>
            <input class="cube-input" type="number" min="0" step="0.001" v-model.number="cs.scaleItemLevelCoeff" @change="cs.persist()" />
          </div>
          <div class="cube-formula-hint">XP = BaseGrade × ScaleGear × (coef × nível) × ScaleType × (1 + %/100)</div>
        </div>

        <!-- XP por nível -->
        <div class="cube-card cube-card-full">
          <div class="cube-card-title">XP necessário por nível do cubo <span class="cube-card-hint">(calibrar — primeiros 50 níveis)</span></div>
          <div class="cube-xp-level-grid">
            <div v-for="(xp, idx) in cs.xpPerLevel.slice(0, 50)" :key="idx" class="cube-xp-level-row">
              <span class="cube-xp-level-num">Nv {{ idx + 1 }} → {{ idx + 2 }}</span>
              <input class="cube-input sm" type="number" min="0" :value="xp" @change="e => { cs.xpPerLevel[idx] = +e.target.value; cs.persist() }" />
            </div>
          </div>
        </div>

      </div>
    </div>

    <!-- ══════════════ CALCULADORA ══════════════ -->
    <div v-if="tab === 'calc'" class="cube-section">

      <!-- Form adicionar item -->
      <div class="cube-card cube-add-form">
        <div class="cube-card-title">Adicionar item</div>
        <div class="cube-add-row">
          <div class="cube-field-col">
            <label class="cube-label">Grade</label>
            <select class="cube-select" v-model="newItem.grade">
              <option v-for="g in GRADES" :key="g" :value="g">{{ GRADE_PT[g] }}</option>
            </select>
          </div>
          <div class="cube-field-col">
            <label class="cube-label">Nível do item</label>
            <input class="cube-input" type="number" min="1" max="200" v-model.number="newItem.itemLevel" />
          </div>
          <div class="cube-field-col">
            <label class="cube-label">Tipo de gear</label>
            <select class="cube-select" v-model="newItem.gearType">
              <option v-for="g in GEAR_TYPES" :key="g" :value="g">{{ g }}</option>
            </select>
          </div>
          <div class="cube-field-col">
            <label class="cube-label">Operação</label>
            <select class="cube-select" v-model="newItem.itemType">
              <option v-for="t in ITEM_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>
          <div class="cube-field-col">
            <label class="cube-label">Nome (opcional)</label>
            <input class="cube-input" type="text" v-model="newItem.name" placeholder="ex: Espada lendária" />
          </div>
          <button class="cube-btn primary" @click="addItem">
            <i class="ph ph-plus"></i> Adicionar
          </button>
        </div>
      </div>

      <!-- Filtro e lista -->
      <div class="cube-list-header">
        <span class="cube-list-count">{{ filteredItems.length }} item(ns)</span>
        <label class="cube-toggle-label">
          <input type="checkbox" v-model="onlyValid" /> Apenas válidos
        </label>
      </div>

      <div v-if="!filteredItems.length" class="cube-empty">
        <i class="ph ph-flask"></i>
        <span>Nenhum item adicionado. Use o formulário acima para calcular XP.</span>
      </div>

      <div v-else class="cube-items-list">
        <div v-for="item in filteredItems" :key="item.id" class="cube-item-row" :class="'status-' + cs.itemStatus(item.itemLevel).toLowerCase().replace('á','a').replace('í','i')">
          <div class="cube-item-status-dot" :class="statusClass(item.itemLevel)"></div>
          <div class="cube-item-main">
            <span class="cube-item-name">{{ item.name || GRADE_PT[item.grade] }}</span>
            <span class="cube-item-meta">Nv {{ item.itemLevel }} · {{ item.gearType }} · {{ item.itemType }}</span>
          </div>
          <span class="grade-badge sm" :style="{ color: GRADE_COLOR[item.grade] }">{{ GRADE_PT[item.grade] }}</span>
          <div class="cube-item-xp" :class="statusClass(item.itemLevel)">
            {{ cs.itemStatus(item.itemLevel) === 'BLOQUEADO' ? '0 XP' : fmtNum(cs.calcXp(item.grade, item.itemLevel, item.gearType, item.itemType)) + ' XP' }}
          </div>
          <span class="cube-status-badge" :class="statusClass(item.itemLevel)">{{ cs.itemStatus(item.itemLevel) }}</span>
          <button class="cube-icon-btn" @click="cs.removeItem(item.id)" title="Remover"><i class="ph ph-trash"></i></button>
        </div>
      </div>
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
            <div v-for="item in cs.items" :key="item.id" class="cube-sim-row" :class="{ blocked: cs.itemStatus(item.itemLevel) === 'BLOQUEADO' }">
              <label class="cube-sim-check">
                <input type="checkbox" :value="item.id" v-model="selectedIds" :disabled="cs.itemStatus(item.itemLevel) === 'BLOQUEADO'" />
                <span class="cube-item-name">{{ item.name || GRADE_PT[item.grade] }}</span>
                <span class="cube-item-meta">Nv {{ item.itemLevel }} · {{ item.gearType }}</span>
              </label>
              <select class="cube-select sm" v-model="simOps[item.id]">
                <option v-for="t in ITEM_TYPES" :key="t" :value="t">{{ t }}</option>
              </select>
              <span class="cube-item-xp" :class="statusClass(item.itemLevel)">
                {{ selectedIds.includes(item.id) ? fmtNum(cs.calcXp(item.grade, item.itemLevel, item.gearType, simOps[item.id])) + ' XP' : '—' }}
              </span>
              <span class="cube-status-badge sm" :class="statusClass(item.itemLevel)">{{ cs.itemStatus(item.itemLevel) }}</span>
            </div>
          </div>
        </div>

        <!-- Aviso bloqueados -->
        <div v-if="hasBlockedSelected" class="cube-warning">
          <i class="ph ph-warning"></i>
          Itens BLOQUEADOS selecionados não darão XP pois excedem nível {{ cs.cubeLevel }} + 14 = {{ cs.cubeLevel + 14 }}.
        </div>

        <!-- Resultado -->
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

    <!-- ══════════════ CALIBRAÇÃO ══════════════ -->
    <div v-if="tab === 'calib'" class="cube-section">

      <!-- Log form -->
      <div class="cube-card cube-add-form">
        <div class="cube-card-title">Registrar sessão real</div>
        <div class="cube-add-row wrap">
          <div class="cube-field-col">
            <label class="cube-label">Operação</label>
            <select class="cube-select" v-model="logForm.operation">
              <option v-for="t in ITEM_TYPES" :key="t" :value="t">{{ t }}</option>
            </select>
          </div>
          <div class="cube-field-col">
            <label class="cube-label">Descrição dos itens</label>
            <input class="cube-input" type="text" v-model="logForm.description" placeholder="ex: 3x Lendário Nv60 WEAPON" />
          </div>
          <div class="cube-field-col">
            <label class="cube-label">XP esperado (calc.)</label>
            <input class="cube-input" type="number" min="0" v-model.number="logForm.expectedXp" />
          </div>
          <div class="cube-field-col">
            <label class="cube-label">XP real (observado)</label>
            <input class="cube-input" type="number" min="0" v-model.number="logForm.actualXp" />
          </div>
          <div class="cube-field-col">
            <label class="cube-label">Nível do cubo na hora</label>
            <input class="cube-input" type="number" min="1" v-model.number="logForm.cubeLevelSnap" />
          </div>
          <button class="cube-btn primary" @click="addLog">
            <i class="ph ph-plus"></i> Registrar
          </button>
        </div>
      </div>

      <!-- Histórico -->
      <div v-if="!cs.calibrationLogs.length" class="cube-empty">
        <i class="ph ph-clipboard-text"></i>
        <span>Nenhuma sessão registrada ainda.</span>
      </div>

      <div v-else>
        <div class="cube-list-header">
          <span class="cube-list-count">{{ cs.calibrationLogs.length }} sessão(ões)</span>
          <div style="display:flex;gap:8px">
            <button class="cube-btn ghost sm" @click="exportJson"><i class="ph ph-download-simple"></i> Exportar</button>
            <label class="cube-btn ghost sm">
              <i class="ph ph-upload-simple"></i> Importar
              <input type="file" accept=".json" style="display:none" @change="importJson" />
            </label>
          </div>
        </div>

        <div class="cube-calib-list">
          <div v-for="log in cs.calibrationLogs" :key="log.id" class="cube-calib-row">
            <div class="cube-calib-meta">
              <span class="cube-calib-time">{{ fmtTime(log.ts) }}</span>
              <span class="cube-calib-op">{{ log.operation }}</span>
              <span class="cube-calib-desc">{{ log.description }}</span>
              <span class="cube-calib-level">Cubo Nv {{ log.cubeLevelSnap }}</span>
            </div>
            <div class="cube-calib-xp-row">
              <span class="cube-calib-xp-item"><span class="cube-label">Esperado</span> {{ fmtNum(log.expectedXp) }}</span>
              <span class="cube-calib-xp-item"><span class="cube-label">Real</span> {{ fmtNum(log.actualXp) }}</span>
              <span class="cube-calib-xp-item" :class="deltaCls(log)">
                <span class="cube-label">Delta</span>
                {{ fmtDelta(log) }}
              </span>
            </div>
            <button class="cube-icon-btn" @click="cs.removeLog(log.id)" title="Remover"><i class="ph ph-trash"></i></button>
          </div>
        </div>
      </div>
    </div>

    <!-- ══════════════ RECOMENDAÇÃO ══════════════ -->
    <div v-if="tab === 'rec'" class="cube-section">
      <div class="cube-range-banner" style="margin-bottom:16px">
        <i class="ph ph-info"></i>
        Cubo nível <strong>{{ cs.cubeLevel }}</strong> — faixa ideal:
        nível <strong>{{ cs.validRange.min }}</strong> a <strong>{{ cs.validRange.max }}</strong>
      </div>

      <div v-if="!cs.items.length" class="cube-empty">
        <i class="ph ph-flask"></i>
        <span>Adicione itens na aba Calculadora para ver recomendações.</span>
      </div>

      <template v-else>
        <div v-for="op in ITEM_TYPES" :key="op" class="cube-rec-section">
          <div class="cube-card-title" style="margin-bottom:10px">
            <i class="ph ph-flask"></i> Melhores itens para {{ op }}
          </div>
          <div v-if="!bestFor(op).length" class="cube-empty sm">Nenhum item válido para {{ op }}.</div>
          <div v-else class="cube-items-list">
            <div v-for="(item, idx) in bestFor(op)" :key="item.id" class="cube-item-row" :class="'status-' + statusSlug(item.itemLevel)">
              <div class="cube-rec-rank">#{{ idx + 1 }}</div>
              <div class="cube-item-status-dot" :class="statusClass(item.itemLevel)"></div>
              <div class="cube-item-main">
                <span class="cube-item-name">{{ item.name || GRADE_PT[item.grade] }}</span>
                <span class="cube-item-meta">Nv {{ item.itemLevel }} · {{ item.gearType }}</span>
              </div>
              <span class="grade-badge sm" :style="{ color: GRADE_COLOR[item.grade] }">{{ GRADE_PT[item.grade] }}</span>
              <div class="cube-item-xp valid">{{ fmtNum(cs.calcXp(item.grade, item.itemLevel, item.gearType, op)) }} XP</div>
              <span class="cube-status-badge" :class="statusClass(item.itemLevel)">{{ cs.itemStatus(item.itemLevel) }}</span>
            </div>
          </div>
        </div>
      </template>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, reactive, onMounted } from 'vue'
import { useCubeStore, GRADES, GRADE_PT, GRADE_COLOR, GEAR_TYPES, ITEM_TYPES } from '@/stores/cube.js'

const cs = useCubeStore()
onMounted(() => cs.load())

const TABS = [
  { id: 'config', label: 'Configuração',  icon: 'ph ph-sliders' },
  { id: 'calc',   label: 'Calculadora',   icon: 'ph ph-calculator' },
  { id: 'sim',    label: 'Simulador',     icon: 'ph ph-play-circle' },
  { id: 'calib',  label: 'Calibração',    icon: 'ph ph-clipboard-text' },
  { id: 'rec',    label: 'Recomendação',  icon: 'ph ph-star' },
]
const tab = ref('calc')

// ── Calculadora ──────────────────────────────────────────
const onlyValid = ref(false)

const newItem = reactive({ grade: 'RARE', itemLevel: cs.cubeLevel, gearType: 'WEAPON', itemType: 'ALCHEMY', name: '' })

function addItem() {
  if (!newItem.itemLevel) return
  cs.addItem({ ...newItem })
  newItem.name = ''
}

const sortedItems = computed(() =>
  [...cs.items].sort((a, b) =>
    cs.calcXp(b.grade, b.itemLevel, b.gearType, b.itemType) -
    cs.calcXp(a.grade, a.itemLevel, a.gearType, a.itemType)
  )
)

const filteredItems = computed(() =>
  onlyValid.value ? sortedItems.value.filter(i => cs.itemStatus(i.itemLevel) !== 'BLOQUEADO') : sortedItems.value
)

// ── Simulador ────────────────────────────────────────────
const selectedIds = ref([])
const simOps = reactive({})

// Inicializa operação padrão para cada item
computed(() => {
  cs.items.forEach(i => { if (!simOps[i.id]) simOps[i.id] = i.itemType || 'ALCHEMY' })
})

const totalXp = computed(() =>
  selectedIds.value.reduce((sum, id) => {
    const item = cs.items.find(i => i.id === id)
    if (!item) return sum
    return sum + cs.calcXp(item.grade, item.itemLevel, item.gearType, simOps[item.id] || item.itemType)
  }, 0)
)

const projection = computed(() => cs.levelsFromXp(totalXp.value))

const hasBlockedSelected = computed(() =>
  selectedIds.value.some(id => {
    const item = cs.items.find(i => i.id === id)
    return item && cs.itemStatus(item.itemLevel) === 'BLOQUEADO'
  })
)

// ── Calibração ───────────────────────────────────────────
const logForm = reactive({ operation: 'ALCHEMY', description: '', expectedXp: 0, actualXp: 0, cubeLevelSnap: cs.cubeLevel })

function addLog() {
  if (!logForm.description) return
  cs.addLog({ ...logForm })
  logForm.description = ''
  logForm.expectedXp = 0
  logForm.actualXp = 0
}

function exportJson() {
  const blob = new Blob([cs.exportJson()], { type: 'application/json' })
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
  a.download = 'cube_calibration.json'; a.click()
}

function importJson(e) {
  const file = e.target.files[0]; if (!file) return
  const reader = new FileReader()
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result)
      if (data.calibrationLogs) { cs.calibrationLogs.splice(0, cs.calibrationLogs.length, ...data.calibrationLogs); cs.persist() }
    } catch { alert('Arquivo JSON inválido') }
  }
  reader.readAsText(file)
}

// ── Recomendação ─────────────────────────────────────────
function bestFor(op) {
  return [...cs.items]
    .filter(i => cs.itemStatus(i.itemLevel) !== 'BLOQUEADO')
    .map(i => ({ ...i, _xp: cs.calcXp(i.grade, i.itemLevel, i.gearType, op) }))
    .sort((a, b) => b._xp - a._xp)
    .slice(0, 10)
}

// ── Helpers ──────────────────────────────────────────────
function statusClass(itemLevel) {
  const s = cs.itemStatus(itemLevel)
  if (s === 'BLOQUEADO') return 'blocked'
  if (s === 'RISCO')     return 'risk'
  return 'valid'
}

function statusSlug(itemLevel) {
  return statusClass(itemLevel)
}

function fmtNum(n) { return n == null ? '—' : n.toLocaleString('pt-BR') }
function fmtTime(ts) { return ts ? new Date(ts).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : '' }
function fmtDelta(log) {
  if (!log.expectedXp || !log.actualXp) return '—'
  const d = log.actualXp - log.expectedXp
  const pct = ((d / log.expectedXp) * 100).toFixed(1)
  return `${d >= 0 ? '+' : ''}${fmtNum(d)} (${pct}%)`
}
function deltaCls(log) {
  if (!log.expectedXp || !log.actualXp) return ''
  return log.actualXp >= log.expectedXp ? 'delta-pos' : 'delta-neg'
}
</script>
