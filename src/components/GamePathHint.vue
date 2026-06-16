<template>
  <div class="game-path-hint">
    <div class="game-path-title">Onde encontrar o arquivo?</div>
    <div class="game-path-body">
      <span class="game-path-label">Pressione <kbd>Win</kbd> + <kbd>R</kbd> e cole:</span>
      <div class="game-path-row">
        <code class="game-path-code">%USERPROFILE%\AppData\LocalLow\TesseractStudio\TaskbarHero</code>
        <button class="game-path-copy" @click="copy" :title="copied ? 'Copiado!' : 'Copiar caminho'">
          <i :class="copied ? 'ph ph-check' : 'ph ph-copy'"></i>
          {{ copied ? 'Copiado!' : 'Copiar caminho' }}
        </button>
      </div>
      <span class="game-path-sub">Dentro dessa pasta, selecione o arquivo <strong>{{ file }}</strong>.</span>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

defineProps({
  file: { type: String, default: 'Player.log' },
})

const copied = ref(false)
function copy() {
  navigator.clipboard.writeText('%USERPROFILE%\\AppData\\LocalLow\\TesseractStudio\\TaskbarHero')
    .then(() => { copied.value = true; setTimeout(() => { copied.value = false }, 2000) })
    .catch(() => {})
}
</script>
