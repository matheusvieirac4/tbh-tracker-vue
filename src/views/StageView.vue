<template>
  <div class="stage-view">

    <!-- ── Tela de instrução (sem dados ainda) ───────────────────────── -->
    <div v-if="!stage.connected" class="onboarding">
      <div class="onboarding-card">
        <div class="onboarding-icon"><i class="fa-solid fa-shield-halved"></i></div>
        <h2>Rastreamento em Tempo Real</h2>
        <p class="onboarding-lead">
          Acompanhe seus stages, DPS, baús e histórico de runs diretamente no site —
          atualizado automaticamente enquanto você joga.
        </p>
        <ul class="onboarding-features">
          <li><i class="fa-solid fa-check"></i> Stage atual com progresso de mobs e DPS ao vivo</li>
          <li><i class="fa-solid fa-check"></i> Histórico de runs com heróis, dano e resultado</li>
          <li><i class="fa-solid fa-check"></i> Baús detectados automaticamente no Farm Tracker</li>
        </ul>
        <p class="onboarding-note">
          Para funcionar, é necessário rodar o <strong>TBHTracker.exe</strong> em segundo plano
          enquanto joga. O arquivo já vem configurado com sua conta — basta baixar e abrir.
        </p>
        <button class="btn-download" @click="downloadExe" :disabled="downloading">
          <i class="fa-solid" :class="downloading ? 'fa-spinner fa-spin' : 'fa-download'"></i>
          {{ downloading ? 'Preparando...' : 'Baixar TBHTracker.exe' }}
        </button>
        <p class="onboarding-hint">
          Já baixou? Abra o TBHTracker.exe, entre no jogo e esta tela será substituída automaticamente.
        </p>
      </div>
    </div>

    <!-- ── Stage Atual ────────────────────────────────────────────────── -->
    <template v-else>
    <section class="current-section">
      <div class="section-header">
        <h2>Stage Atual</h2>
        <span class="status-dot" :class="{ active: stage.connected, spin: spinning }" />
      </div>

      <div v-if="stage.current" class="current-card">
        <!-- Linha 1: label + badge + tempo -->
        <div class="card-top">
          <div class="stage-label">{{ stage.current.label || `Stage ${stage.current.stageKey}` }}</div>
          <span class="badge" :class="`diff-${stage.current.difficulty ?? 0}`">
            {{ stage.current.diffName || '—' }}
          </span>
        </div>

        <!-- Barra de progresso de mobs -->
        <div class="progress-wrap">
          <div class="progress-bar" :style="{ width: mobProgress + '%' }" />
          <span class="progress-label">
            {{ stage.current.mobsKilled ?? 0 }} / {{ stage.current.totalMobs ?? '?' }} mobs
          </span>
        </div>

        <!-- Métricas em grid -->
        <div class="metrics-grid">
          <div class="metric">
            <span class="metric-label">DPS</span>
            <span class="metric-value">{{ fmtNum(stage.current.dps) }}</span>
          </div>
          <div class="metric">
            <span class="metric-label">Dano Total</span>
            <span class="metric-value">{{ fmtNum(stage.current.totalDmg) }}</span>
          </div>
          <div class="metric" v-if="stage.current.goldTotal != null">
            <span class="metric-label">Ouro/s</span>
            <span class="metric-value gold">{{ fmtNum(stage.current.goldPerSec) }}</span>
          </div>
          <div class="metric" v-if="stage.current.goldTotal != null">
            <span class="metric-label">Ouro Total</span>
            <span class="metric-value gold">{{ fmtNum(stage.current.goldTotal) }}</span>
          </div>
          <div class="metric">
            <span class="metric-label">Tempo</span>
            <span class="metric-value">{{ elapsed }}</span>
          </div>
        </div>
      </div>

      <div v-else class="empty-card">
        <i class="fa-solid fa-satellite-dish" />
        <span>Aguardando companion...</span>
      </div>
    </section>

    <!-- ── Histórico ──────────────────────────────────────────────────── -->
    <section class="history-section">
      <h2>Histórico de Stages</h2>

      <div v-if="stage.history.length === 0" class="empty-card">
        <i class="fa-solid fa-clock-rotate-left" />
        <span>Nenhum stage concluído ainda.</span>
      </div>

      <table v-else class="history-table">
        <thead>
          <tr>
            <th>Stage</th>
            <th>Dif.</th>
            <th>Resultado</th>
            <th>Heróis</th>
            <th>Baú</th>
            <th>Dano Total</th>
            <th>Duração</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in page" :key="s._key">
            <td class="col-label">{{ s.label || `Stage ${s.stageKey}` }}</td>
            <td><span class="badge sm" :class="`diff-${s.difficulty ?? 0}`">{{ s.diffName || '—' }}</span></td>
            <td class="col-center">
              <span class="outcome-badge" :class="s.outcome || 'unknown'">
                {{ outcomeLabel(s.outcome) }}
              </span>
            </td>
            <td class="col-heroes">
              <span v-if="!s.heroes || s.heroes.length === 0" class="hero-none">—</span>
              <span v-else v-for="cls in s.heroes" :key="cls" class="hero-chip-sm">{{ cls }}</span>
            </td>
            <td class="col-center col-boxes">
              <span v-if="!s.boxes || s.boxes.length === 0" class="box-none">—</span>
              <span v-else v-for="b in s.boxes" :key="b" class="box-chip" :class="`box-${b}`" :title="b">
                {{ boxIcon(b) }}
              </span>
            </td>
            <td class="col-center">{{ fmtNum(s.totalDmg) }}</td>
            <td class="col-center">{{ fmtDuration(s.duration) }}</td>
          </tr>
        </tbody>
      </table>

      <div v-if="totalPages > 1" class="pagination">
        <button :disabled="currentPage <= 1" @click="currentPage--">‹</button>
        <span>{{ currentPage }} / {{ totalPages }}</span>
        <button :disabled="currentPage >= totalPages" @click="currentPage++">›</button>
      </div>
    </section>

    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useStageStore } from '@/stores/stage.js'
import { useAuthStore }  from '@/stores/auth.js'
import { useFirebase }   from '@/composables/useFirebase.js'

const stage = useStageStore()
const auth  = useAuthStore()
const { db } = useFirebase()

const downloading = ref(false)

async function downloadExe() {
  const user = auth.currentUser
  if (!user || downloading.value) return
  downloading.value = true
  try {
    const dbUrl = db.app.options.databaseURL || ''
    const res   = await fetch('/TBHTracker.exe')
    if (!res.ok) throw new Error('Arquivo não encontrado no servidor')
    const exeBuf = await res.arrayBuffer()

    // Anexa config JSON no final do exe (fora do payload comprimido)
    const apiKey  = import.meta.env.VITE_FIREBASE_API_KEY || ''
    const cfg     = JSON.stringify({ uid: user.uid, db_url: dbUrl, api_key: apiKey })
    const enc     = new TextEncoder()
    const start   = enc.encode('\x00TBHCFGSTART\x00')
    const end     = enc.encode('\x00TBHCFGEND\x00')
    const cfgBytes = enc.encode(cfg)

    const blob = new Blob([exeBuf, start, cfgBytes, end], { type: 'application/octet-stream' })
    const a    = document.createElement('a')
    a.href     = URL.createObjectURL(blob)
    a.download = 'TBHTracker.exe'
    a.click()
    URL.revokeObjectURL(a.href)
  } catch (e) {
    alert('Erro ao baixar: ' + e.message)
  } finally {
    downloading.value = false
  }
}

const spinning    = ref(false)
const currentPage = ref(1)
const PAGE_SIZE   = 50
const now         = ref(Date.now())

// Bolinha gira a cada 4s
let spinTimer  = null
let clockTimer = null

function pulse() {
  spinning.value = true
  setTimeout(() => { spinning.value = false }, 600)
}

onMounted(() => {
  const user = auth.currentUser
  if (user) stage.startListening(user.uid)
  pulse()
  spinTimer  = setInterval(pulse, 4000)
  clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
})

onUnmounted(() => {
  clearInterval(spinTimer)
  clearInterval(clockTimer)
  stage.stopListening()
})

// Progresso de mobs
const mobProgress = computed(() => {
  const c = stage.current
  if (!c || !c.totalMobs) return 0
  const killed = c.mobsKilled ?? 0
  return Math.min(100, Math.round((killed / c.totalMobs) * 100))
})

// Tempo decorrido no stage atual
const elapsed = computed(() => {
  const c = stage.current
  if (!c?.startTs) return '—'
  const ms = now.value - c.startTs
  return fmtDuration(ms)
})

// Paginação
const totalPages = computed(() => Math.max(1, Math.ceil(stage.history.length / PAGE_SIZE)))
const page = computed(() => {
  const start = (currentPage.value - 1) * PAGE_SIZE
  return stage.history.slice(start, start + PAGE_SIZE)
})

function fmtNum(n) {
  if (n == null || n === 0) return '0'
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(2) + 'B'
  if (n >= 1_000_000)     return (n / 1_000_000).toFixed(2) + 'M'
  if (n >= 1_000)         return (n / 1_000).toFixed(1) + 'K'
  return String(Math.round(n))
}

function outcomeLabel(o) {
  if (o === 'success')   return 'Sucesso'
  if (o === 'fail')      return 'Falhou'
  if (o === 'abandoned') return 'Abandonado'
  return '—'
}

function boxIcon(b) {
  if (b === 'actboss') return '★'
  if (b === 'boss')    return '◆'
  return '□'
}

function fmtDuration(ms) {
  if (!ms) return '—'
  const s   = Math.floor(ms / 1000)
  const m   = Math.floor(s / 60)
  const rem = s % 60
  return m > 0 ? `${m}m ${rem}s` : `${rem}s`
}
</script>

<style scoped>
.stage-view {
  padding: 1rem;
  max-width: 800px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 2rem;
}

/* ── onboarding ── */
.onboarding {
  display: flex;
  justify-content: center;
  padding: 2rem 1rem;
}
.onboarding-card {
  background: var(--color-surface, #1e293b);
  border: 1px solid var(--color-border, #334155);
  border-radius: 14px;
  padding: 2.5rem 2rem;
  max-width: 520px;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1rem;
}
.onboarding-icon {
  font-size: 2.5rem;
  color: #3b82f6;
}
.onboarding-card h2 {
  font-size: 1.3rem;
  font-weight: 700;
  margin: 0;
  color: var(--color-text, #e2e8f0);
}
.onboarding-lead {
  color: var(--color-text-muted, #94a3b8);
  font-size: 0.95rem;
  line-height: 1.6;
  margin: 0;
}
.onboarding-features {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  text-align: left;
  width: 100%;
}
.onboarding-features li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.875rem;
  color: var(--color-text, #e2e8f0);
}
.onboarding-features li i { color: #22c55e; }
.onboarding-note {
  background: var(--color-bg, #0f172a);
  border: 1px solid var(--color-border, #334155);
  border-radius: 8px;
  padding: 0.75rem 1rem;
  font-size: 0.85rem;
  color: var(--color-text-muted, #94a3b8);
  line-height: 1.6;
  margin: 0;
  width: 100%;
  box-sizing: border-box;
}
.onboarding-note strong { color: var(--color-text, #e2e8f0); }
.btn-download {
  background: #3b82f6;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 0.75rem 1.75rem;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  transition: background 0.2s;
}
.btn-download:hover { background: #2563eb; }
.onboarding-hint {
  font-size: 0.78rem;
  color: var(--color-text-muted, #64748b);
  margin: 0;
}

/* ── cabeçalhos ── */
.section-header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.75rem;
}
h2 {
  margin: 0 0 0.75rem;
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-text, #e2e8f0);
}
.section-header h2 { margin-bottom: 0; }

/* ── bolinha ── */
.status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #475569;
  transition: background 0.3s;
  flex-shrink: 0;
}
.status-dot.active { background: #22c55e; }
.status-dot.spin   { animation: spin-dot 0.6s linear; }
@keyframes spin-dot {
  0%   { transform: rotate(0deg) scale(1.4); }
  100% { transform: rotate(360deg) scale(1); }
}

/* ── card atual ── */
.current-card, .empty-card {
  background: var(--color-surface, #1e293b);
  border: 1px solid var(--color-border, #334155);
  border-radius: 10px;
  padding: 1.25rem 1.5rem;
}
.empty-card {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  color: var(--color-text-muted, #64748b);
}

.card-top {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  margin-bottom: 0.75rem;
  flex-wrap: wrap;
}
.stage-label {
  font-size: 1.35rem;
  font-weight: 700;
  color: var(--color-text, #e2e8f0);
}

/* ── badges ── */
.badge {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 4px;
}
.badge.sm { font-size: 0.7rem; padding: 2px 6px; }
.diff-0 { background: #166534; color: #bbf7d0; }
.diff-1 { background: #78350f; color: #fde68a; }
.diff-2 { background: #7f1d1d; color: #fca5a5; }
.diff-3 { background: #4c1d95; color: #ddd6fe; }

/* ── barra de progresso ── */
.progress-wrap {
  background: var(--color-border, #334155);
  border-radius: 6px;
  height: 22px;
  position: relative;
  margin-bottom: 1rem;
  overflow: hidden;
}
.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #3b82f6, #06b6d4);
  transition: width 0.5s ease;
  border-radius: 6px;
}
.progress-label {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.78rem;
  font-weight: 600;
  color: #fff;
  text-shadow: 0 1px 2px rgba(0,0,0,.5);
}

/* ── grid de métricas ── */
.metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 0.6rem;
  margin-bottom: 0.75rem;
}
.metric {
  background: var(--color-bg, #0f172a);
  border: 1px solid var(--color-border, #334155);
  border-radius: 8px;
  padding: 0.5rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.metric-label {
  font-size: 0.7rem;
  color: var(--color-text-muted, #94a3b8);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.metric-value {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text, #e2e8f0);
}
.metric-value.gold { color: #f59e0b; }

/* ── heróis ── */
.heroes-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  font-size: 0.8rem;
  color: var(--color-text-muted, #94a3b8);
}
.hero-chip {
  background: var(--color-border, #334155);
  border-radius: 4px;
  padding: 2px 8px;
  font-weight: 600;
  color: var(--color-text, #e2e8f0);
  font-size: 0.75rem;
}

/* ── tabela histórico ── */
.history-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
}
.history-table th {
  text-align: left;
  padding: 0.4rem 0.6rem;
  color: var(--color-text-muted, #94a3b8);
  border-bottom: 1px solid var(--color-border, #334155);
  font-weight: 500;
}
.history-table td {
  padding: 0.5rem 0.6rem;
  border-bottom: 1px solid var(--color-border-subtle, #1e293b);
  color: var(--color-text, #e2e8f0);
}
.history-table tbody tr:hover {
  background: var(--color-surface, #1e293b);
}
.col-center { text-align: center; }
.col-label  { font-weight: 500; }
.outcome-badge {
  font-size: 0.7rem;
  font-weight: 600;
  padding: 2px 6px;
  border-radius: 4px;
  display: inline-block;
}
.outcome-badge.success   { background: #166534; color: #bbf7d0; }
.outcome-badge.fail      { background: #7f1d1d; color: #fca5a5; }
.outcome-badge.abandoned { background: #374151; color: #9ca3af; }
.outcome-badge.unknown   { background: #374151; color: #9ca3af; }

/* ── heróis no histórico ── */
.col-heroes { white-space: nowrap; }
.hero-none  { color: var(--color-text-muted, #64748b); }
.hero-chip-sm {
  display: inline-block;
  font-size: 0.68rem;
  font-weight: 600;
  padding: 1px 5px;
  border-radius: 3px;
  margin: 0 1px;
  background: var(--color-border, #334155);
  color: var(--color-text, #e2e8f0);
}

/* ── baús ── */
.col-boxes { white-space: nowrap; }
.box-none  { color: var(--color-text-muted, #64748b); }
.box-chip  {
  display: inline-block;
  font-size: 0.85rem;
  margin: 0 1px;
  cursor: default;
}
.box-chip.box-mob     { color: #a16207; }
.box-chip.box-boss    { color: #3b82f6; }
.box-chip.box-actboss { color: #ef4444; }

/* ── paginação ── */
.pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  margin-top: 1rem;
  color: var(--color-text-muted, #94a3b8);
  font-size: 0.875rem;
}
.pagination button {
  background: var(--color-surface, #1e293b);
  border: 1px solid var(--color-border, #334155);
  color: var(--color-text, #e2e8f0);
  padding: 4px 12px;
  border-radius: 6px;
  cursor: pointer;
}
.pagination button:disabled { opacity: 0.4; cursor: default; }
</style>
