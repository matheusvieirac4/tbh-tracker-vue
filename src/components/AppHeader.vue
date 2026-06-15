<template>
  <header class="app-header">
    <!-- Logo -->
    <RouterLink to="/farm" class="hdr-logo">
      <div class="hdr-logo-mark">
        <i class="ph ph-sword"></i>
      </div>
      <div class="hdr-logo-text">
        <span class="hdr-logo-name">TBH Farm Tracker</span>
        <span class="hdr-logo-sub">TaskBar Hero · Drop Manager</span>
      </div>
    </RouterLink>

    <!-- Search -->
    <div class="hdr-search-wrap">
      <div class="hdr-search">
        <i class="ph ph-magnifying-glass hdr-search-icon"></i>
        <input
          ref="searchRef"
          class="hdr-search-input"
          type="text"
          placeholder="Buscar item, build ou stage…"
          v-model="searchQuery"
          @keydown.escape="searchQuery = ''"
        />
        <span class="hdr-search-kbd">/</span>
      </div>
    </div>

    <!-- LiveStatus -->
    <div class="hdr-live-pill" :class="livePillClass">
      <span class="hdr-live-dot" :class="{ pulsing: live.statusKind === 'on' }"></span>
      <span class="hdr-live-label">{{ liveLabel }}</span>
      <span v-if="lastChange" class="hdr-live-suffix">· {{ lastChange }}</span>
    </div>

    <!-- Sound select -->
    <select class="hdr-sound-select" v-model="currentSoundType" @change="setSoundType(currentSoundType)" :disabled="!soundEnabled">
      <option value="chime">Chime</option>
      <option value="beep">Beep</option>
      <option value="alert">Alert</option>
      <option value="soft">Soft</option>
    </select>

    <!-- Sound toggle -->
    <button class="hdr-sound-btn" :class="{ muted: !soundEnabled }" @click="toggleSound" :title="soundEnabled ? 'Silenciar' : 'Ativar som'">
      <i :class="soundEnabled ? 'ph ph-speaker-high' : 'ph ph-speaker-x'"></i>
    </button>

    <!-- Avatar -->
    <RouterLink to="/perfil" class="hdr-avatar" :title="auth.currentUser?.displayName || 'Perfil'">
      <img v-if="avatarSrc" :src="avatarSrc" referrerpolicy="no-referrer" @error="e => e.target.style.display='none'" />
      <i v-else class="ph ph-user"></i>
    </RouterLink>
  </header>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { soundEnabled, soundType, toggleSound, setSoundType } from '@/composables/useSound.js'
import { useLiveStore, liveFmtBig } from '@/stores/live.js'
import { useAuthStore } from '@/stores/auth.js'

const live = useLiveStore()
const auth = useAuthStore()

const lastChange = computed(() => {
  const h = live.history?.[0]
  if (!h) return null
  const parts = []
  if (h.dxp)   parts.push(`+${liveFmtBig(h.dxp)} XP`)
  if (h.dgold) parts.push(`+${liveFmtBig(h.dgold)} ouro`)
  return parts.join(' ') || null
})

const currentSoundType = ref(soundType.value)
const searchRef = ref(null)
const searchQuery = ref('')

const avatarSrc = computed(() => auth.currentUser?.photoURL || null)

const livePillClass = computed(() => ({
  syncing: live.statusKind === 'wait',
  offline:  live.statusKind === 'off',
}))

const liveLabel = computed(() => {
  if (live.statusKind === 'on')   return 'Save ao vivo'
  if (live.statusKind === 'wait') return 'Aguardando…'
  return 'Offline'
})

function onKeydown(e) {
  if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
    e.preventDefault()
    searchRef.value?.focus()
  }
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onUnmounted(() => document.removeEventListener('keydown', onKeydown))
</script>
