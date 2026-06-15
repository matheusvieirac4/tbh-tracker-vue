<template>
  <div
    v-if="data"
    class="msprite"
    :style="containerStyle"
  >
    <div class="msprite-sheet" :style="sheetStyle"></div>
  </div>
  <div v-else class="msprite msprite-empty" :style="{ width: size + 'px', height: size + 'px' }"></div>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted, watch } from 'vue'
import SPRITE_DATA from '@/data/sprite_data.json'

const props = defineProps({
  monsterKey: { type: String, required: true },
  size:       { type: Number, default: 48 },
  fps:        { type: Number, default: 8 },
})

const data    = computed(() => SPRITE_DATA[props.monsterKey] || null)
const frame   = ref(0)
let   timer   = null

function startAnim() {
  stopAnim()
  if (!data.value) return
  timer = setInterval(() => {
    frame.value = (frame.value + 1) % data.value.n
  }, 1000 / props.fps)
}
function stopAnim() {
  if (timer) { clearInterval(timer); timer = null }
}

onMounted(startAnim)
onUnmounted(stopAnim)
watch(() => props.monsterKey, () => { frame.value = 0; startAnim() })

const containerStyle = computed(() => {
  const d = data.value
  if (!d) return {}
  const scale = props.size / d.h
  return {
    width:    Math.round(d.fw * scale) + 'px',
    height:   props.size + 'px',
    overflow: 'hidden',
    flexShrink: 0,
  }
})

const sheetStyle = computed(() => {
  const d = data.value
  if (!d) return {}
  const scale = props.size / d.h
  const fw    = d.fw * scale
  const sw    = d.w  * scale
  const sh    = props.size
  return {
    width:           Math.round(sw) + 'px',
    height:          sh + 'px',
    backgroundImage: `url(/icons/monsters/sheets/${d.sheet})`,
    backgroundSize:  `${Math.round(sw)}px ${sh}px`,
    backgroundRepeat: 'no-repeat',
    backgroundPosition: `${-Math.round(frame.value * fw)}px 0`,
    imageRendering:  'pixelated',
    willChange:      'background-position',
  }
})
</script>
