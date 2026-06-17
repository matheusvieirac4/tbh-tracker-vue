<template>
  <div class="app-shell">
    <div class="app-chrome">
      <AppHeader />
      <NavTabs />
    </div>

    <main class="app-main">
      <div v-if="heading" class="page-heading">
        <div class="page-heading-kicker">
          <div class="page-heading-tick"></div>
          <span class="page-heading-kicker-text">{{ heading.kicker }}</span>
        </div>
        <h1 class="page-heading-title">{{ heading.title }}</h1>
      </div>

      <RouterView />
    </main>

    <AppFooter />
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import AppHeader from '@/components/AppHeader.vue'
import NavTabs   from '@/components/NavTabs.vue'
import AppFooter from '@/components/AppFooter.vue'
import { useLiveStore } from '@/stores/live.js'

const route = useRoute()
const live  = useLiveStore()

const APP_STORAGE_VERSION = '2'
const APP_STORAGE_VERSION_KEY = 'tbh-storage-version'
const STORAGE_KEYS_TO_CLEAR = [
  'tbh-live-session',
  'tbh-auto-tracker-history',
]

function migrateStorage() {
  const stored = localStorage.getItem(APP_STORAGE_VERSION_KEY)
  if (stored === APP_STORAGE_VERSION) return
  STORAGE_KEYS_TO_CLEAR.forEach(k => localStorage.removeItem(k))
  localStorage.setItem(APP_STORAGE_VERSION_KEY, APP_STORAGE_VERSION)
}

onMounted(() => {
  migrateStorage()
  live.init()
})

const PAGE_HEADINGS = {
  '/farm':    { kicker: 'Drop Timers',          title: 'Tracker de Drop' },
  '/session': { kicker: 'Sessão ao vivo',       title: 'Sessão' },
  '/build':   { kicker: 'Builds da comunidade', title: 'Builds' },
  '/wiki':    { kicker: 'Itens & gear',          title: 'Wiki' },
  '/farming': { kicker: 'Rota & ranking',        title: 'Farming Optimizer' },
  '/scanner': { kicker: 'Visão computacional',   title: 'Scanner' },
  '/cubo':    { kicker: 'Alchemy & Synthesis',   title: 'Cubo' },
  '/perfil':  { kicker: 'Conta & builds',        title: 'Perfil' },
  '/bis':     { kicker: 'Gear Rankings',         title: 'BIS Finder' },
}

const heading = computed(() => PAGE_HEADINGS[route.path] ?? null)
</script>
