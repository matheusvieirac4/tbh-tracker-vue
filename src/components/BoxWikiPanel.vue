<template>
  <div class="wiki-panel" :class="{ visible: activeBox }">
    <div class="wiki-panel-header">
      <span class="wiki-panel-title">
        <i class="fa-solid fa-box" style="margin-right:8px;color:var(--primary)"></i>
        <span>{{ activeBox ? BOX_LABELS[activeBox] : '' }}</span>
      </span>
      <button class="wiki-panel-close" @click="$emit('close')">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>

    <div class="wiki-panel-body">
      <!-- Loading -->
      <div v-if="loading" class="wiki-loading">
        <i class="fa-solid fa-spinner fa-spin"></i> Carregando dados...
      </div>

      <!-- Erro -->
      <div v-else-if="error" class="wiki-loading">
        <i class="fa-solid fa-circle-exclamation" style="color:var(--accent)"></i>
        Falha ao carregar dados.
        <a :href="`https://taskbarhero.wiki/items/${WIKI_ITEM_URLS[activeBox] || ''}`" target="_blank" rel="noopener" style="color:var(--primary);margin-left:6px">
          Abrir na wiki <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:10px"></i>
        </a>
      </div>

      <!-- Dados -->
      <div v-else-if="boxData" class="wiki-box-body">
        <div v-if="stagesText" class="wiki-box-stages">
          <i class="fa-solid fa-map-pin" style="font-size:10px;margin-right:4px"></i>Estágios: {{ stagesText }}
        </div>
        <table class="wiki-drop-table">
          <thead><tr><th>Item / Grupo</th><th>Chance</th></tr></thead>
          <tbody>
            <tr v-for="(entry, i) in sortedEntries" :key="i">
              <td class="wiki-drop-item-cell">
                <div class="wiki-drop-item-icon-wrap">
                  <img v-if="entry.icon" :src="`/icons/${entry.icon}`" class="wiki-drop-item-icon" onerror="this.style.opacity='.15'" />
                  <i v-else class="fa-solid fa-sword wiki-drop-item-icon-fb"></i>
                </div>
                <div class="wiki-drop-item-info">
                  <span v-if="entry.grade" class="wiki-drop-grade" :class="BOX_GRADE_CSS[entry.grade]">
                    {{ BOX_GRADE_PT[entry.grade] || entry.grade }}
                  </span>
                  <span class="wiki-drop-item-name">{{ entry.name }}</span>
                </div>
                <a v-if="entry.tradable && entry.nameEn"
                  :href="steamMarketUrl(entry.nameEn)"
                  target="_blank" rel="noopener"
                  class="wiki-market-btn" title="Ver no Steam Market">
                  <svg class="sv-steam-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.186.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.606 0 11.979 0zM7.54 18.21l-1.473-.61a2.507 2.507 0 001.418 1.418l.055-.808zm3.842-2.223a2.508 2.508 0 00-2.854-2.487l1.532.635a1.863 1.863 0 01-.014 3.429l-1.473.61a2.508 2.508 0 002.809-2.187zm5.817-10.49a3.016 3.016 0 00-3.013 3.016 3.016 3.016 0 003.013 3.015 3.016 3.016 0 003.016-3.015 3.017 3.017 0 00-3.016-3.016zm.001 5.545a2.532 2.532 0 01-2.531-2.529 2.532 2.532 0 012.531-2.53 2.533 2.533 0 012.532 2.53 2.532 2.532 0 01-2.532 2.529z"/></svg>
                  Market
                </a>
              </td>
              <td class="wiki-drop-pct" :class="pctClass(entry.pct)">{{ entry.pct.toFixed(2) }}%</td>
            </tr>
            <tr v-if="!sortedEntries.length">
              <td colspan="2" style="color:var(--text-muted);text-align:center;padding:16px">Sem dados de drops</td>
            </tr>
          </tbody>
        </table>
        <div style="margin-top:10px;text-align:right">
          <a :href="`https://taskbarhero.wiki/items/${WIKI_ITEM_URLS[activeBox] || ''}`" target="_blank" rel="noopener" style="font-size:11px;color:var(--primary)">
            Ver na wiki completa <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:10px"></i>
          </a>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, computed, onMounted } from 'vue'
import { BOX_LABELS, BOX_IDS, WIKI_ITEM_URLS } from '@/data/stages.js'

const BOX_GRADE_PT  = {COMMON:'Comum',UNCOMMON:'Incomum',RARE:'Raro',LEGENDARY:'Lendário',IMMORTAL:'Imortal',ARCANA:'Arcana',BEYOND:'Beyond',CELESTIAL:'Celestial',DIVINE:'Divino',COSMIC:'Cósmico'}
const BOX_GRADE_CSS = {COMMON:'sv-badge-COMMON',UNCOMMON:'sv-badge-UNCOMMON',RARE:'sv-badge-RARE',LEGENDARY:'sv-badge-LEGENDARY',IMMORTAL:'sv-badge-IMMORTAL',ARCANA:'sv-badge-ARCANA',BEYOND:'sv-badge-BEYOND',CELESTIAL:'sv-badge-CELESTIAL',DIVINE:'sv-badge-DIVINE',COSMIC:'sv-badge-COSMIC'}
const GRADE_ORDER   = ['COSMIC','DIVINE','CELESTIAL','BEYOND','ARCANA','IMMORTAL','LEGENDARY','RARE','UNCOMMON','COMMON','']

const props = defineProps({ activeBox: { type: String, default: null } })
defineEmits(['close'])

const cache    = ref({})
const loading  = ref(false)
const error    = ref(false)
const boxData  = ref(null)
const wikiByName = ref({})  // name (en) → {icon, namePtBr, tradable}

onMounted(async () => {
  try {
    const d = await fetch('/wiki_data.json').then(r => r.json())
    const map = {}
    d.forEach(i => { if (i.name) map[i.name] = i })
    wikiByName.value = map
  } catch {}
})

watch(() => props.activeBox, async (box) => {
  if (!box) return
  error.value = false
  boxData.value = null

  if (cache.value[box]) { boxData.value = cache.value[box]; return }

  const id = BOX_IDS[box]
  if (!id) { error.value = true; return }

  loading.value = true
  try {
    const res = await fetch(`/api/box?id=${id}`)
    if (!res.ok) throw new Error()
    const data = await res.json()
    cache.value[box] = data
    boxData.value = data
  } catch { error.value = true }
  finally { loading.value = false }
})

const stagesText = computed(() => {
  const stages = boxData.value?.stages || []
  return stages.map(s => {
    const diff = s.difficulty === 'NIGHTMARE' ? 'Nightmare' : 'Normal'
    return `${diff} ${s.act}-${s.no}`
  }).join(', ')
})

const sortedEntries = computed(() => {
  const entries = boxData.value?.table?.entries || []
  return [...entries]
    .sort((a, b) => {
      const ga = a.group?.grade || a.item?.grade || ''
      const gb = b.group?.grade || b.item?.grade || ''
      return GRADE_ORDER.indexOf(ga) - GRADE_ORDER.indexOf(gb)
    })
    .map(e => {
      const grade   = e.group?.grade || e.item?.grade || ''
      const nameEn  = (e.item?.name || {})['en-US'] || e.group?.name || ''
      const namePt  = (e.group?.name_i18n || e.item?.name || {})['pt-BR']
                   || (e.group?.name_i18n || e.item?.name || {})['en-US']
                   || e.group?.name || '—'
      const wiki    = wikiByName.value[nameEn] || null
      const icon    = wiki?.icon || null
      const namePtW = wiki?.namePtBr || namePt
      const tradable = wiki?.tradable ?? false
      return { grade, name: namePtW || namePt, nameEn, icon, tradable, pct: typeof e.pct === 'number' ? e.pct : 0 }
    })
})

function pctClass(pct) {
  return pct >= 15 ? 'pct-high' : pct >= 5 ? 'pct-mid' : 'pct-low'
}

function steamMarketUrl(nameEn) {
  return `https://steamcommunity.com/market/listings/3678970/${encodeURIComponent(nameEn)}`
}
</script>
