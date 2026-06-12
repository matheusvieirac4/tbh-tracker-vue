<template>
  <div class="tracker-card" :class="`state-${state}`">

    <!-- Setas de ordenação -->
    <div class="order-btns">
      <button class="btn-order" @click="$emit('move', tracker.id, -1)" title="Mover para cima">
        <i class="fa-solid fa-chevron-up"></i>
      </button>
      <button class="btn-order" @click="$emit('move', tracker.id, 1)" title="Mover para baixo">
        <i class="fa-solid fa-chevron-down"></i>
      </button>
    </div>

    <!-- Info -->
    <div class="tracker-info">
      <div class="tracker-title">
        <span class="tracker-name">Stage Boss Box {{ tracker.box }}</span>
        <span class="badge" :class="badgeClass">{{ difficulty }}</span>
        <!-- Pill de estado -->
        <span v-if="isCooldown" class="state-pill pill-cooldown">
          <i class="fa-solid fa-hourglass-half" style="margin-right:4px;font-size:9px;"></i>{{ timeDisplay }}
        </span>
        <span v-else-if="tracker.droppedAt" class="state-pill pill-ready">
          <i class="fa-solid fa-circle-check" style="margin-right:4px;font-size:9px;"></i>Pronto
        </span>
        <span v-else class="state-pill pill-waiting">Aguardando</span>
      </div>

      <div class="tracker-stage">
        <i class="fa-duotone fa-solid fa-location-dot" style="margin-right:5px;opacity:0.6;"></i>{{ tracker.stage }}
      </div>

      <div class="progress-track">
        <div class="progress-fill" :style="{ width: progress + '%', background: progressColor }"></div>
      </div>
    </div>

    <!-- Timer (visível apenas no cooldown) -->
    <div class="tracker-timer">
      <div class="timer-display" :class="timerClass">{{ timeDisplay }}</div>
      <div class="timer-label">{{ timerLabel }}</div>
    </div>

    <!-- CTA: Coletar drop (ready) -->
    <button v-if="state === 'ready'" class="btn-drop ready" @click="$emit('registerDrop', tracker.id)">
      <i class="fa-duotone fa-solid fa-box-open"></i>
      Coletar drop
    </button>

    <!-- CTA: Registrar drop (waiting) -->
    <button v-else-if="state === 'waiting'" class="btn-drop waiting" @click="$emit('registerDrop', tracker.id)">
      <i class="fa-duotone fa-solid fa-hand-point-up"></i>
      Registrar drop
    </button>

    <!-- Reset cooldown -->
    <button
      v-if="tracker.droppedAt"
      class="btn-reset"
      @click="$emit('reset', tracker.id)"
      title="Resetar cooldown"
    >
      <i class="fa-solid fa-rotate-left"></i>
    </button>

    <!-- Remover -->
    <button class="btn-remove" @click="$emit('remove', tracker.id)" title="Remover">
      <i class="fa-solid fa-xmark"></i>
    </button>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue'
import { COOLDOWN_MS, getDifficultyFromStage, getBadgeClass } from '@/data/stages.js'

const props = defineProps({
  tracker: { type: Object, required: true },
})

defineEmits(['move', 'registerDrop', 'reset', 'remove'])

// Timer reativo local (atualizado a cada segundo)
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
  if (isCooldown.value)           return 'cooldown'
  if (props.tracker.droppedAt)    return 'ready'
  return 'waiting'
})

const difficulty  = computed(() => getDifficultyFromStage(props.tracker.stage))
const badgeClass  = computed(() => getBadgeClass(difficulty.value))

const timeDisplay = computed(() => {
  const ms = remainingMs.value
  if (ms <= 0) return props.tracker.droppedAt ? 'PRONTO' : '--:--'
  const total = Math.ceil(ms / 1000)
  const m = Math.floor(total / 60).toString().padStart(2, '0')
  const s = (total % 60).toString().padStart(2, '0')
  return `${m}:${s}`
})

const timerClass  = computed(() => isCooldown.value ? 'cooldown' : (props.tracker.droppedAt ? 'ready' : 'waiting'))
const timerLabel  = computed(() => isCooldown.value ? 'cooldown' : (props.tracker.droppedAt ? 'disponivel' : 'aguardando'))

const progress = computed(() =>
  isCooldown.value ? ((COOLDOWN_MS - remainingMs.value) / COOLDOWN_MS * 100).toFixed(1) : 100
)
const progressColor = computed(() =>
  isCooldown.value ? 'rgba(240,165,0,0.7)' : 'rgba(79,229,181,0.7)'
)
</script>
