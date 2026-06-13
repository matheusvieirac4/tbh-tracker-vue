<template>
  <div class="page-content">
    <!-- Header -->
    <div class="bl-header">
      <div>
        <h1 class="bl-title">Builds</h1>
        <p class="bl-sub">Builds da comunidade. Compartilhe a sua pelo Planejador de Build.</p>
      </div>
      <div class="bl-header-actions">
        <button class="build-btn-clear" @click="showImport = true">
          <i class="fa-solid fa-file-import"></i> Importar do save
        </button>
        <button class="build-btn-share" @click="$router.push('/build/new')">
          <i class="fa-solid fa-plus"></i> Nova build
        </button>
      </div>
    </div>

    <BuildImportModal v-if="showImport" @close="showImport = false" />

    <!-- Filters -->
    <div class="bl-filters">
      <div class="bl-sort-tabs">
        <button
          v-for="s in sortOptions" :key="s.key"
          class="bl-sort-btn" :class="{ active: sortBy === s.key }"
          @click="sortBy = s.key"
        >{{ s.label }}</button>
      </div>
      <div class="bl-class-filters">
        <button
          v-for="(name, key) in BUILD_CLASS" :key="key"
          class="bl-class-btn" :class="{ active: classFilter === name }"
          @click="classFilter = classFilter === name ? null : name"
        >{{ BUILD_CLASS_PT[name] }}</button>
      </div>
      <input v-model="search" class="bl-search" placeholder="Buscar builds..." />
    </div>

    <!-- Loading -->
    <div v-if="loading" class="bl-loading">
      <i class="fa-solid fa-circle-notch fa-spin"></i>
      <span>Carregando builds...</span>
    </div>

    <!-- Empty -->
    <div v-else-if="filtered.length === 0" class="bl-empty">
      <i class="fa-solid fa-ghost"></i>
      <div>Nenhuma build encontrada.</div>
      <button class="build-btn-share" style="margin-top:12px" @click="$router.push('/build/new')">
        <i class="fa-solid fa-plus"></i> Criar a primeira
      </button>
    </div>

    <!-- List -->
    <div v-else class="bl-list">
      <div
        v-for="b in filtered" :key="b.id"
        class="bl-card"
        @click="$router.push(`/share/${b.id}`)"
      >
        <div class="bl-card-left">
          <img
            :src="`/assets/${BUILD_CLASS_GIF[b.heroName] || ''}`"
            class="bl-hero-gif"
            onerror="this.style.opacity=0.2"
            :alt="b.heroName"
          />
        </div>
        <div class="bl-card-body">
          <div class="bl-card-name">{{ b.name }}</div>
          <div class="bl-card-meta">
            <span class="bl-class-tag">{{ BUILD_CLASS_PT[b.heroName] || b.heroName }}</span>
            <span class="bl-dot">·</span>
            <span class="bl-date">{{ fmtDate(b.createdAt) }}</span>
          </div>
          <div v-if="b.itemIcons && b.itemIcons.length" class="bl-item-icons">
            <img
              v-for="(icon, i) in b.itemIcons" :key="i"
              :src="`/icons/${icon}`"
              class="bl-item-icon"
              onerror="this.style.display='none'"
            />
          </div>
        </div>
        <i class="fa-solid fa-chevron-right bl-card-arrow"></i>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useBuildStore } from '@/stores/build.js'
import { BUILD_CLASS, BUILD_CLASS_GIF, BUILD_CLASS_PT } from '@/utils/buildStats.js'
import BuildImportModal from '@/components/BuildImportModal.vue'

const bs = useBuildStore()

const showImport  = ref(false)
const loading     = ref(true)
const builds      = ref([])
const search      = ref('')
const classFilter = ref(null)
const sortBy      = ref('new')

const sortOptions = [
  { key: 'new',  label: 'Novas' },
  { key: 'old',  label: 'Antigas' },
]

onMounted(async () => {
  builds.value = await bs.listBuilds()
  loading.value = false
})

const filtered = computed(() => {
  let list = [...builds.value]
  if (classFilter.value) list = list.filter(b => b.heroName === classFilter.value)
  if (search.value.trim()) {
    const q = search.value.toLowerCase()
    list = list.filter(b => b.name?.toLowerCase().includes(q) || b.heroName?.toLowerCase().includes(q))
  }
  if (sortBy.value === 'old') list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
  else list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  return list
})

function fmtDate(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}
</script>
