<template>
  <div>
    <div class="app-layout">
      <!-- Coluna principal -->
      <div class="left-col">

        <!-- Formulário de adição -->
        <div class="add-tracker-section">
          <div class="add-tracker-form">
            <select id="sel-box" v-model="selectedBox" class="sel-input" @change="onBoxChange">
              <option value="">Selecione o box...</option>
              <option
                v-for="[key, label] in Object.entries(BOX_LABELS)"
                :key="key"
                :value="key"
                :disabled="trackersByBox[key] >= 1"
              >
                {{ label }}{{ trackersByBox[key] >= 1 ? '  (em uso)' : '' }}
              </option>
            </select>

            <select v-model="selectedStage" class="sel-input" :disabled="!selectedBox">
              <option value="">{{ selectedBox ? 'Selecione o stage...' : 'Selecione o box primeiro' }}</option>
              <option
                v-for="stage in availableStages"
                :key="stage.value"
                :value="stage.value"
                :disabled="stage.disabled"
              >
                {{ stage.label }}
              </option>
            </select>

            <button class="btn-add" @click="addTracker" :disabled="!selectedBox || !selectedStage">
              <i class="fa-solid fa-plus"></i> Adicionar
            </button>
          </div>

          <div class="add-tracker-actions">
            <button class="btn-clear-all" @click="clearAll" v-if="store.trackers.length">
              <i class="fa-solid fa-trash"></i> Limpar tudo
            </button>
          </div>
        </div>

        <!-- Lista de trackers -->
        <div id="trackers-list">
          <div v-if="!store.trackers.length" class="empty-state">
            <i class="fa-duotone fa-solid fa-map-location-dot"></i>
            <p>Nenhum stage rastreado ainda</p>
            <span>Adicione um stage acima para começar</span>
          </div>

          <TrackerCard
            v-for="tracker in store.trackers"
            :key="tracker.id"
            :tracker="tracker"
            @move="store.move"
            @registerDrop="store.registerDrop"
            @reset="store.resetCooldown"
            @remove="store.remove"
          />
        </div>
      </div>

      <!-- Sidebar: lista de boxes -->
      <div class="box-list-sidebar">
        <div class="box-list-title">Stage Boss Boxes</div>
        <div
          v-for="[key, label] in Object.entries(BOX_LABELS)"
          :key="key"
          class="box-list-item"
          :class="{ active: activeWikiBox === key }"
          @click="openWiki(key)"
        >
          <span class="box-list-lv">{{ key.replace('Lv', '') }}</span>
          <span class="box-list-name">{{ label.replace('Stage Boss Box ', '') }}</span>
        </div>
      </div>
    </div>

    <!-- Painel wiki da caixa -->
    <BoxWikiPanel :activeBox="activeWikiBox" @close="activeWikiBox = null" />

    <!-- Toast -->
    <Teleport to="body">
      <div v-if="toast" class="tbh-toast">{{ toast }}</div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useTrackersStore } from '@/stores/trackers.js'
import TrackerCard from '@/components/TrackerCard.vue'
import BoxWikiPanel from '@/components/BoxWikiPanel.vue'
import { STAGES_BY_BOX, BOX_LABELS } from '@/data/stages.js'

const store = useTrackersStore()

const selectedBox   = ref('')
const selectedStage = ref('')
const activeWikiBox = ref(null)
const toast         = ref('')
let toastTimer      = null

// Toast quando o store registra um drop automático
let _prevDropTs = store.trackers.map(t => t.droppedAt)
watch(() => store.trackers.map(t => t.droppedAt).join(','), () => {
  store.trackers.forEach(t => {
    if (t.droppedAt && !_prevDropTs.includes(t.droppedAt)) {
      showToast(`Baú ${t.box} registrado — ${t.stage}`)
    }
  })
  _prevDropTs = store.trackers.map(t => t.droppedAt)
})

onMounted(() => store.startTick())
onUnmounted(() => store.stopTick())

// Quantos trackers cada box tem
const trackersByBox = computed(() => {
  const map = {}
  store.trackers.forEach(t => { map[t.box] = (map[t.box] || 0) + 1 })
  return map
})

// Stages disponíveis para o box selecionado
const availableStages = computed(() => {
  if (!selectedBox.value) return []
  return (STAGES_BY_BOX[selectedBox.value] || []).map(s => {
    const alreadyAdded = store.trackers.find(t => t.box === selectedBox.value && t.stage === s)
    const label = s.endsWith('-9') ? `${s}  — Farm Soulstone` : s
    return { value: s, label: alreadyAdded ? `${label}  (já adicionado)` : label, disabled: !!alreadyAdded }
  })
})

function onBoxChange() {
  selectedStage.value = ''
}

function addTracker() {
  if (!selectedBox.value || !selectedStage.value) return
  const ok = store.add(selectedBox.value, selectedStage.value)
  if (!ok) { showToast('Este stage já está sendo rastreado.'); return }
  selectedStage.value = ''
}

function clearAll() {
  if (!store.trackers.length) return
  if (confirm('Remover todos os trackers?')) store.clearAll()
}

function openWiki(box) {
  activeWikiBox.value = activeWikiBox.value === box ? null : box
}

function showToast(msg) {
  toast.value = msg
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = '' }, 3000)
}
</script>

<style scoped>
/* Toast */
.tbh-toast {
  position: fixed;
  bottom: 28px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--bg2);
  border: 1px solid #ff1b5e;
  color: #ff1b5e;
  font-family: var(--font-mono);
  font-size: 13px;
  padding: 10px 20px;
  border-radius: 8px;
  z-index: 9999;
  box-shadow: 0 0 20px rgba(255,27,94,0.25);
  animation: fadeInUp 0.2s ease;
}
@keyframes fadeInUp {
  from { opacity: 0; transform: translateX(-50%) translateY(10px); }
  to   { opacity: 1; transform: translateX(-50%) translateY(0); }
}
</style>
