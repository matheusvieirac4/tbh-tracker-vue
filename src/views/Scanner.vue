<template>
  <div class="tab-panel active">

    <!-- Hidden canvas for OpenCV operations -->
    <canvas ref="cvCanvas" style="display:none"></canvas>

    <!-- Loading OpenCV -->
    <div v-if="!sc.cvReady" class="wiki-loading-state">
      <i class="fa-solid fa-circle-notch"></i>
      Carregando engine de visão computacional...
    </div>

    <!-- Scanner UI (shown once CV is ready) -->
    <div v-else>
      <div class="scanner-layout">
        <div class="scanner-main">

          <!-- Upload area -->
          <div
            v-if="!uploadImg"
            class="upload-area"
            :class="{ 'drag-over': isDragging }"
            @dragover.prevent="isDragging = true"
            @dragleave="isDragging = false"
            @drop.prevent="onDrop"
            @click="fileInput.click()"
          >
            <input ref="fileInput" type="file" accept="image/*" style="display:none" @change="onFileInput" />
            <i class="fa-duotone fa-solid fa-image upload-icon"></i>
            <div class="upload-title">Arraste um screenshot do inventário</div>
            <div class="upload-hint">ou clique para selecionar · Ctrl+V para colar</div>
          </div>

          <!-- Último scan banner (sem imagem carregada, mas com itens salvos) -->
          <div v-if="!uploadImg && sc.scanItems.length" class="last-scan-banner">
            <i class="fa-solid fa-clock-rotate-left"></i>
            <div class="last-scan-info">
              <span class="last-scan-title">Último scan realizado</span>
              <span class="last-scan-meta">
                {{ sc.scanItems.length }} iten(s)
                <template v-if="sc.lastScanTs">
                  · {{ fmtScanDate(sc.lastScanTs) }}
                </template>
              </span>
            </div>
            <button class="btn-clear-scan" @click.stop="confirmClear()">
              <i class="fa-solid fa-trash-can"></i> Limpar
            </button>
          </div>

          <!-- Upload preview -->
          <div v-if="uploadImg" class="upload-preview visible">
            <img class="upload-preview-img" :src="previewSrc" alt="preview" />
            <div class="upload-preview-bar">
              <span>{{ previewName }}</span>
              <button @click="clearUpload()" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:12px;font-family:var(--font-mono);">
                <i class="fa-solid fa-xmark"></i> Remover
              </button>
            </div>
          </div>

          <!-- Scan button -->
          <button class="btn-scan" :disabled="!uploadImg || sc.scanning" @click="doScan()">
            <i class="fa-duotone fa-solid fa-magnifying-glass"></i>
            {{ sc.scanning ? 'Analisando...' : 'Analisar inventário' }}
          </button>

          <!-- Status bar -->
          <div v-if="sc.statusVisible" class="scan-status" style="display:flex">
            <i class="fa-solid fa-circle-notch" style="animation:spin 1s linear infinite"></i>
            <span>{{ sc.statusMsg }}</span>
          </div>

          <!-- Scan error / empty -->
          <div v-if="scanMsg" class="scan-status" style="display:flex;color:var(--accent)">
            <i class="fa-solid fa-circle-question"></i>
            <span>{{ scanMsg }}</span>
          </div>

          <!-- Summary card -->
          <div v-if="sc.scanItems.length" class="scan-summary">
            <!-- Total + actions row -->
            <div class="scan-summary-top">
              <div>
                <div class="scan-total-value">R$ {{ sc.totalBRL.toFixed(2).replace('.', ',') }}</div>
                <div class="scan-summary-sub">$ {{ sc.totalUSD.toFixed(2) }} USD · {{ sc.scanItems.length }} iten(s)</div>
              </div>
              <button class="btn-clear-all" @click="confirmClear()">
                <i class="fa-solid fa-trash-can"></i> Limpar scan
              </button>
            </div>

            <!-- Rarity breakdown (clicável para filtrar) -->
            <div class="scan-rarity-row">
              <div
                v-for="r in rarityBreakdown"
                :key="r.name"
                class="scan-rarity-chip"
                :class="[`rarity-${r.name.toLowerCase()}`, { active: rarityFilter === r.name }]"
                @click="rarityFilter = rarityFilter === r.name ? null : r.name"
                style="cursor:pointer"
              >
                <span class="scan-rarity-count">{{ r.count }}</span>
                <span class="scan-rarity-label">{{ r.name }}</span>
                <i v-if="rarityFilter === r.name" class="fa-solid fa-xmark" style="font-size:9px;margin-left:2px"></i>
              </div>
            </div>

            <!-- Most valuable -->
            <div v-if="topItem" class="scan-top-item">
              <span class="scan-top-label"><i class="fa-solid fa-trophy"></i> Mais valioso</span>
              <div class="scan-top-info">
                <img v-if="topItem.file" :src="`/icons/${topItem.file}`" class="scan-top-img" @error="$event.target.style.display='none'" />
                <a
                  class="scan-top-name scan-top-link"
                  :href="`https://steamcommunity.com/market/listings/3678970/${encodeURIComponent(topItem.marketName || topItem.name)}`"
                  target="_blank"
                >{{ topItem.name }}</a>
                <span class="scan-top-price">{{ topItem.medianBRL || topItem.priceBRL || '—' }}</span>
              </div>
            </div>
          </div>

          <!-- Results header -->
          <div v-if="sc.scanItems.length" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
            <span style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:var(--text-muted);font-family:var(--font-mono)">
              Itens detectados
              <template v-if="rarityFilter"> · {{ filteredItems.length }} {{ rarityFilter }}</template>
            </span>
            <button v-if="rarityFilter" @click="rarityFilter = null" style="background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:11px;font-family:var(--font-mono)">
              <i class="fa-solid fa-xmark"></i> limpar filtro
            </button>
          </div>

          <!-- Item cards -->
          <div class="item-card" v-for="item in filteredItems" :key="item.id" :data-id="item.id">
            <div class="item-img-wrap">
              <img v-if="item.file" class="item-img" :src="`/icons/${item.file}`" :alt="item.name" @error="$event.target.style.display='none'" />
              <i v-else class="fa-solid fa-box item-img-fallback"></i>
            </div>
            <div class="item-info">
              <div class="item-name" :title="item.name">{{ item.name }}</div>
              <div class="item-meta">
                <span class="cat-badge rarity-tag" :class="`rarity-${(item.rarity||'COMMON').toLowerCase()}`">{{ item.rarity || 'COMMON' }}</span>
                <span style="font-size:10px;font-family:var(--font-mono);color:var(--text-muted)">{{ item.matchPct }}%</span>
                <a class="item-market-link" :href="`https://steamcommunity.com/market/listings/3678970/${encodeURIComponent(item.marketName||item.name)}`" target="_blank">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="12" height="12" style="vertical-align:middle;margin-right:3px"><path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0z"/></svg>
                  Market
                </a>
              </div>
            </div>
            <div class="item-prices">
              <template v-if="item.priceBRL || item.medianBRL">
                <div class="item-price-label">Preço médio</div>
                <div class="item-price-median">{{ item.medianBRL || item.priceBRL }}</div>
                <div v-if="item.priceBRL" class="item-price-brl">Último listado: {{ item.priceBRL }}</div>
                <div v-if="item.priceUSD" class="item-price-usd">{{ item.priceUSD }}</div>
              </template>
              <div v-else class="item-price-unlisted"><i class="fa-solid fa-tag"></i> Sem listagem ativa</div>
            </div>
            <button class="btn-item-edit"   @click="openEdit(item)" title="Editar"><i class="fa-solid fa-pen"></i></button>
            <button class="btn-item-remove" @click="sc.removeItem(item.id)" title="Remover"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <!-- Manual add -->
          <div class="manual-add-panel">
            <div class="manual-add-title">Adicionar item manualmente</div>
            <div class="manual-add-row">
              <input
                class="manual-add-input"
                v-model="manualName"
                list="items-datalist"
                placeholder="Nome do item..."
                autocomplete="off"
                @keydown.enter="doAddManual()"
              />
              <datalist id="items-datalist">
                <option v-for="n in sc.itemNamesList" :key="n" :value="n" />
              </datalist>
              <input class="manual-qty" v-model.number="manualQty" type="number" min="1" max="9999" />
              <button class="btn-manual-add" @click="doAddManual()">
                <i class="fa-solid fa-plus"></i> Adicionar
              </button>
            </div>
          </div>

        </div>

        <div class="scanner-sidebar">
          <div class="scanner-info-card">
            <div class="scanner-info-title">Como usar</div>
            <div class="scanner-info-body">
              <p><strong>1.</strong> Abra o inventário no TBH</p>
              <p><strong>2.</strong> Pressione Print Screen</p>
              <p><strong>3.</strong> Arraste ou cole (Ctrl+V) aqui</p>
              <p><strong>4.</strong> Clique em Analisar</p>
              <p><strong>5.</strong> Veja preços no Steam Market</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Confirm modal -->
    <div v-if="confirmMsg" class="item-edit-overlay" @click.self="confirmMsg = null; confirmCb = null">
      <div class="item-edit-box">
        <div class="item-edit-title"><i class="fa-solid fa-triangle-exclamation" style="color:var(--accent)"></i> Confirmação</div>
        <p style="font-size:13px;color:var(--text-muted);margin:0">{{ confirmMsg }}</p>
        <div class="item-edit-actions">
          <button class="btn-edit-cancel" @click="confirmMsg = null; confirmCb = null">Cancelar</button>
          <button class="btn-edit-save" style="background:var(--accent)" @click="confirmCb?.(); confirmMsg = null; confirmCb = null">
            <i class="fa-solid fa-trash-can"></i> Limpar
          </button>
        </div>
      </div>
    </div>

    <!-- Edit modal -->
    <div v-if="editTarget" class="item-edit-overlay" @click.self="editTarget = null">
      <div class="item-edit-box">
        <div class="item-edit-title"><i class="fa-solid fa-pen"></i> Editar item</div>
        <div class="item-edit-field">
          <label class="item-edit-label">Nome</label>
          <input class="item-edit-input" v-model="editName" list="items-datalist" autocomplete="off" />
        </div>
        <div class="item-edit-field">
          <label class="item-edit-label">Raridade</label>
          <select class="item-edit-select" v-model="editRarity">
            <option v-for="r in RARITIES" :key="r" :value="r">{{ r }}</option>
          </select>
        </div>
        <div class="item-edit-actions">
          <button class="btn-edit-cancel" @click="editTarget = null">Cancelar</button>
          <button class="btn-edit-save" @click="saveEdit()"><i class="fa-solid fa-check"></i> Salvar</button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useScannerStore, RARITIES } from '@/stores/scanner.js'

const sc = useScannerStore()

const cvCanvas   = ref(null)
const fileInput  = ref(null)
const uploadImg  = ref(null)
const previewSrc = ref('')
const previewName = ref('')
const isDragging = ref(false)
const scanMsg    = ref('')
const manualName = ref('')
const manualQty  = ref(1)

// Edit modal
const editTarget = ref(null)
const editName   = ref('')
const editRarity = ref('COMMON')

// Rarity filter
const rarityFilter = ref(null)

// Summary computeds
const rarityBreakdown = computed(() => {
  const counts = {}
  for (const item of sc.scanItems) {
    const r = item.rarity || 'COMMON'
    counts[r] = (counts[r] || 0) + 1
  }
  return RARITIES
    .filter(r => counts[r])
    .map(r => ({ name: r, count: counts[r] }))
})

const topItem = computed(() => {
  const parse = s => parseFloat((s || '').replace(/[^0-9,]/g, '').replace(',', '.')) || 0
  return [...sc.scanItems].sort((a, b) => parse(b.medianBRL || b.priceBRL) - parse(a.medianBRL || a.priceBRL))[0] || null
})

const filteredItems = computed(() =>
  rarityFilter.value
    ? sc.scanItems.filter(i => (i.rarity || 'COMMON') === rarityFilter.value)
    : sc.scanItems
)

// Confirm modal
const confirmMsg = ref(null)
const confirmCb  = ref(null)
function askConfirm(msg, cb) { confirmMsg.value = msg; confirmCb.value = cb }

onMounted(() => {
  sc.loadState()
  sc.setCanvas(cvCanvas.value)
  window.addEventListener('paste', onPaste)
})

onUnmounted(() => {
  window.removeEventListener('paste', onPaste)
})

// ── Upload ────────────────────────────────────────────────────────────────
function loadFile(file) {
  if (!file) return
  const reader = new FileReader()
  reader.onload = ev => {
    const img = new Image()
    img.onload = () => {
      uploadImg.value = img
      previewSrc.value  = ev.target.result
      previewName.value = file.name || 'imagem'
    }
    img.src = ev.target.result
  }
  reader.readAsDataURL(file)
}

function onFileInput(e) { loadFile(e.target.files?.[0]) }
function onDrop(e) {
  isDragging.value = false
  loadFile(e.dataTransfer?.files?.[0])
}
function onPaste(e) {
  for (const item of (e.clipboardData?.items || []))
    if (item.type.startsWith('image/')) { loadFile(item.getAsFile()); break }
}

function clearUpload() {
  uploadImg.value = null
  previewSrc.value = ''
  previewName.value = ''
  if (fileInput.value) fileInput.value.value = ''
}

// ── Scan ──────────────────────────────────────────────────────────────────
async function doScan() {
  scanMsg.value = ''
  const result = await sc.startScan(uploadImg.value)
  if (result?.error) scanMsg.value = result.error
  if (result?.empty) scanMsg.value = 'Nenhum item identificado. Tente uma imagem mais clara.'
}

// ── Manual add ────────────────────────────────────────────────────────────
async function doAddManual() {
  const ok = await sc.addManual(manualName.value.trim(), manualQty.value || 1)
  if (!ok) { scanMsg.value = 'Digite o nome do item.'; return }
  manualName.value = ''; manualQty.value = 1; scanMsg.value = ''
}

// ── Edit modal ────────────────────────────────────────────────────────────
function openEdit(item) {
  editTarget.value = item
  editName.value   = item.name
  editRarity.value = item.rarity || 'COMMON'
}

async function saveEdit() {
  if (!editName.value.trim()) return
  await sc.editItem(editTarget.value.id, editName.value.trim(), editRarity.value)
  editTarget.value = null
}

// ── Clear ─────────────────────────────────────────────────────────────────
function confirmClear() {
  askConfirm('Limpar todos os itens do scan? Esta ação não pode ser desfeita.', () => {
    sc.clearAll()
    clearUpload()
  })
}

function fmtScanDate(ts) {
  const d = new Date(ts)
  const hoje = new Date()
  const mesmodia = d.toDateString() === hoje.toDateString()
  if (mesmodia) return 'hoje às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}
</script>
