<template>
  <div class="tab-panel active">

    <!-- Loading / error -->
    <div v-if="fo.loading" class="wiki-loading-state">
      <i class="fa-solid fa-circle-notch"></i>
      Carregando farm_stages.json...
    </div>
    <div v-else-if="fo.loadError" class="wiki-loading-state">
      <i class="fa-solid fa-triangle-exclamation" style="color:var(--accent);animation:none"></i>
      Falha ao carregar farm_stages.json
    </div>

    <template v-else-if="fo.loaded">
      <div class="fo-workbench">

        <!-- ─── Calibração ─── -->
        <div class="fo-console">
          <div class="fo-kicker">CALIBRAÇÃO</div>
          <h2>Modelo de Clear-Time</h2>

          <!-- Inputs -->
          <div class="fo-inputs">
            <label class="fo-field">
              <span>Nível do herói</span>
              <input
                class="fo-fi"
                type="number" min="1" max="999" placeholder="31"
                :value="fo.heroLevel"
                @input="fo.heroLevel = $event.target.value; fo.saveState()"
              />
            </label>
            <label class="fo-field">
              <span>Bônus EXP</span>
              <div class="fo-suffix">
                <input
                  class="fo-fi"
                  type="number" min="0" step="0.1" placeholder="0"
                  :value="fo.expBonus"
                  @input="fo.expBonus = $event.target.value; fo.saveState()"
                />
                <b>%</b>
              </div>
              <span
                v-if="fo.runeHintExp"
                class="fo-rune-hint"
                :style="{ opacity: fo.runeHintExp.applied ? '0.7' : '1' }"
                @click="fo.applyRuneBonus('exp')"
                title="Aplicar bônus das runas"
              >
                <i class="fa-duotone fa-solid fa-khanda"></i>
                {{ fo.runeHintExp.applied ? `inclui +${fo.runeHintExp.pct}% das runas` : `runas: +${fo.runeHintExp.pct}% · aplicar` }}
              </span>
            </label>
            <label class="fo-field">
              <span>Bônus Gold</span>
              <div class="fo-suffix">
                <input
                  class="fo-fi"
                  type="number" min="0" step="0.1" placeholder="0"
                  :value="fo.goldBonus"
                  @input="fo.goldBonus = $event.target.value; fo.saveState()"
                />
                <b>%</b>
              </div>
              <span
                v-if="fo.runeHintGold"
                class="fo-rune-hint"
                :style="{ opacity: fo.runeHintGold.applied ? '0.7' : '1' }"
                @click="fo.applyRuneBonus('gold')"
                title="Aplicar bônus das runas"
              >
                <i class="fa-duotone fa-solid fa-khanda"></i>
                {{ fo.runeHintGold.applied ? `inclui +${fo.runeHintGold.pct}% das runas` : `runas: +${fo.runeHintGold.pct}% · aplicar` }}
              </span>
            </label>
            <div class="fo-field">
              <span>Otimizar</span>
              <div class="fo-toggle">
                <button
                  class="fo-toggle-btn"
                  :class="{ active: fo.mode === 'exp' }"
                  @click="fo.mode = 'exp'; fo.saveState()"
                ><i class="fa-solid fa-star"></i> EXP</button>
                <button
                  class="fo-toggle-btn"
                  :class="{ active: fo.mode === 'gold' }"
                  @click="fo.mode = 'gold'; fo.saveState()"
                ><i class="fa-solid fa-coins"></i> Ouro</button>
              </div>
            </div>
          </div>

          <!-- PISO (fixed 1-1) -->
          <div class="fo-route-row">
            <div class="fo-route-chip on">PISO</div>
            <div class="fo-route-info">
              <b>1-1</b>
              <small v-if="fo.floorStage">
                {{ stageName(fo.floorStage) }} · {{ FO_DLABEL[fo.floorStage.difficulty] }} · Lv {{ fo.floorStage.level }}
              </small>
            </div>
            <div class="fo-time-wrap">
              <input
                class="fo-time-input"
                inputmode="decimal"
                placeholder="seg ou mm:ss"
                :value="fo.floorTime"
                @input="fo.floorTime = $event.target.value; fo.saveState()"
              />
              <span class="fo-time-hint">{{ farmTimeHint(fo.floorTime) }}</span>
            </div>
          </div>

          <!-- TETO (custom dropdown) -->
          <div class="fo-route-row">
            <div class="fo-route-chip on">TETO</div>
            <div class="fo-stepper">
              <button class="fo-step" :disabled="fo.ceilIdx <= 0" @click="fo.ceilingStep(-1)">‹</button>

              <!-- Custom dropdown -->
              <div class="fo-cdd" :class="{ open: fo.cddOpen }" v-click-outside="closeCdd">
                <button type="button" class="fo-cdd-trigger" @click="fo.cddToggle()">
                  <span
                    v-if="fo.ceilingStage"
                    class="fo-dpill"
                    :style="dpillStyle(fo.ceilingStage.difficulty)"
                  >{{ FO_DLABEL[fo.ceilingStage.difficulty] }}</span>
                  <span class="fo-cdd-label">
                    {{ fo.ceilingStage
                      ? `${fo.ceilingStage.label} ${stageName(fo.ceilingStage)} · Lv${fo.ceilingStage.level}`
                      : 'Selecione o teto' }}
                  </span>
                  <span class="fo-cdd-caret">▼</span>
                </button>
                <div v-if="fo.cddOpen" class="fo-cdd-panel" @click.stop>
                  <input
                    type="text"
                    class="fo-cdd-search"
                    placeholder="Buscar stage..."
                    :value="fo.cddSearch"
                    @input="fo.cddSearch = $event.target.value"
                    @click.stop
                  />
                  <!-- Diff filter pills -->
                  <div class="fo-cdd-filters">
                    <button
                      v-for="[v, label] in cddFilterOpts"
                      :key="v"
                      type="button"
                      class="fo-cdd-fbtn"
                      :class="{ on: fo.cddDiffFilter === v }"
                      :style="fo.cddDiffFilter === v && v !== 'ALL' ? dpillStyle(v) : fo.cddDiffFilter === v ? 'background:var(--primary);color:#04221a;border-color:var(--primary)' : ''"
                      @click.stop="fo.cddDiffFilter = v"
                    >{{ label }}</button>
                  </div>
                  <div class="fo-cdd-list">
                    <div v-if="!fo.cddFiltered.length" class="fo-cdd-empty">Nenhum stage encontrado</div>
                    <div
                      v-for="s in fo.cddFiltered"
                      :key="s.key"
                      class="fo-cdd-opt"
                      :class="{ sel: s.key === fo.ceilingKey }"
                      @click="fo.cddSelect(s.key)"
                    >
                      <span class="fo-dpill" :style="dpillStyle(s.difficulty)">{{ FO_DLABEL[s.difficulty] }}</span>
                      <span class="fo-cdd-oname">{{ s.label }} {{ stageName(s) }}</span>
                      <span class="fo-cdd-olv">Lv{{ s.level }}</span>
                    </div>
                  </div>
                </div>
              </div>

              <button class="fo-step" :disabled="fo.ceilIdx >= fo.stages.length - 1" @click="fo.ceilingStep(1)">›</button>
            </div>
            <div class="fo-time-wrap">
              <input
                class="fo-time-input"
                inputmode="decimal"
                placeholder="seg ou mm:ss"
                :value="fo.ceilingTime"
                @input="fo.ceilingTime = $event.target.value; fo.saveState()"
              />
              <span class="fo-time-hint">{{ farmTimeHint(fo.ceilingTime) }}</span>
            </div>
          </div>

          <!-- Extras -->
          <div v-for="key in fo.extraKeys" :key="key" class="fo-extra-row">
            <div class="fo-extra-chip">EXTRA</div>
            <div class="fo-extra-info">
              <template v-if="fo.stages.find(s => s.key === key)">
                {{ fo.stages.find(s => s.key === key).label }}
                {{ stageName(fo.stages.find(s => s.key === key)) }} ·
                {{ FO_DLABEL[fo.stages.find(s => s.key === key).difficulty] }}
                Lv{{ fo.stages.find(s => s.key === key).level }}
              </template>
            </div>
            <div class="fo-time-wrap">
              <input
                class="fo-time-input"
                inputmode="decimal"
                :value="fo.extras[key] || ''"
                placeholder="seg ou mm:ss"
                @input="fo.setExtraTime(key, $event.target.value)"
              />
              <span class="fo-time-hint">{{ farmTimeHint(fo.extras[key] || '') }}</span>
            </div>
            <button class="fo-extra-remove" @click="fo.removeExtra(key)" title="Remover">×</button>
          </div>

          <!-- Add extra / clear -->
          <div class="fo-add-row">
            <select class="fo-extra-sel" @change="fo.addExtra(parseInt($event.target.value)); $event.target.value = ''">
              <option value="">+ Adicionar stage extra</option>
              <option v-for="s in fo.availableExtras" :key="s.key" :value="s.key">
                {{ s.label }} | {{ stageName(s) }} — {{ FO_DLABEL[s.difficulty] }} Lv{{ s.level }}
              </option>
            </select>
            <button class="fo-btn-sm ghost" @click="fo.clearTimes()">Limpar tempos</button>
          </div>

          <p class="fo-note">Adicione 2 tempos para desbloquear o ranking personalizado. Timers extras são opcionais.</p>
        </div>

        <!-- ─── Output ─── -->
        <div class="fo-output-col">
          <!-- Awaiting calibration -->
          <div v-if="!fo.hasCalib" class="fo-awaiting">
            <i class="fa-solid fa-stopwatch fa-2x"></i>
            <p>Adicione os tempos do Piso e Teto para ver o ranking personalizado</p>
          </div>

          <!-- Best route card -->
          <template v-else>
            <div class="fo-best-kicker">MELHOR ROTA</div>
            <div class="fo-best-name">
              <b>{{ fo.results[0].stage.label }}</b>
              {{ stageName(fo.results[0].stage) }}
              <small>{{ FO_DLABEL[fo.results[0].stage.difficulty] }} · Lv {{ fo.results[0].stage.level }} · ~{{ farmFmtTime(fo.results[0].time) }}/clear</small>
            </div>
            <div class="fo-best-main">
              <div class="fo-best-score">{{ farmFmtNum(fo.results[0].score) }}</div>
              <div class="fo-best-metric">{{ fo.mode === 'gold' ? 'Ouro/hora' : 'EXP/hora' }}</div>
            </div>
            <div class="fo-best-stats">
              <div><span>DPS estimado</span><b>{{ farmFmtInt(fo.model.dps) }}</b></div>
              <div><span>Wave tax</span><b>{{ fo.model.waveSec.toFixed(1) }}s</b></div>
              <div><span>Fit</span><b>{{ fo.model.conf }} ±{{ fo.model.errPct }}%</b></div>
              <div><span>Ceiling gain</span><b>{{ ceilingGain }}</b></div>
            </div>

            <!-- EXP kept grid -->
            <div v-if="expKeptCells.length" class="fo-exp-kept">
              <div class="fo-exp-kept-label">EXP mantida por nível · Lv {{ fo.heroLevel }}</div>
              <div class="fo-exp-kept-grid">
                <div
                  v-for="c in expKeptCells"
                  :key="c.lv"
                  class="fo-kept-cell"
                  :class="c.cls"
                >Lv{{ c.lv }}{{ c.isCur ? '★' : '' }}<br><b>{{ c.pct }}%</b></div>
              </div>
            </div>

            <!-- Rune flat bonus badge -->
            <div v-if="fo.runeFlatBadge" class="fo-rune-gold-badge">
              <i class="fa-duotone fa-solid fa-khanda" style="font-size:13px"></i>
              <span>Bônus de runas incluído: {{ fo.runeFlatBadge }}</span>
            </div>
          </template>
        </div>
      </div>

      <!-- ─── Filters ─── -->
      <div class="fo-filters">
        <div class="fo-filter-row">
          <span>Dificuldade</span>
          <button
            v-for="[v, label] in diffFilterOpts"
            :key="v"
            class="fo-filter"
            :class="{ on: fo.diffFilter === v }"
            @click="fo.diffFilter = v; fo.saveState()"
          >{{ label }}</button>
        </div>
        <div class="fo-filter-row">
          <span>Ato</span>
          <button
            v-for="[v, label] in actFilterOpts"
            :key="v"
            class="fo-filter"
            :class="{ on: fo.actFilter === v }"
            @click="fo.actFilter = v; fo.saveState()"
          >{{ label }}</button>
        </div>
      </div>

      <!-- ─── Table ─── -->
      <div class="fo-table-wrap">
        <table class="fo-table">
          <thead>
            <!-- calibrated headers -->
            <tr v-if="fo.hasCalib">
              <th>#</th><th>Stage</th>
              <th class="r">Nível</th><th class="r">Tempo</th>
              <th class="r">EXP/hora</th><th class="r">Ouro/hora</th>
              <th class="r">EXP%</th><th class="r">Score</th>
            </tr>
            <!-- raw headers -->
            <tr v-else>
              <th>#</th><th>Stage</th>
              <th class="r">Nível</th><th class="r">Waves</th>
              <th class="r">HP total</th><th class="r">EXP/clear</th>
              <th class="r">Ouro/clear</th><th class="r">EXP/HP</th>
            </tr>
          </thead>
          <tbody>
            <!-- no results -->
            <tr v-if="fo.hasCalib && !fo.filteredResults.length">
              <td colspan="8" class="fo-no-calib">Nenhum stage com esses filtros</td>
            </tr>
            <tr v-else-if="!fo.hasCalib && !fo.rawFiltered.length">
              <td colspan="8" class="fo-no-calib">Nenhum stage com esses filtros</td>
            </tr>

            <!-- calibrated rows -->
            <template v-if="fo.hasCalib">
              <tr
                v-for="(r, i) in fo.filteredResults"
                :key="r.stage.key"
                :class="{ 'fo-row-best': i === 0 && fo.filteredResults[0] === fo.results[0] }"
              >
                <td class="fo-td-rank r">{{ i + 1 }}</td>
                <td class="fo-td-stage">
                  <span class="fo-diff-dot" :style="{ background: FO_DCOLOR[r.stage.difficulty] }"></span>
                  <b>{{ r.stage.label }}</b>
                  <span class="fo-sname">{{ stageName(r.stage) }}</span>
                  <span class="fo-sdiff" :style="{ color: FO_DCOLOR[r.stage.difficulty] }">{{ FO_DLABEL[r.stage.difficulty] }}</span>
                </td>
                <td class="fo-td-num r">{{ r.stage.level }}</td>
                <td class="fo-td-time r" :style="{ color: r.measured ? 'var(--primary)' : 'inherit' }">{{ farmFmtTime(r.time) }}</td>
                <td class="fo-td-exp r">{{ farmFmtNum(r.expH) }}</td>
                <td class="fo-td-gold r">{{ farmFmtNum(r.goldH) }}</td>
                <td class="fo-td-pct r" :style="{ color: r.expMult < 0.5 ? 'var(--accent)' : r.expMult < 0.999 ? 'var(--cooldown)' : 'var(--primary)' }">{{ Math.round(r.expMult * 100) }}%</td>
                <td class="r">
                  <div class="fo-scorebar">
                    <div class="fo-scorebar-track">
                      <div class="fo-scorebar-fill" :style="{ width: scoreBarWidth(r) + '%' }"></div>
                    </div>
                    <span class="fo-scorebar-val">{{ farmFmtNum(r.score) }}</span>
                  </div>
                </td>
              </tr>
            </template>

            <!-- raw rows -->
            <template v-else>
              <tr v-for="(s, i) in fo.rawFiltered" :key="s.key">
                <td class="fo-td-rank r">{{ i + 1 }}</td>
                <td class="fo-td-stage">
                  <span class="fo-diff-dot" :style="{ background: FO_DCOLOR[s.difficulty] }"></span>
                  <b>{{ s.label }}</b>
                  <span class="fo-sname">{{ stageName(s) }}</span>
                  <span class="fo-sdiff" :style="{ color: FO_DCOLOR[s.difficulty] }">{{ FO_DLABEL[s.difficulty] }}</span>
                </td>
                <td class="fo-td-num r">{{ s.level }}</td>
                <td class="fo-td-num r">{{ s.waves }}</td>
                <td class="fo-td-num r">{{ farmFmtNum(s.totalHP) }}</td>
                <td class="fo-td-exp r">{{ farmFmtInt(s.expectedEXP) }}</td>
                <td class="fo-td-gold r">{{ farmFmtInt(s.expectedGold) }}</td>
                <td class="fo-td-pct r" style="color:var(--primary)">{{ s.expPerHP?.toFixed(4) ?? '-' }}</td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
      <p class="fo-table-note">Stages de boss de ato excluídos. HP, EXP e Ouro dataminados do jogo.</p>
    </template>

  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted } from 'vue'
import { useFarmingStore, FO_DLABEL, FO_DCOLOR, farmFmtTime, farmFmtNum, farmFmtInt, farmTimeHint, farmExpMult } from '@/stores/farming.js'

const fo = useFarmingStore()

onMounted(() => fo.load())

// Close CDD on outside click
function closeCdd() { fo.cddOpen = false }

// v-click-outside directive (inline)
const vClickOutside = {
  mounted(el, binding) {
    el._clickOutside = e => { if (!el.contains(e.target)) binding.value(e) }
    document.addEventListener('click', el._clickOutside)
  },
  unmounted(el) {
    document.removeEventListener('click', el._clickOutside)
  },
}

function stageName(s) {
  return s?.name?.['pt-BR'] || s?.name?.['en-US'] || ''
}

function dpillStyle(diff) {
  const c = FO_DCOLOR[diff] || 'var(--text-muted)'
  return `background:${c}22;color:${c};border:1px solid ${c}55;`
}

const cddFilterOpts = [
  ['ALL', 'Todos'],
  ...['NORMAL', 'NIGHTMARE', 'HELL', 'TORMENT'].map(d => [d, FO_DLABEL[d]]),
]

const diffFilterOpts = [
  ['ALL', 'Todos'],
  ['NORMAL', 'Normal'],
  ['NIGHTMARE', 'Nightmare'],
  ['HELL', 'Hell'],
  ['TORMENT', 'Torment'],
]

const actFilterOpts = [
  [0, 'Todos'],
  [1, 'Ato 1'],
  [2, 'Ato 2'],
  [3, 'Ato 3'],
]

const ceilingGain = computed(() => {
  const res = fo.results
  if (!res.length || !fo.ceilingStage) return '-'
  const ceilR = res.find(r => r.stage.key === fo.ceilingKey)
  if (!ceilR || ceilR.score <= 0) return '-'
  const g = (res[0].score / ceilR.score - 1) * 100
  return g > 1 ? `+${Math.round(g)}%` : 'já no teto'
})

const expKeptCells = computed(() => {
  const heroLv = parseInt(fo.heroLevel)
  if (!isFinite(heroLv) || heroLv <= 0) return []
  return [-16, -12, -8, -5, -3, 0, 4, 10]
    .map(o => heroLv + o)
    .filter(l => l >= 1)
    .map(lv => {
      const pct = Math.round(farmExpMult(heroLv, lv) * 100)
      const isCur = lv === heroLv
      const cls = isCur ? 'cur' : pct >= 99 ? 'ok' : pct >= 50 ? 'mid' : 'bad'
      return { lv, pct, isCur, cls }
    })
})

function scoreBarWidth(r) {
  const best = fo.results[0]
  return best?.score ? Math.max(2, r.score / best.score * 100) : 0
}
</script>

<style scoped>
.fo-rune-gold-badge {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
  padding: 7px 10px;
  background: rgba(240,165,0,.08);
  border: 1px solid rgba(240,165,0,.25);
  border-radius: 6px;
  font-size: 11px;
  color: #f0a500;
}
</style>
