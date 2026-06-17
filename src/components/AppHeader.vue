<template>
  <header class="app-header">
    <!-- Logo -->
    <RouterLink to="/farm" class="hdr-logo">
      <div class="hdr-logo-mark">
        <img src="/favicon.png" alt="TBH TRCK" />
      </div>
      <div class="hdr-logo-text">
        <span class="hdr-logo-name">TBH Farm Tracker</span>
        <span class="hdr-logo-sub">TaskBar Hero · Drop Manager</span>
      </div>
    </RouterLink>

    <!-- Search -->
    <div class="hdr-search-wrap" ref="wrapRef">
      <div class="hdr-search" :class="{ focused: searchFocused }">
        <i class="ph ph-magnifying-glass hdr-search-icon"></i>
        <input
          ref="searchRef"
          class="hdr-search-input"
          type="text"
          placeholder="Buscar item, build ou stage…"
          v-model="searchQuery"
          @focus="searchFocused = true"
          @keydown.escape="closeSearch"
          @keydown.down.prevent="moveResult(1)"
          @keydown.up.prevent="moveResult(-1)"
          @keydown.enter="pickResult(activeIdx)"
        />
        <span class="hdr-search-kbd" v-if="!searchFocused">/</span>
        <button v-if="searchQuery" class="hdr-search-clear" @click="closeSearch"><i class="ph ph-x"></i></button>
      </div>

      <!-- Dropdown -->
      <div v-if="searchFocused && showDropdown" class="hdr-search-dropdown">
        <!-- Loading -->
        <div v-if="!wiki.loaded" class="hdr-search-loading">
          <i class="ph ph-circle-notch ph-spin"></i> Carregando wiki…
        </div>

        <template v-else>
          <!-- Empty query: suggested items -->
          <div v-if="!searchQuery.trim()" class="hdr-search-section-label">Itens em destaque</div>

          <!-- Results -->
          <div v-if="results.length">
            <div
              v-for="(r, i) in results"
              :key="r.key"
              class="hdr-search-result"
              :class="{ active: i === activeIdx }"
              @mousedown.prevent="pickResult(i)"
              @mouseover="activeIdx = i"
            >
              <img v-if="r.icon" :src="`/icons/${r.icon}`" class="hdr-search-result-icon" onerror="this.style.display='none'" />
              <i v-else class="ph ph-package hdr-search-result-icon-ph"></i>
              <div class="hdr-search-result-info">
                <span class="hdr-search-result-name">{{ r.namePtBr || r.name }}</span>
                <span class="hdr-search-result-meta">{{ r.metaLabel }}</span>
              </div>
              <span class="hdr-search-result-grade" :style="{ color: GRADE_COLOR[r.grade] }">{{ GRADE_PT[r.grade] }}</span>
            </div>
          </div>

          <div v-else-if="searchQuery.trim()" class="hdr-search-empty">
            Nenhum resultado para "<strong>{{ searchQuery }}</strong>"
          </div>
        </template>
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
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { soundEnabled, soundType, toggleSound, setSoundType } from '@/composables/useSound.js'
import { useLiveStore } from '@/stores/live.js'
import { useAuthStore } from '@/stores/auth.js'
import { useWikiStore } from '@/stores/wiki.js'

const live = useLiveStore()
const auth = useAuthStore()
const wiki = useWikiStore()
const router = useRouter()

// ── Live pill ─────────────────────────────────────────────────────────────────
const lastChange = computed(() => {
  if (live.lastReadAt) return new Date(live.lastReadAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const h = live.history?.[0]
  if (!h?.ts) return null
  return new Date(h.ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
})

const currentSoundType = ref(soundType.value)
const avatarSrc = computed(() => auth.currentUser?.photoURL || null)

const livePillClass = computed(() => ({
  syncing: live.statusKind === 'wait',
  offline: live.statusKind === 'off',
}))

const liveLabel = computed(() => {
  if (live.statusKind === 'on')   return 'Save ao vivo'
  if (live.statusKind === 'wait') return live.statusText || 'Aguardando…'
  return 'Offline'
})

// ── Search ────────────────────────────────────────────────────────────────────
const searchRef   = ref(null)
const wrapRef     = ref(null)
const searchQuery = ref('')
const searchFocused = ref(false)
const activeIdx   = ref(0)

const GRADE_PT = {
  COMMON:'Comum', UNCOMMON:'Incomum', RARE:'Raro', LEGENDARY:'Lendário',
  IMMORTAL:'Imortal', ARCANA:'Arcana', BEYOND:'Beyond', CELESTIAL:'Celestial',
  DIVINE:'Divino', COSMIC:'Cósmico',
}
const GRADE_COLOR = {
  COMMON:'#9a9ac0', UNCOMMON:'#40c070', RARE:'#5090ff', LEGENDARY:'#f0a500',
  IMMORTAL:'#e04040', ARCANA:'#c060ff', BEYOND:'#ff6030', CELESTIAL:'#40d0ff',
  DIVINE:'#ffe060', COSMIC:'#ffffff',
}

// Lazy-load wiki when search is first focused
watch(searchFocused, async (v) => {
  if (v && !wiki.loaded && !wiki.loading) await wiki.load()
})

const showDropdown = computed(() => wiki.loaded || wiki.loading || !wiki.loaded)

const results = computed(() => {
  if (!wiki.loaded) return []
  const q = searchQuery.value.trim().toLowerCase()
  const words = q ? q.split(/\s+/).filter(Boolean) : []
  const items = wiki.items

  let pool
  if (!words.length) {
    // Default: show top-rated items (LEGENDARY+ gear, sorted by level desc)
    pool = items
      .filter(i => i.gearType && ['LEGENDARY','IMMORTAL','ARCANA','BEYOND','CELESTIAL','DIVINE','COSMIC'].includes(i.grade))
      .sort((a, b) => (b.level ?? 0) - (a.level ?? 0))
      .slice(0, 4)
  } else {
    pool = items
      .filter(i => {
        const hay = ((i.namePtBr || '') + ' ' + (i.name || '') + ' ' + (i.gearType || '') + ' ' + (i.grade || '')).toLowerCase()
        return words.every(w => hay.includes(w))
      })
      .slice(0, 6)
  }

  return pool.map(i => ({
    ...i,
    metaLabel: [i.gearType, i.level ? `Nv ${i.level}` : null].filter(Boolean).join(' · '),
  }))
})

watch(results, () => { activeIdx.value = 0 })

function moveResult(dir) {
  if (!results.value.length) return
  activeIdx.value = (activeIdx.value + dir + results.value.length) % results.value.length
}

function pickResult(idx) {
  const r = results.value[idx ?? activeIdx.value]
  if (!r) return
  closeSearch()
  router.push({ path: '/wiki', query: { q: r.namePtBr || r.name } })
}

function closeSearch() {
  searchQuery.value = ''
  searchFocused.value = false
  searchRef.value?.blur()
}

// Click outside closes dropdown
function onDocClick(e) {
  if (!wrapRef.value?.contains(e.target)) searchFocused.value = false
}

// "/" shortcut
function onKeydown(e) {
  if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
    e.preventDefault()
    searchRef.value?.focus()
  }
}

onMounted(() => {
  document.addEventListener('keydown', onKeydown)
  document.addEventListener('click', onDocClick)
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
  document.removeEventListener('click', onDocClick)
})
</script>
