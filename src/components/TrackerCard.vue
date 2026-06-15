<template>
  <div class="tracker-card" :class="`state-${state}`">

    <!-- Left block -->
    <div class="tracker-left">
      <div class="tracker-header-row">
        <div class="tracker-title-group">
          <span class="tracker-name">{{ boxLabel }}</span>
          <span class="badge" :class="badgeClass">{{ difficulty }}</span>
        </div>
        <div class="tracker-actions">
          <button v-if="tracker.droppedAt" class="btn-icon-tracker btn-reset-sm" @click="$emit('reset', tracker.id)" title="Resetar cooldown">
            <i class="ph ph-arrow-counter-clockwise"></i>
          </button>
          <button class="btn-icon-tracker btn-remove-sm" @click="$emit('remove', tracker.id)" title="Remover">
            <i class="ph ph-x"></i>
          </button>
        </div>
      </div>

      <div class="tracker-stage">
        <i class="ph ph-map-pin" style="opacity:0.6;margin-right:5px;"></i>{{ stageLabel }}
      </div>

      <div class="progress-track">
        <div class="progress-fill" :style="{ width: progress + '%', background: progressColor }"></div>
      </div>
    </div>

    <!-- Right panel -->
    <div class="tracker-right">

      <!-- Cooldown -->
      <template v-if="state === 'cooldown'">
        <i class="ph ph-hourglass-medium tracker-right-icon"></i>
        <div class="tracker-timer-big">{{ timeDisplay }}</div>
        <div class="tracker-right-label">COOLDOWN</div>
      </template>

      <!-- Ready -->
      <template v-else-if="state === 'ready'">
        <div class="tracker-ready-row">
          <i class="ph ph-check-circle"></i>
          <span>PRONTO</span>
        </div>
        <button class="btn-coletar" @click="$emit('registerDrop', tracker.id)">
          <i class="ph ph-package"></i> Coletar
        </button>
      </template>

      <!-- Waiting -->
      <template v-else>
        <div class="tracker-right-label dim">AGUARDANDO</div>
        <button class="btn-registrar" @click="$emit('registerDrop', tracker.id)">
          <i class="ph ph-hand-pointing"></i> Registrar
        </button>
      </template>

    </div>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { COOLDOWN_MS, BOX_LABELS, getDifficultyFromStage, getBadgeClass } from '@/data/stages.js'

const props = defineProps({
  tracker: { type: Object, required: true },
})

defineEmits(['registerDrop', 'reset', 'remove'])

const now = ref(Date.now())
let interval = null
onMounted(() => { interval = setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => clearInterval(interval))

const remainingMs = computed(() => {
  if (!props.tracker.droppedAt) return 0
  const r = COOLDOWN_MS - (now.value - props.tracker.droppedAt)
  return r > 0 ? r : 0
})

const isCooldown = computed(() => remainingMs.value > 0)

const state = computed(() => {
  if (isCooldown.value)        return 'cooldown'
  if (props.tracker.droppedAt) return 'ready'
  return 'waiting'
})

const boxLabel  = computed(() => BOX_LABELS[props.tracker.box] ?? `Stage Boss Box ${props.tracker.box}`)
const difficulty = computed(() => getDifficultyFromStage(props.tracker.stage))
const badgeClass = computed(() => getBadgeClass(difficulty.value))

const stageLabel = computed(() => {
  const s = props.tracker.stage
  return s?.endsWith('-9') ? `${s} — Farm Soulstone` : s
})

const timeDisplay = computed(() => {
  const ms = remainingMs.value
  if (ms <= 0) return '--:--'
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60).toString().padStart(2, '0')
  const s = (total % 60).toString().padStart(2, '0')
  return `${m}:${s}`
})

const progress = computed(() =>
  isCooldown.value ? ((COOLDOWN_MS - remainingMs.value) / COOLDOWN_MS * 100).toFixed(1) : 100
)

const progressColor = computed(() =>
  isCooldown.value ? 'rgba(240,165,0,0.7)' : 'rgba(79,229,181,0.7)'
)
</script>
