<template>
  <div class="header">
    <div class="header-icon">
      <i class="fa-solid fa-swords"></i>
    </div>
    <div class="header-text">
      <div class="header-title">TBH Farm Tracker</div>
      <div class="header-sub">TaskBar Hero · Drop Manager</div>
    </div>
    <div class="header-controls">
      <select class="sound-type-sel" v-model="currentSoundType" @change="setSoundType(currentSoundType)" :disabled="!soundEnabled">
        <option value="chime">Chime</option>
        <option value="beep">Beep</option>
        <option value="alert">Alert</option>
        <option value="soft">Soft</option>
      </select>
      <button class="btn-sound-toggle" :class="{ muted: !soundEnabled }" @click="toggleSound" title="Som">
        <i :class="soundEnabled ? 'fa-solid fa-volume-high' : 'fa-solid fa-volume-xmark'"></i>
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { soundEnabled, soundType, toggleSound, setSoundType } from '@/composables/useSound.js'
const currentSoundType = ref(soundType.value)
</script>
