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
              <td>
                <span v-if="entry.grade" class="wiki-drop-grade" :class="BOX_GRADE_CSS[entry.grade]">
                  {{ BOX_GRADE_PT[entry.grade] || entry.grade }}
                </span>
                {{ entry.name }}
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
import { ref, watch, computed } from 'vue'
import { BOX_LABELS, BOX_IDS, WIKI_ITEM_URLS } from '@/data/stages.js'

const BOX_GRADE_PT  = {COMMON:'Comum',UNCOMMON:'Incomum',RARE:'Raro',LEGENDARY:'Lendário',IMMORTAL:'Imortal',ARCANA:'Arcana',BEYOND:'Beyond',CELESTIAL:'Celestial',DIVINE:'Divino',COSMIC:'Cósmico'}
const BOX_GRADE_CSS = {COMMON:'sv-badge-COMMON',UNCOMMON:'sv-badge-UNCOMMON',RARE:'sv-badge-RARE',LEGENDARY:'sv-badge-LEGENDARY',IMMORTAL:'sv-badge-IMMORTAL',ARCANA:'sv-badge-ARCANA',BEYOND:'sv-badge-BEYOND',CELESTIAL:'sv-badge-CELESTIAL',DIVINE:'sv-badge-DIVINE',COSMIC:'sv-badge-COSMIC'}
const GRADE_ORDER   = ['COSMIC','DIVINE','CELESTIAL','BEYOND','ARCANA','IMMORTAL','LEGENDARY','RARE','UNCOMMON','COMMON','']

const props = defineProps({ activeBox: { type: String, default: null } })
defineEmits(['close'])

const cache   = ref({})
const loading = ref(false)
const error   = ref(false)
const boxData = ref(null)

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
    .map(e => ({
      grade: e.group?.grade || e.item?.grade || '',
      name:  (e.group?.name_i18n || e.item?.name || {})['pt-BR']
          || (e.group?.name_i18n || e.item?.name || {})['en-US']
          || e.group?.name || '—',
      pct: typeof e.pct === 'number' ? e.pct : 0,
    }))
})

function pctClass(pct) {
  return pct >= 15 ? 'pct-high' : pct >= 5 ? 'pct-mid' : 'pct-low'
}
</script>
