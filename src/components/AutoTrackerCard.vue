<template>
  <div class="tracker-card" :class="`state-${state}`">

    <!-- Left block -->
    <div class="tracker-left">
      <div class="tracker-header-row">
        <div class="tracker-title-group">
          <span class="tracker-name">Stage Boss Box {{ entry.level }}</span>
          <span class="atc-rarity-badge" :class="entry.rarity">
            {{ entry.rarity === 'azul' ? 'Azul' : 'Cinza' }}
          </span>
        </div>
        <div v-if="!readonly" class="tracker-actions">
          <button class="btn-icon-tracker btn-remove-sm" @click="$emit('remove', entry.itemKey)" title="Remover">
            <i class="ph ph-x"></i>
          </button>
        </div>
      </div>

      <div class="tracker-stage">
        <i class="ph ph-hash" style="opacity:0.6;margin-right:4px;"></i>{{ entry.itemKey }}
      </div>

      <!-- Detalhes: detectado / libera / fontes -->
      <div class="atc-meta-row">
        <span class="atc-meta-item">
          <span class="atc-meta-label">Detectado</span>
          <span class="atc-meta-val">{{ fmtTime(entry.droppedAt) }}</span>
        </span>
        <span class="atc-meta-sep">·</span>
        <span class="atc-meta-item">
          <span class="atc-meta-label">Libera</span>
          <span class="atc-meta-val">{{ fmtTime(entry.droppedAt + COOLDOWN_MS) }}</span>
        </span>
      </div>

      <div v-if="stages.length" class="atc-sources-row">
        <span class="atc-meta-label">Fontes</span>
        <span class="atc-meta-val muted">{{ sourcesText }}</span>
      </div>

      <div class="progress-track">
        <div class="progress-fill" :style="{ width: progress + '%', background: progressColor }"></div>
      </div>
    </div>

    <!-- Right panel -->
    <div class="tracker-right">
      <template v-if="state === 'cooldown'">
        <i class="ph ph-hourglass-medium tracker-right-icon"></i>
        <div class="tracker-timer-big">{{ timeDisplay }}</div>
        <div class="tracker-right-label">COOLDOWN</div>
      </template>
      <template v-else>
        <div class="tracker-ready-row">
          <i class="ph ph-check-circle"></i>
          <span>DISPONÍVEL</span>
        </div>
      </template>
    </div>

  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { COOLDOWN_MS, STAGES_BY_BOX } from '@/data/stages.js'

const props = defineProps({
  entry:    { type: Object,  required: true },
  readonly: { type: Boolean, default: false },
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

const timeDisplay = computed(() => {
  if (!remainingMs.value) return '--:--'
  const total = Math.ceil(remainingMs.value / 1000)
  const m = Math.floor(total / 60).toString().padStart(2, '0')
  const s = (total % 60).toString().padStart(2, '0')
  return `${m}:${s}`
})

const progress = computed(() =>
  state.value === 'ready' ? 100 : (COOLDOWN_MS - remainingMs.value) / COOLDOWN_MS * 100
)

const progressColor = computed(() =>
  state.value === 'ready' ? 'rgba(79,229,181,0.7)' : 'rgba(240,165,0,0.7)'
)

const stages = computed(() => props.entry.boxKey ? (STAGES_BY_BOX[props.entry.boxKey] || []) : [])

const sourcesText = computed(() => {
  const s = stages.value
  if (!s.length) return '—'
  if (s.length <= 2) return s.join(', ')
  return `${s[0]}, ${s[1]}, +${s.length - 2} fases`
})

function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}
</script>
