<template>
  <div class="page-content">
    <div v-if="loading" class="build-loading" style="padding:80px 0;justify-content:center">
      <i class="fa-solid fa-circle-notch fa-spin"></i>
      <span>Carregando build...</span>
    </div>

    <div v-else-if="error" class="shared-error">
      <i class="fa-solid fa-circle-exclamation"></i>
      <div class="shared-error-title">Build não encontrada</div>
      <div class="shared-error-sub">Este link pode ter expirado ou a build não existe.</div>
      <button class="build-btn-share" @click="$router.push('/build/new')">
        <i class="fa-solid fa-wand-sparkles"></i> Criar minha build
      </button>
    </div>

    <template v-else>
      <!-- Header banner -->
      <div class="shared-header">
        <div class="shared-header-info">
          <i class="fa-solid fa-eye"></i>
          <div>
            <div class="shared-header-name">{{ buildName }}</div>
            <div class="shared-header-sub">Build compartilhada · somente leitura</div>
          </div>
        </div>
        <button class="build-btn-share" @click="$router.push('/build/new')">
          <i class="fa-solid fa-wand-sparkles"></i> Criar minha build
        </button>
      </div>

      <!-- Build display (reuses BuildCrafter layout, read-only) -->
      <div class="build-layout">
        <!-- Left -->
        <div class="build-left">
          <!-- Class -->
          <div class="build-section">
            <div class="build-section-title">Classe</div>
            <div class="build-class-row">
              <div
                v-for="(name, key) in BUILD_CLASS"
                :key="key"
                class="build-class-card readonly"
                :class="{ active: bs.heroKey === Number(key) }"
              >
                <img :src="`/assets/${BUILD_CLASS_GIF[name]}`" :alt="name" class="build-class-gif" onerror="this.style.opacity=0.3" />
                <span class="build-class-name">{{ BUILD_CLASS_PT[name] }}</span>
              </div>
            </div>
          </div>

          <!-- Slots -->
          <div class="build-section">
            <div class="build-section-title">Equipamentos</div>
            <div class="build-slots-grid">
              <div
                v-for="[slotId, label, icon] in BUILD_SLOTS"
                :key="slotId"
                class="build-slot"
                :class="{ filled: !!bs.slots[slotId] }"
              >
                <div class="build-slot-header" style="cursor:default">
                  <div class="build-slot-icon-wrap">
                    <img v-if="bs.slots[slotId] && itemIconForSlot(slotId)" :src="`/icons/${itemIconForSlot(slotId)}`" class="build-slot-item-img" onerror="this.style.opacity=0" />
                    <i v-else :class="`fa-solid ${icon} build-slot-fa-icon`"></i>
                  </div>
                  <div class="build-slot-info">
                    <span class="build-slot-label">{{ label }}</span>
                    <span v-if="bs.slots[slotId]" class="build-slot-item-name" :style="{ color: gradeColor(slotId) }">{{ itemNameForSlot(slotId) }}</span>
                    <span v-else class="build-slot-empty">vazio</span>
                  </div>
                  <i class="fa-solid fa-chevron-right build-slot-arrow" style="opacity:0.2"></i>
                </div>
                <!-- Sockets read-only -->
                <div v-if="bs.slots[slotId]" class="build-enchant-row">
                  <template v-for="socketType in ['decoration','engraving','inscription']" :key="socketType">
                    <template v-for="n in slotSocketCount(slotId, socketType)" :key="`${socketType}_${n}`">
                      <div
                        class="build-socket"
                        :class="{ filled: !!bs.enchants[`${slotId}:${socketType}:${n-1}`] }"
                        :style="{ '--sock-color': SOCKET_COLOR[socketType], cursor:'default' }"
                        :title="enchantNameForSocket(slotId, socketType, n-1)"
                      >
                        <template v-if="bs.enchants[`${slotId}:${socketType}:${n-1}`]">
                          <img :src="`/icons/${enchantIcon(bs.enchants[`${slotId}:${socketType}:${n-1}`].key)}`" class="socket-ench-img" onerror="this.style.display='none'" />
                        </template>
                        <i v-else :class="`fa-solid ${SOCKET_ICON[socketType]}`"></i>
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
                <div v-for="(val, key) in bs.heroStats" :key="key" class="build-stat-row">
                  <span class="build-stat-name">{{ SV_STAT_PT_NAME[key] || key }}</span>
                  <span class="build-stat-val">{{ svFmtStat(key, val) }}</span>
                </div>
              </template>
              <div v-else class="build-stats-empty">
                <i class="fa-solid fa-chart-simple"></i>
                <span>Nenhum item equipado</span>
              </div>
            </div>
          </div>
          <div v-if="bs.heroStats.AttackDamage" class="build-section">
            <div class="build-section-title">Dano estimado</div>
            <div class="build-damage-card">
              <div class="build-dmg-row"><span class="build-dmg-label">Normal</span><span class="build-dmg-val">{{ fmtDmg(dmgNormal) }}</span></div>
              <div class="build-dmg-row"><span class="build-dmg-label">Crítico</span><span class="build-dmg-val crit">{{ fmtDmg(dmgCrit) }}</span></div>
              <div class="build-dmg-row"><span class="build-dmg-label">Médio</span><span class="build-dmg-val avg">{{ fmtDmg(dmgAvg) }}</span></div>
              <div class="build-dmg-row"><span class="build-dmg-label">Ataques/seg</span><span class="build-dmg-val">{{ atkPerSec }}</span></div>
              <div class="build-dmg-row"><span class="build-dmg-label">DPS médio</span><span class="build-dmg-val avg">{{ fmtDmg(dps) }}</span></div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useBuildStore } from '@/stores/build.js'
import {
  BUILD_CLASS, BUILD_CLASS_GIF, BUILD_CLASS_PT, BUILD_SLOTS,
  BUILD_GRADE_COLOR, SOCKET_COLOR, SOCKET_ICON,
  SV_STAT_PT_NAME, svFmtStat,
} from '@/utils/buildStats.js'

const bs    = useBuildStore()
const route = useRoute()

const loading   = ref(true)
const error     = ref(false)
const buildName = ref('')

onMounted(async () => {
  await bs.loadData()
  const id = route.params.id
  const data = await bs.loadSharedBuild(id)
  if (!data) { error.value = true }
  else { buildName.value = data.name || 'Build' }
  loading.value = false
})

// Helpers (same as BuildCrafter)
function itemNameForSlot(slotId)  { const k = bs.slots[slotId]; return bs.wikiByKey[k]?.namePtBr || bs.wikiByKey[k]?.name || '' }
function itemIconForSlot(slotId)  { return bs.wikiByKey[bs.slots[slotId]]?.icon || null }
function gradeColor(slotId)       { return BUILD_GRADE_COLOR[bs.wikiByKey[bs.slots[slotId]]?.grade] || 'var(--text)' }
function slotSocketCount(slotId, t) { return bs.wikiByKey[bs.slots[slotId]]?.slots?.[t] || 0 }
function hasSockets(slotId)       { return ['decoration','engraving','inscription'].some(t => slotSocketCount(slotId, t) > 0) }
function enchantIcon(key)         { return bs.enchantByKey[key]?.icon || null }
function enchantNameForSocket(slotId, socketType, idx) {
  const e = bs.enchants[`${slotId}:${socketType}:${idx}`]
  return e ? bs.enchantByKey[e.key]?.name || '' : ''
}

const dmgNormal = computed(() => bs.heroStats.AttackDamage || 0)
const dmgCrit   = computed(() => (bs.heroStats.AttackDamage || 0) * (bs.heroStats.CriticalDamage || 1.5))
const dmgAvg    = computed(() => {
  const ad = bs.heroStats.AttackDamage || 0
  const cc = Math.min(bs.heroStats.CriticalChance || 0, 1)
  const cd = bs.heroStats.CriticalDamage || 1.5
  return ad * (1 - cc) + ad * cd * cc
})
const atkPerSec = computed(() => (bs.heroStats.AttackSpeed || 0) > 0 ? (bs.heroStats.AttackSpeed).toFixed(2) : '—')
const dps       = computed(() => dmgAvg.value * (bs.heroStats.AttackSpeed || 0))
function fmtDmg(v) { return Math.round(v).toLocaleString('pt-BR') }
</script>
