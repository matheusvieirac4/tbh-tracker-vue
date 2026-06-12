<template>
  <div class="tab-panel active">

    <!-- Profile header (from save or cloud) -->
    <div v-if="live.profile" class="prof-header">
      <div class="prof-id">
        <div class="prof-avatar"><i class="fa-duotone fa-solid fa-user-astronaut"></i></div>
        <div class="prof-id-text">
          <input
            class="prof-name"
            :value="profName"
            maxlength="24"
            title="Clique para editar o nome"
            @change="saveProfName($event.target.value)"
          />
          <div class="prof-meta">{{ profMeta }}</div>
        </div>
      </div>
      <div class="prof-gear">
        <div class="prof-gear-label">Valor do gear</div>
        <div class="prof-gear-val">
          {{ live.invCents != null
            ? (live.invCents > 0 ? 'R$ ' + fmtBrl(live.invCents) : '—')
            : 'calculando…' }}
        </div>
        <div class="prof-gear-sub">
          {{ live.invCount != null ? `${live.invPriced}/${live.invCount} precificados` : '' }}
        </div>
      </div>
    </div>

    <!-- Power stats grid -->
    <div v-if="live.profile?.stats" class="prof-power">
      <div class="prof-kicker">Power</div>
      <div class="prof-power-grid">
        <div class="prof-stat"><div class="prof-stat-label"><i class="fa-duotone fa-solid fa-mountain-sun"></i> Maior estágio</div><div class="prof-stat-val">{{ profDecodeStage(live.profile.stats.maxStageKey) }}</div></div>
        <div class="prof-stat"><div class="prof-stat-label"><i class="fa-duotone fa-solid fa-burst"></i> Dano total</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.totalDamage) }}</div></div>
        <div class="prof-stat"><div class="prof-stat-label"><i class="fa-duotone fa-solid fa-star"></i> XP total</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.xpGained) }}</div></div>
        <div class="prof-stat"><div class="prof-stat-label"><i class="fa-duotone fa-solid fa-coins"></i> Ouro atual</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.gold) }}</div></div>
        <div class="prof-stat exp"><div class="prof-stat-label"><i class="fa-duotone fa-solid fa-skull"></i> Mobs mortos</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.mobsKilled) }}</div></div>
        <div class="prof-stat exp"><div class="prof-stat-label"><i class="fa-duotone fa-solid fa-flag-checkered"></i> Runs / clears</div><div class="prof-stat-val">{{ live.liveFmtBig(live.profile.stats.runs) }}</div></div>
        <div class="prof-exp-note" style="grid-column:1/-1">* valor experimental — agregado ainda não 100% confirmado contra a tela do jogo.</div>
      </div>
    </div>

    <!-- Party -->
    <div v-if="live.profile?.party?.length" class="prof-classes">
      <div class="prof-kicker">Party</div>
      <div class="prof-class-row">
        <div v-for="p in live.profile.party" :key="p.key" class="prof-class">
          <div class="prof-class-top">
            <div class="prof-class-badge">
              <img v-if="PROF_CLASS_GIF[p.cls]" :src="`/assets/${PROF_CLASS_GIF[p.cls]}`" :alt="p.cls" />
              <i v-else class="fa-duotone fa-solid fa-user-shield"></i>
            </div>
            <div>
              <div class="prof-class-name">{{ p.name }}</div>
              <div class="prof-class-lv">{{ p.cls }} · Nível {{ p.level }}</div>
            </div>
          </div>
          <div class="prof-class-skills">
            <span v-if="p.skills?.length" v-for="sk in p.skills" :key="sk" class="prof-skill-chip">{{ sk }}</span>
            <span v-else class="prof-class-lv">sem skills equipadas</span>
          </div>
        </div>
      </div>
      <div class="prof-actions">
        <span v-if="!live.connected" class="prof-actions-hint"><i class="fa-solid fa-circle-info"></i> Conecte seu save local para acessar o inventário e runas</span>
      </div>
    </div>

    <!-- Unsupported notice (mobile / Firefox / Safari) -->
    <div v-if="!live.fssSupported" class="live-unsupported">
      <i class="fa-solid fa-circle-info"></i>
      <div>
        <b>Este aparelho é só pra visualizar.</b>
        A conexão do save ao vivo só funciona no <b>Chrome ou Edge do computador</b> (onde o jogo roda). Aqui você só precisa <b>entrar com sua conta</b> acima para <b>ver ao vivo</b> o que o seu PC está publicando — não é preciso enviar nenhum arquivo.
      </div>
    </div>

    <!-- Connect bar -->
    <div class="live-connect-bar">
      <button v-if="live.fssSupported" class="live-btn primary" @click="live.connect()">
        <i class="fa-solid fa-link"></i>
        {{ live.connected ? 'Conectado' : 'Conectar save ao vivo' }}
      </button>
      <label class="live-btn ghost" title="Carregar um arquivo .es3 manualmente (sem tempo real)">
        <i class="fa-solid fa-upload"></i> Enviar .es3
        <input type="file" accept=".es3" style="display:none" @change="onFileInput" />
      </label>
      <div class="live-status">
        <span class="live-dot" :class="live.statusKind"></span>
        {{ live.statusText }}
      </div>
      <button v-if="live.connected" class="live-btn ghost" style="margin-left:auto" @click="live.disconnect()">
        <i class="fa-solid fa-plug-circle-xmark"></i> Desconectar
      </button>
    </div>

    <!-- Live dashboard -->
    <div v-if="live.connected" class="live-dash">
      <div class="live-cards">
        <div class="live-card xp">
          <div class="live-card-label"><i class="fa-duotone fa-solid fa-star"></i> XP / hora</div>
          <div class="live-card-val">{{ live.xpH != null ? live.liveFmtBig(live.xpH) : '—' }}</div>
          <div class="live-card-sub">{{ live.xpTs ? 'última: ' + new Date(live.xpTs).toLocaleTimeString('pt-BR') : 'aguardando mudança…' }}</div>
        </div>
        <div class="live-card gold">
          <div class="live-card-label"><i class="fa-duotone fa-solid fa-coins"></i> Ouro / hora</div>
          <div class="live-card-val">{{ live.goldH != null ? live.liveFmtBig(live.goldH) : '—' }}</div>
          <div class="live-card-sub">{{ live.goldTs ? 'última: ' + new Date(live.goldTs).toLocaleTimeString('pt-BR') : 'aguardando mudança…' }}</div>
        </div>
      </div>

      <div class="live-session">
        <div class="live-kicker">Sessão atual</div>
        <div class="live-session-grid">
          <div><span>Tempo</span><b>{{ sessionDurDisplay }}</b></div>
          <div><span>XP ganho</span><b>{{ live.liveFmtBig(live.session.xp) }}</b></div>
          <div><span>Ouro ganho</span><b>{{ live.liveFmtBig(live.session.gold) }}</b></div>
          <div><span>Atualizações</span><b>{{ live.session.ticks }}</b></div>
        </div>
        <button class="live-btn ghost sm" @click="live.resetSession()">
          <i class="fa-solid fa-rotate-left"></i> Zerar sessão
        </button>
      </div>

      <div class="live-extra">
        <div class="live-inv">
          <div class="live-kicker"><i class="fa-brands fa-steam"></i> Valor do inventário</div>
          <div class="live-inv-val">
            {{ live.invCents != null ? (live.invCents > 0 ? 'R$ ' + fmtBrl(live.invCents) : '—') : '—' }}
          </div>
          <div class="live-inv-sub">{{ live.invCount != null ? `${live.invPriced}/${live.invCount} itens precificados` : '' }}</div>
        </div>
        <div class="live-map">
          <div class="live-kicker"><i class="fa-duotone fa-solid fa-map-location-dot"></i> Estágio atual</div>
          <div class="live-map-val">{{ live.stage }}</div>
          <div class="live-inv-sub">{{ live.goldNow ? 'Ouro total: ' + live.goldNow.toLocaleString('pt-BR') : '' }}</div>
        </div>
      </div>

      <!-- Bag (inventory icons) -->
      <div class="live-bag">
        <div class="live-kicker">
          <i class="fa-solid fa-backpack"></i> Inventário
          <span v-if="live.bag.length" class="live-bag-count">({{ live.bag.length }})</span>
        </div>
        <div class="live-bag-grid">
          <div v-if="!live.bag.length" class="live-bag-reconnect">
            <span><i class="fa-solid fa-circle-info"></i> Conecte o save para ver o inventário</span>
            <button class="live-btn ghost sm" @click="live.connect()"><i class="fa-solid fa-link"></i> Reconectar save</button>
          </div>
          <div
            v-for="item in live.bag"
            :key="item.k + item.n"
            class="live-bag-item"
            :class="`g-${item.g}`"
            :data-tip="`${item.n}${item.g ? ' · ' + (SV_GRADE_PT[item.g] || item.g) : ''}`"
          >
            <img v-if="item.ic" :src="`/icons/${item.ic}`" :alt="item.n" @error="onBagImgError($event)" />
            <div v-else class="live-bag-ic"><i class="fa-solid fa-sword"></i></div>
          </div>
        </div>
      </div>

      <!-- Change history -->
      <div class="live-history">
        <div class="live-kicker">Mudanças recentes</div>
        <div class="live-history-list">
          <div v-if="!live.history.length" class="live-hist-empty">Sem mudanças ainda. Deixe o jogo rodando…</div>
          <div v-for="h in live.history" :key="h.ts" class="live-hist-row">
            <span class="lt">{{ new Date(h.ts).toLocaleTimeString('pt-BR') }}</span>
            <span v-if="h.dxp"   class="lxp">  +{{ live.liveFmtBig(h.dxp) }} XP</span>
            <span v-if="h.dgold" class="lgold"> +{{ live.liveFmtBig(h.dgold) }} ouro</span>
          </div>
        </div>
      </div>
    </div>

    <!-- How-it-works (shown when not connected) -->
    <div v-if="!live.connected" class="live-intro">
      <h2><i class="fa-duotone fa-solid fa-wave-pulse"></i> Como funciona o acompanhamento ao vivo</h2>
      <p>Veja seu <b>XP/hora</b>, <b>Ouro/hora</b> e os ganhos da sessão em tempo real — e acompanhe do celular onde você estiver. É <b>somente leitura</b> do save: não altera nada no jogo, sem risco de ban.</p>
      <div class="live-how">
        <div class="live-how-step">
          <div class="live-how-ic"><i class="fa-solid fa-desktop"></i></div>
          <div class="live-how-txt">
            <b>1. No computador <span class="live-how-tag">onde o jogo roda</span></b>
            <span>Entre com sua conta, clique em <b>"Conectar save ao vivo"</b> e selecione o arquivo <code>SaveFile_Live.es3</code> — só na primeira vez. Depois é só <b>deixar o jogo aberto</b> e <b>esta aba do Chrome aberta</b>.</span>
            <span class="live-how-note"><i class="fa-brands fa-chrome"></i> Precisa ser <b>Chrome ou Edge no computador</b>.</span>
          </div>
        </div>
        <div class="live-how-step">
          <div class="live-how-ic"><i class="fa-solid fa-mobile-screen-button"></i></div>
          <div class="live-how-txt">
            <b>2. No celular <span class="live-how-tag">ou qualquer aparelho</span></b>
            <span>Abra este site, entre com <b>a mesma conta</b> e pronto — o perfil e o farm aparecem ao vivo. <b>Não precisa enviar save nenhum</b> aqui.</span>
          </div>
        </div>
      </div>
      <p class="live-intro-warn"><i class="fa-solid fa-circle-info"></i> Enquanto o PC estiver com o jogo + a aba do Chrome abertos, o celular atualiza sozinho.</p>
    </div>

  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useLiveStore } from '@/stores/live.js'
import { useAuthStore } from '@/stores/auth.js'
import { profDecodeStage, PROF_CLASS_GIF, SV_GRADE_PT } from '@/utils/saveMeta.js'

const live = useLiveStore()
const auth = useAuthStore()

// Session timer display (ticks every second)
const now = ref(Date.now())
let clockTimer = null

onMounted(async () => {
  await live.init()
  clockTimer = setInterval(() => { now.value = Date.now() }, 1000)
  // Start Firebase listener if already logged in
  if (auth.currentUser.value) live.startListening()
})

onUnmounted(() => {
  clearInterval(clockTimer)
})

// Re-start/stop Firebase listener when auth state changes
watch(() => auth.currentUser.value, user => {
  if (user) live.startListening()
  else      live.stopListening()
})

const sessionDurDisplay = computed(() => {
  if (!live.session.startTs) return '0s'
  return live.liveFmtDur(now.value - live.session.startTs)
})

const profName = computed(() => {
  try { return localStorage.getItem('tbh-prof-name') || 'Jogador' } catch { return 'Jogador' }
})

function saveProfName(v) {
  try { localStorage.setItem('tbh-prof-name', (v || '').trim()) } catch {}
}

const profMeta = computed(() => {
  const m = live.profile?.meta
  if (!m) return ''
  const parts = []
  if (m.activeTs) parts.push('Ativo ' + new Date(m.activeTs).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' }))
  parts.push('Tempo de jogo: ' + live.liveFmtDur((m.playTime || 0) * 1000))
  if (m.version) parts.push('v' + m.version)
  return parts.join(' · ')
})

function fmtBrl(cents) {
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function onBagImgError(e) {
  e.target.parentElement.innerHTML = '<i class="fa-solid fa-sword live-bag-ic"></i>'
}

async function onFileInput(e) {
  const file = e.target.files?.[0]
  if (file) await live.loadFile(file)
  e.target.value = ''
}
</script>
