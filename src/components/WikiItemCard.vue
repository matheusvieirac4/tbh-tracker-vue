<template>
  <div class="wcard" :class="`grade-${item.grade || ''}`">
    <div class="wcard-top">
      <div style="flex-shrink:0">
        <img
          v-if="iconUrl"
          class="wcard-icon"
          :src="iconUrl"
          :alt="item.name"
          loading="lazy"
          @error="imgError = true"
        />
        <div class="wcard-icon-placeholder" v-if="!iconUrl || imgError">
          <i class="fa-solid fa-image"></i>
        </div>
      </div>
      <div class="wcard-header">
        <div class="wcard-name" :title="item.name">{{ item.name }}</div>
        <div class="wcard-sub">{{ subLabel }}</div>
        <div v-if="showPrice" class="wcard-price">
          <a v-if="item.tradable" class="wcard-steam-link" :href="mktUrl" target="_blank" title="Ver no Steam Market">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="13" height="13">
              <path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zM7.54 18.21l-1.473-.61c.262.543.714.999 1.314 1.25 1.297.539 2.793-.076 3.332-1.375.263-.63.264-1.319.005-1.949s-.75-1.121-1.377-1.383c-.624-.26-1.29-.249-1.878-.03l1.523.63c.956.4 1.409 1.5 1.009 2.455-.397.957-1.497 1.41-2.454 1.012H7.54zm11.415-9.303c0-1.662-1.353-3.015-3.015-3.015-1.665 0-3.015 1.353-3.015 3.015 0 1.665 1.35 3.015 3.015 3.015 1.663 0 3.015-1.35 3.015-3.015zm-5.273-.005c0-1.252 1.013-2.266 2.265-2.266 1.249 0 2.266 1.014 2.266 2.266 0 1.251-1.017 2.265-2.266 2.265-1.253 0-2.265-1.014-2.265-2.265z"/>
            </svg>
            Market
          </a>
          <span v-if="item.gold" class="wcard-price-gold">{{ item.gold.toLocaleString() }}</span>
          <span v-if="item.gold" style="color:#c08000">g</span>
        </div>
      </div>
    </div>

    <!-- GEAR stats -->
    <template v-if="item.itemType === 'GEAR'">
      <template v-if="baseStats.length">
        <div class="wcard-divider"></div>
        <div class="wcard-section-label">Base Stats</div>
        <div class="wcard-stats">
          <div v-for="s in baseStats.slice(0,4)" :key="s.stat" class="wcard-stat">
            <span class="wcard-stat-name">{{ statLabel(s.stat) }}</span>
            <span class="wcard-stat-val">{{ formatStatValue(s) }}</span>
          </div>
        </div>
      </template>
      <template v-if="inherentStats.length">
        <div class="wcard-section-label" style="margin-top:5px">Inherent</div>
        <div class="wcard-stats">
          <div v-for="s in inherentStats.slice(0,3)" :key="s.stat" class="wcard-stat">
            <span class="wcard-stat-name">{{ statLabel(s.stat) }}</span>
            <span class="wcard-stat-val">{{ formatStatValue(s) }}</span>
          </div>
        </div>
      </template>
    </template>

    <!-- MATERIAL effects -->
    <template v-else-if="item.itemType === 'MATERIAL' && matEffectSlots.length">
      <div class="wcard-divider"></div>
      <template v-for="slot in matEffectSlots" :key="slot.name">
        <div class="wcard-mat-slot-label">{{ slot.label }}</div>
        <div class="wcard-stats">
          <div v-for="e in slot.effects.slice(0,3)" :key="e.statType + e.minTier" class="wcard-stat">
            <span :class="['wcard-tier-badge', tierBadgeClass(e.maxTier || e.minTier || 1)]">T{{ e.maxTier || e.minTier || 1 }}</span>
            <span class="wcard-stat-name">{{ statLabel(e.statType) }}</span>
            <span class="wcard-stat-val">{{ matEffectVal(e) }}</span>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { statLabel, formatStatValue, tierBadgeClass, gradeLabel, gearTypeLabel, matTypeLabel, steamMarketUrl } from '@/utils/wikiFormatters.js'

const props = defineProps({ item: { type: Object, required: true } })

const imgError = ref(false)

const iconUrl = computed(() => props.item.icon ? `/icons/${props.item.icon}` : null)

const subLabel = computed(() => {
  const item = props.item
  const grade = item.grade || ''
  let label = gradeLabel(grade)
  if (item.itemType === 'GEAR' && item.gearType)      label += ' · ' + gearTypeLabel(item.gearType)
  else if (item.itemType === 'MATERIAL' && item.material?.materialType) label += ' · ' + matTypeLabel(item.material.materialType)
  else if (item.itemType === 'BOX')                   label += ' · Box'
  return label
})

const showPrice = computed(() => props.item.tradable || props.item.gold)

const mktUrl = computed(() => steamMarketUrl(props.item))

const baseStats     = computed(() => props.item.stats     || [])
const inherentStats = computed(() => props.item.inherent  || [])

const matEffectSlots = computed(() => {
  const effects = props.item.material?.effects
  if (!effects) return []
  return Object.entries(effects)
    .filter(([, arr]) => arr && arr.length)
    .map(([slot, arr]) => ({
      name: slot,
      label: slot.charAt(0) + slot.slice(1).toLowerCase(),
      effects: arr,
    }))
})

function matEffectVal(e) {
  if (e.min !== undefined && e.max !== undefined) {
    return e.modType === 'MULTIPLICATIVE'
      ? `+${(e.min / 10).toFixed(1)}~${(e.max / 10).toFixed(1)}%`
      : `+${e.min}~${e.max}`
  }
  return ''
}
</script>
