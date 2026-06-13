<template>
  <div class="tab-panel active build-crafter">
    <!-- Loading overlay -->
    <div v-if="!bs.dataLoaded" class="build-loading">
      <i class="fa-solid fa-circle-notch fa-spin"></i>
      <span>Carregando dados da build...</span>
    </div>

    <template v-else>
      <!-- Top bar -->
      <div class="build-topbar">
        <button class="btn btn-ghost build-share-btn" @click="shareLink">
          <i class="fa-solid fa-link"></i> Copiar link da build
        </button>
        <button class="btn btn-ghost" @click="confirmClear" style="color:var(--text-muted)">
          <i class="fa-solid fa-trash-can"></i> Limpar
        </button>
        <span v-if="shareToast" class="build-toast">Link copiado!</span>
      </div>

      <!-- Main layout -->
      <div class="build-layout">
        <!-- Left: class + slots -->
        <div class="build-left">
          <!-- Hero class selector -->
          <div class="build-section">
            <div class="build-section-title">Classe</div>
            <div class="build-class-row">
              <div
                v-for="(name, key) in BUILD_CLASS"
                :key="key"
                class="build-class-card"
                :class="{ active: bs.heroKey === Number(key) }"
                @click="bs.heroKey = Number(key); bs.saveToLS()"
              >
                <img
                  :src="`/assets/${BUILD_CLASS_GIF[name]}`"
                  :alt="name"
                  class="build-class-gif"
                  onerror="this.style.opacity=0.3"
                />
                <span class="build-class-name">{{ BUILD_CLASS_PT[name] }}</span>
              </div>
            </div>
          </div>

          <!-- Gear slots -->
          <div class="build-section">
            <div class="build-section-title">Equipamentos</div>
            <div class="build-slots-grid">
              <div
                v-for="[slotId, label, icon] in BUILD_SLOTS"
                :key="slotId"
                class="build-slot"
                :class="{ filled: !!bs.slots[slotId] }"
              >
                <div class="build-slot-header" @click="openItemPicker(slotId)">
                  <!-- Item icon when equipped, else FA icon -->
                  <div class="build-slot-icon-wrap">
                    <img
                      v-if="bs.slots[slotId] && itemIconForSlot(slotId)"
                      :src="`/icons/${itemIconForSlot(slotId)}`"
                      class="build-slot-item-img"
                      onerror="this.style.opacity=0"
                    />
                    <i v-else :class="`fa-solid ${icon} build-slot-fa-icon`"></i>
                  </div>
                  <div class="build-slot-info">
                    <span class="build-slot-label">{{ label }}</span>
                    <span v-if="bs.slots[slotId]" class="build-slot-item-name" :style="{ color: gradeColor(slotId) }">
                      {{ itemNameForSlot(slotId) }}
                    </span>
                    <span v-else class="build-slot-empty">vazio</span>
                  </div>
                  <div class="build-slot-actions">
                    <button v-if="bs.slots[slotId]" class="build-slot-clear" @click.stop="bs.setSlot(slotId, null)">
                      <i class="fa-solid fa-xmark"></i>
                    </button>
                    <i class="fa-solid fa-chevron-right build-slot-arrow"></i>
                  </div>
                </div>

                <!-- Enchant sockets (only when item is equipped) -->
                <div v-if="bs.slots[slotId]" class="build-enchant-row">
                  <template v-for="socketType in ['decoration','engraving','inscription']" :key="socketType">
                    <template v-for="n in slotSocketCount(slotId, socketType)" :key="`${socketType}_${n}`">
                      <div
                        class="build-socket"
                        :class="{ filled: !!bs.enchants[`${slotId}:${socketType}:${n-1}`] }"
                        :style="{ '--sock-color': SOCKET_COLOR[socketType] }"
                        :title="SOCKET_PT[socketType]"
                        @click="openEnchantPicker(slotId, socketType, n-1)"
                      >
                        <i :class="`fa-solid ${SOCKET_ICON[socketType]}`"></i>
                        <span v-if="bs.enchants[`${slotId}:${socketType}:${n-1}`]" class="socket-ench-name">
                          {{ enchantShortName(bs.enchants[`${slotId}:${socketType}:${n-1}`].key) }}
                        </span>
                      </div>
                    </template>
                  </template>
                  <span v-if="!hasSockets(slotId)" class="build-no-sockets">Sem encantamentos</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right: stats -->
        <div class="build-right">
          <div class="build-section">
            <div class="build-section-title">Atributos</div>
            <div class="build-stats-card">
              <template v-if="Object.keys(bs.heroStats).length">
                <div
                  v-for="(val, key) in bs.heroStats"
                  :key="key"
                  class="build-stat-row"
                >
                  <span class="build-stat-name">{{ SV_STAT_PT_NAME[key] || key }}</span>
                  <span class="build-stat-val">{{ svFmtStat(key, val) }}</span>
                </div>
              </template>
              <div v-else class="build-stats-empty">
                <i class="fa-solid fa-chart-simple"></i>
                <span>Equipe itens para ver os atributos</span>
              </div>
            </div>
          </div>

          <!-- Damage card (when AttackDamage present) -->
          <div v-if="bs.heroStats.AttackDamage" class="build-section">
            <div class="build-section-title">Dano estimado</div>
            <div class="build-damage-card">
              <div class="build-dmg-row">
                <span class="build-dmg-label">Normal</span>
                <span class="build-dmg-val">{{ fmtDmg(dmgNormal) }}</span>
              </div>
              <div class="build-dmg-row">
                <span class="build-dmg-label">Crítico</span>
                <span class="build-dmg-val crit">{{ fmtDmg(dmgCrit) }}</span>
              </div>
              <div class="build-dmg-row">
                <span class="build-dmg-label">Médio</span>
                <span class="build-dmg-val avg">{{ fmtDmg(dmgAvg) }}</span>
              </div>
              <div class="build-dmg-row">
                <span class="build-dmg-label">Ataques/seg</span>
                <span class="build-dmg-val">{{ atkPerSec }}</span>
              </div>
              <div class="build-dmg-row">
                <span class="build-dmg-label">DPS médio</span>
                <span class="build-dmg-val avg">{{ fmtDmg(dps) }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>

    <!-- ── Item Picker Modal ── -->
    <div v-if="itemPickerOpen" class="build-modal-overlay" @click.self="itemPickerOpen = false">
      <div class="build-modal">
        <div class="build-modal-header">
          <span>Selecionar item — {{ pickerSlotLabel }}</span>
          <button class="build-modal-close" @click="itemPickerOpen = false"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="build-modal-body">
          <div class="build-modal-search">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input v-model="itemSearch" placeholder="Buscar item..." class="build-search-input" autofocus />
          </div>
          <div class="build-grade-filters">
            <button
              v-for="g in GRADES"
              :key="g"
              class="build-grade-btn"
              :class="{ active: gradeFilter === g }"
              :style="{ '--gc': BUILD_GRADE_COLOR[g] }"
              @click="gradeFilter = gradeFilter === g ? null : g"
            >{{ g }}</button>
          </div>
          <div class="build-item-list">
            <div
              v-for="item in filteredPickerItems"
              :key="item.key"
              class="build-item-row"
              :class="{ selected: bs.slots[pickerSlot] === item.key }"
              @click="selectItem(item.key)"
            >
              <img v-if="item.icon" :src="`/icons/${item.icon}`" class="build-item-icon" onerror="this.style.opacity=0" />
              <div class="build-item-meta">
                <span class="build-item-name" :style="{ color: BUILD_GRADE_COLOR[item.grade] }">{{ item.name }}</span>
                <span class="build-item-sub">{{ item.gearType }}</span>
              </div>
            </div>
            <div v-if="!filteredPickerItems.length" class="build-item-empty">Nenhum item encontrado</div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Enchant Picker Modal ── -->
    <div v-if="enchantPickerOpen" class="build-modal-overlay" @click.self="enchantPickerOpen = false">
      <div class="build-modal">
        <div class="build-modal-header">
          <span>Encantamento — {{ SOCKET_PT[enchPickerType] }}</span>
          <button class="build-modal-close" @click="enchantPickerOpen = false"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="build-modal-body">
          <div class="build-modal-search">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input v-model="enchSearch" placeholder="Buscar encantamento..." class="build-search-input" autofocus />
          </div>
          <div class="build-item-list">
            <!-- Clear option -->
            <div class="build-item-row build-ench-clear" @click="clearEnchant">
              <i class="fa-solid fa-ban" style="color:var(--text-muted)"></i>
              <span style="color:var(--text-muted)">Remover encantamento</span>
            </div>
            <div
              v-for="enc in filteredEnchants"
              :key="enc.key"
              class="build-item-row"
              :class="{ selected: isEnchantSelected(enc.key) }"
              @click="selectEnchant(enc.key)"
            >
              <img v-if="enc.icon" :src="`/icons/${enc.icon}`" class="build-item-icon" onerror="this.style.opacity=0" />
              <div class="build-item-meta">
                <span class="build-item-name">{{ enc.name }}</span>
                <span class="build-item-sub" v-if="enc.groups?.[0]?.options?.[0]">
                  {{ statLabel(enc.groups[0].options[0]) }}
                </span>
              </div>
            </div>
            <div v-if="!filteredEnchants.length" class="build-item-empty">Nenhum encantamento encontrado</div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Confirm Modal ── -->
    <div v-if="confirmOpen" class="modal-overlay" @click.self="confirmOpen = false">
      <div class="modal-box">
        <div class="modal-title">{{ confirmMsg }}</div>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="confirmOpen = false">Cancelar</button>
          <button class="btn btn-danger" @click="runConfirm">Confirmar</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useBuildStore } from '@/stores/build.js'
import {
  BUILD_CLASS, BUILD_CLASS_GIF, BUILD_CLASS_PT, BUILD_SLOTS,
  BUILD_GRADE_COLOR, SOCKET_COLOR, SOCKET_ICON, SOCKET_PT,
  SV_STAT_PT_NAME, svFmtStat,
} from '@/utils/buildStats.js'

const bs    = useBuildStore()
const route = useRoute()

const GRADES = ['COMMON','UNCOMMON','RARE','LEGENDARY','IMMORTAL','ARCANA','BEYOND','CELESTIAL','DIVINE','COSMIC']

// ── Toasts / confirms ──────────────────────────────────────────────────────
const shareToast   = ref(false)
const confirmOpen  = ref(false)
const confirmMsg   = ref('')
let   _confirmCb   = null

function askConfirm(msg, cb) { confirmMsg.value = msg; _confirmCb = cb; confirmOpen.value = true }
function runConfirm()        { confirmOpen.value = false; _confirmCb?.() }
function confirmClear()      { askConfirm('Limpar toda a build?', () => bs.clearBuild()) }

async function shareLink() {
  const url = bs.buildShareURL()
  try { await navigator.clipboard.writeText(url) } catch { prompt('Copie o link:', url) }
  shareToast.value = true
  setTimeout(() => shareToast.value = false, 2000)
}

// ── Item picker ────────────────────────────────────────────────────────────
const itemPickerOpen  = ref(false)
const pickerSlot      = ref('')
const itemSearch      = ref('')
const gradeFilter     = ref(null)

const pickerSlotLabel = computed(() => BUILD_SLOTS.find(s => s[0] === pickerSlot.value)?.[1] || '')

const filteredPickerItems = computed(() => {
  if (!pickerSlot.value) return []
  const q = itemSearch.value.toLowerCase()
  return bs.itemsForSlot(pickerSlot.value).filter(item => {
    if (gradeFilter.value && item.grade !== gradeFilter.value) return false
    if (q && !item.name?.toLowerCase().includes(q)) return false
    return true
  })
})

function openItemPicker(slotId) {
  pickerSlot.value = slotId
  itemSearch.value = ''
  gradeFilter.value = null
  itemPickerOpen.value = true
}

function selectItem(key) {
  bs.setSlot(pickerSlot.value, key)
  itemPickerOpen.value = false
}

// ── Enchant picker ────────────────────────────────────────────────────────
const enchantPickerOpen = ref(false)
const enchPickerSlot    = ref('')
const enchPickerType    = ref('')
const enchPickerIdx     = ref(0)
const enchSearch        = ref('')

const filteredEnchants = computed(() => {
  const q = enchSearch.value.toLowerCase()
  return bs.enchantData.filter(e => {
    if (q && !e.name?.toLowerCase().includes(q)) return false
    return true
  })
})

function openEnchantPicker(slotId, socketType, idx) {
  enchPickerSlot.value  = slotId
  enchPickerType.value  = socketType
  enchPickerIdx.value   = idx
  enchSearch.value      = ''
  enchantPickerOpen.value = true
}

function selectEnchant(enchKey) {
  bs.setEnchant(enchPickerSlot.value, enchPickerType.value, enchPickerIdx.value, enchKey, 0)
  enchantPickerOpen.value = false
}

function clearEnchant() {
  bs.setEnchant(enchPickerSlot.value, enchPickerType.value, enchPickerIdx.value, null)
  enchantPickerOpen.value = false
}

function isEnchantSelected(enchKey) {
  const eKey = `${enchPickerSlot.value}:${enchPickerType.value}:${enchPickerIdx.value}`
  return bs.enchants[eKey]?.key === enchKey
}

function statLabel(opt) {
  if (!opt) return ''
  const { SV_STAT_INT_KEY } = { SV_STAT_INT_KEY: {} }
  return `+${opt.max ?? opt.min ?? 0}`
}

// ── Slot helpers ───────────────────────────────────────────────────────────
function itemNameForSlot(slotId) {
  const key  = bs.slots[slotId]
  const item = bs.wikiByKey[key]
  return item?.name || String(key)
}

function itemIconForSlot(slotId) {
  const key  = bs.slots[slotId]
  const item = bs.wikiByKey[key]
  return item?.icon || null
}

function gradeColor(slotId) {
  const key  = bs.slots[slotId]
  const item = bs.wikiByKey[key]
  return BUILD_GRADE_COLOR[item?.grade] || 'var(--text)'
}

function slotSocketCount(slotId, socketType) {
  const key  = bs.slots[slotId]
  const item = bs.wikiByKey[key]
  if (!item?.slots) return 0
  return item.slots[socketType] || 0
}

function hasSockets(slotId) {
  return ['decoration','engraving','inscription'].some(t => slotSocketCount(slotId, t) > 0)
}

function enchantShortName(enchKey) {
  const enc = bs.enchantByKey[enchKey]
  if (!enc?.name) return '?'
  const parts = enc.name.split(' ')
  return parts.slice(0, 2).join(' ')
}

// ── Damage calculations ────────────────────────────────────────────────────
// AttackSpeed base value in the data is already "attacks per second * 100"
// after computeHeroStats divides by scale=100, result is attacks/sec directly
const dmgNormal = computed(() => bs.heroStats.AttackDamage || 0)
const dmgCrit   = computed(() => {
  const ad = bs.heroStats.AttackDamage || 0
  const cd = bs.heroStats.CriticalDamage || 1.5
  return ad * cd
})
const dmgAvg = computed(() => {
  const ad   = bs.heroStats.AttackDamage || 0
  const cc   = Math.min(bs.heroStats.CriticalChance || 0, 1)
  const cd   = bs.heroStats.CriticalDamage || 1.5
  return ad * (1 - cc) + ad * cd * cc
})
const atkPerSec = computed(() => {
  const spd = bs.heroStats.AttackSpeed || 0
  return spd > 0 ? spd.toFixed(2) : '—'
})
const dps = computed(() => {
  const spd = bs.heroStats.AttackSpeed || 0
  return dmgAvg.value * spd
})

function fmtDmg(v) { return Math.round(v).toLocaleString('pt-BR') }

// ── Mount ──────────────────────────────────────────────────────────────────
onMounted(async () => {
  await bs.loadData()
  // URL params take priority over localStorage
  if (route.query.h) bs.loadFromURL(window.location.search)
  else bs.loadFromLS()
})
</script>
