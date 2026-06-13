<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-box build-import-modal">
      <button class="build-modal-close" @click="$emit('close')">
        <i class="fa-solid fa-xmark"></i>
      </button>

      <!-- Título -->
      <div class="build-import-title">Importar do Arquivo de Save</div>

      <!-- Botão de sessão live (se conectado) -->
      <div v-if="live.connected && live.profile" class="build-import-live-banner">
        <div class="build-import-live-info">
          <i class="fa-solid fa-circle live-dot"></i>
          <span>Sessão live conectada — use seu save atual</span>
        </div>
        <button class="build-btn-share build-import-live-btn" @click="useLiveSession">
          <i class="fa-solid fa-bolt"></i> Usar save da sessão
        </button>
      </div>

      <!-- Separador -->
      <div v-if="live.connected && live.profile" class="build-import-sep">
        <span>ou carregue um arquivo</span>
      </div>

      <!-- Dropzone -->
      <div
        class="build-import-dropzone"
        :class="{ dragover: isDragging, 'has-error': !!parseError }"
        @dragover.prevent="isDragging = true"
        @dragleave="isDragging = false"
        @drop.prevent="onDrop"
        @click="fileInput.click()"
      >
        <i class="fa-solid fa-cloud-arrow-up build-import-drop-icon"></i>
        <div class="build-import-drop-title">Solte seu <strong>SaveFile_Live.es3</strong> aqui</div>
        <div class="build-import-drop-sub">ou clique para escolher um arquivo</div>
        <input ref="fileInput" type="file" accept=".es3" style="display:none" @change="onFileChange" />
      </div>

      <div class="build-import-hint">
        <i class="fa-solid fa-lock" style="font-size:11px"></i>
        Seu save é descriptografado localmente no navegador. O arquivo nunca é enviado.
      </div>

      <div class="build-import-path">
        %USERPROFILE%\AppData\LocalLow\TesseractStudio\TaskbarHero\SaveFile_Live.es3
      </div>

      <!-- Avançado: senha personalizada -->
      <details class="build-import-advanced">
        <summary>▶ Avançado (senha personalizada)</summary>
        <input
          v-model="customPassword"
          class="build-name-input"
          style="margin-top:8px"
          placeholder="Senha (deixe vazio para padrão)"
        />
      </details>

      <!-- Erro de parse -->
      <div v-if="parseError" class="build-save-error" style="margin-top:10px">
        <i class="fa-solid fa-circle-exclamation"></i> {{ parseError }}
      </div>

      <!-- Loading -->
      <div v-if="parsing" class="build-import-parsing">
        <i class="fa-solid fa-circle-notch fa-spin"></i> Desencriptando save...
      </div>

      <!-- Seleção de herói após parse -->
      <div v-if="heroes.length" class="build-import-heroes">
        <div class="build-import-heroes-title">Selecione o herói para importar:</div>
        <div class="build-import-hero-list">
          <button
            v-for="h in heroes" :key="h.key"
            class="build-import-hero-btn"
            :class="{ active: selectedHero === h.key }"
            @click="selectedHero = h.key"
          >
            <img :src="`/assets/${heroGif(h.cls)}`" class="build-import-hero-gif" onerror="this.style.opacity=0.2" />
            <div>
              <div class="build-import-hero-name">{{ h.name }}</div>
              <div class="build-import-hero-level">Nv {{ h.level }}</div>
            </div>
          </button>
        </div>
        <button
          class="build-btn-share"
          style="width:100%;justify-content:center;margin-top:14px"
          :disabled="!selectedHero"
          @click="doImport"
        >
          <i class="fa-solid fa-file-import"></i> Importar herói
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useLiveStore } from '@/stores/live.js'
import { useBuildStore } from '@/stores/build.js'
import { decryptES3, parsePlayerSave, ES3_DEFAULT_PASSWORD } from '@/utils/es3.js'
import { SV_HERO_META, PROF_CLASS_GIF } from '@/utils/saveMeta.js'

const emit   = defineEmits(['close'])
const router = useRouter()
const live   = useLiveStore()
const bs     = useBuildStore()

const fileInput      = ref(null)
const isDragging     = ref(false)
const parsing        = ref(false)
const parseError     = ref('')
const heroes         = ref([])
const selectedHero   = ref(null)
const customPassword = ref('')

function heroGif(cls) { return PROF_CLASS_GIF[cls] || '' }

// ── Live session import ──────────────────────────────────────────────────────
function useLiveSession() {
  const player = live.getLastPlayer()
  if (!player) return
  extractHeroes(player)
}

// ── File drop/select ─────────────────────────────────────────────────────────
function onDrop(e) {
  isDragging.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file) processFile(file)
}
function onFileChange(e) {
  const file = e.target.files?.[0]
  if (file) processFile(file)
}

async function processFile(file) {
  parseError.value = ''
  heroes.value     = []
  selectedHero.value = null
  parsing.value    = true
  try {
    const buf    = await file.arrayBuffer()
    const pass   = customPassword.value.trim() || ES3_DEFAULT_PASSWORD
    const raw    = await decryptES3(buf, pass)
    const player = parsePlayerSave(raw)
    extractHeroes(player)
  } catch (e) {
    parseError.value = e.message || 'Erro ao ler o arquivo.'
  }
  parsing.value = false
}

function extractHeroes(player) {
  parseError.value = ''
  const cs = player.commonSaveData || {}
  const heroByKey = {}
  ;(player.heroSaveDatas || []).forEach(h => { heroByKey[h.heroKey] = h })
  const party = (cs.arrangedHeroKey || []).filter(Boolean).map(k => {
    const h    = heroByKey[k]
    const meta = SV_HERO_META[k] || { name: 'Herói ' + k, cls: '' }
    return { key: k, name: meta.name, cls: meta.cls, level: h?.HeroLevel || '?' }
  })
  if (!party.length) { parseError.value = 'Nenhum herói encontrado no save.'; return }
  heroes.value       = party
  selectedHero.value = party[0].key
}

// ── Import selected hero into build ─────────────────────────────────────────
function doImport() {
  if (!selectedHero.value) return
  bs.heroKey = selectedHero.value   // pinia store ref is unwrapped when accessed via store object
  bs.saveToLS()
  emit('close')
  router.push('/build/new')
}
</script>
