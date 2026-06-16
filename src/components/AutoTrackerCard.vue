<template>
  <div class="atc-card" :class="state">

    <div class="atc-top">
      <!-- Ícone do baú -->
      <div class="atc-icon-wrap" :class="entry.rarity">
        <img :src="`/icons/Item_${entry.itemKey}.png`" class="atc-icon"
          @error="e => e.target.style.display='none'" />
        <i v-if="iconFailed" class="ph ph-package atc-icon-fallback"></i>
      </div>

      <!-- Info principal -->
      <div class="atc-info">
        <div class="atc-name-row">
          <span class="atc-name">Stage Boss Box {{ entry.level }}</span>
          <span class="atc-badge" :class="state">{{ stateBadge }}</span>
        </div>
        <div class="atc-itemkey">#{{ entry.itemKey }}</div>

        <div class="atc-details-grid">
          <div class="atc-detail">
            <span class="atc-detail-label">Tipo</span>
            <span class="atc-detail-val" :class="entry.rarity">{{ entry.rarity === 'azul' ? 'Baú azul' : 'Baú cinza' }}</span>
          </div>
          <div class="atc-detail">
            <span class="atc-detail-label">Raridade</span>
            <span class="atc-detail-val" :class="entry.rarity">{{ entry.rarity === 'azul' ? 'Raro' : 'Comum' }}</span>
          </div>
          <div class="atc-detail">
            <span class="atc-detail-label">Detectado</span>
            <span class="atc-detail-val">{{ fmtTime(entry.droppedAt) }}</span>
          </div>
          <div class="atc-detail">
            <span class="atc-detail-label">Libera</span>
            <span class="atc-detail-val">{{ fmtTime(entry.droppedAt + COOLDOWN_MS) }}</span>
          </div>
          <div class="atc-detail">
            <span class="atc-detail-label">Cooldown</span>
            <span class="atc-detail-val">{{ cooldownMinutes }} min</span>
          </div>
          <div class="atc-detail">
            <span class="atc-detail-label">Restante</span>
            <span class="atc-detail-val bold" :class="{ dim: state === 'ready' }">{{ timeDisplay }}</span>
          </div>
        </div>

        <!-- Fontes -->
        <div v-if="stages.length" class="atc-sources">
          <span class="atc-sources-label">FONTES</span>
          <span class="atc-sources-val">{{ sourcesText }}</span>
        </div>
      </div>

      <!-- Ação direita -->
      <div class="atc-actions">
        <button class="atc-remove-btn" @click="$emit('remove', entry.itemKey)" title="Remover">
          <i class="ph ph-x"></i>
        </button>
      </div>
    </div>

    <!-- Barra de progresso -->
    <div class="atc-progress-track">
      <div class="atc-progress-fill" :class="entry.rarity"
        :style="{ width: progress + '%' }"></div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { COOLDOWN_MS, STAGES_BY_BOX } from '@/data/stages.js'

const props = defineProps({
  entry: { type: Object, required: true }, // { itemKey, rarity, level, boxKey, droppedAt }
})
defineEmits(['remove'])

const now = ref(Date.now())
let interval = null
onMounted(() => { interval = setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => clearInterval(interval))

const remainingMs = computed(() => {
  const r = COOLDOWN_MS - (now.value - props.entry.droppedAt)
  return r > 0 ? r : 0
})

const state = computed(() => remainingMs.value > 0 ? 'cooldown' : 'ready')

const stateBadge = computed(() => state.value === 'cooldown' ? 'EM COOLDOWN' : 'DISPONÍVEL')

const cooldownMinutes = computed(() => Math.round(COOLDOWN_MS / 60_000))

const timeDisplay = computed(() => {
  if (state.value === 'ready') return '00:00'
  const total = Math.ceil(remainingMs.value / 1000)
  const m = Math.floor(total / 60).toString().padStart(2, '0')
  const s = (total % 60).toString().padStart(2, '0')
  return `${m}:${s}`
})

const progress = computed(() =>
  state.value === 'ready' ? 100 : ((COOLDOWN_MS - remainingMs.value) / COOLDOWN_MS * 100)
)

const stages = computed(() => {
  if (!props.entry.boxKey) return []
  return STAGES_BY_BOX[props.entry.boxKey] || []
})

const sourcesText = computed(() => {
  const s = stages.value
  if (!s.length) return '—'
  if (s.length <= 3) return s.join(', ')
  return `${s[0]}, ${s[1]}, +${s.length - 2} fases`
})

const iconFailed = ref(false)

function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}
</script>
