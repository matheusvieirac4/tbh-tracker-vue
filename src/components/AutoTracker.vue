<template>
  <div class="auto-tracker">

    <!-- Auth guard -->
    <div v-if="!auth.isLoading && !auth.currentUser">
      <AuthForm />
    </div>

    <template v-else-if="auth.currentUser">

      <!-- Banner: mobile / visualização apenas -->
      <div v-if="!supportsFilePicker" class="live-unsupported">
        <i class="ph ph-info"></i>
        <div>
          <b>Este aparelho é só pra visualizar.</b>
          O monitoramento do Player.log só funciona no <b>Chrome ou Edge do computador</b> (onde o jogo roda).
          Aqui você vê ao vivo o que o seu PC está publicando — <b>sem precisar enviar nenhum arquivo</b>.
        </div>
      </div>

      <!-- Controles de sessão (só no PC) -->
      <div v-if="supportsFilePicker" class="at-connect-bar">
        <template v-if="!store.active">
          <button class="at-btn primary" @click="store.openFile()">
            <i :class="store.fileHandle ? 'ph ph-arrow-clockwise' : 'ph ph-file-search'"></i>
            {{ store.fileHandle ? 'Reconectar Player.log' : 'Selecionar Player.log' }}
          </button>
          <span class="at-hint">
            {{ store.statusText || 'Selecione o Player.log do jogo para monitoramento automático' }}
          </span>
        </template>
        <template v-else>
          <span class="at-status-dot"></span>
          <span class="at-status-text">{{ store.statusText }}</span>
          <button class="at-btn ghost" @click="store.clearEvents()">
            <i class="ph ph-arrow-counter-clockwise"></i> Resetar sessão
          </button>
          <button class="at-btn danger" @click="store.stopSession()">
            <i class="ph ph-plugs-connected"></i> Desconectar
          </button>
        </template>
        <div v-if="store.error" class="at-error">{{ store.error }}</div>
      </div>

      <!-- Onde encontrar o arquivo (só no PC, quando não conectado) -->
      <GamePathHint v-if="supportsFilePicker && !store.active" file="Player.log" />

      <!-- Card: PC conectado mas log não está ativo (visualizador sem fonte) -->
      <div v-if="supportsFilePicker && !store.active && !store.isViewing && !store.cooldownList.length" class="live-intro">
        <h2><i class="ph ph-robot"></i> Tracker automático via Player.log</h2>
        <p>Detecta drops de baú automaticamente lendo o <b>Player.log</b> em tempo real e sincroniza com o celular.</p>
        <div class="live-how">
          <div class="live-how-step">
            <div class="live-how-ic"><i class="ph ph-desktop"></i></div>
            <div class="live-how-txt">
              <b>1. No computador <span class="live-how-tag">onde o jogo roda</span></b>
              <span>Entre com sua conta, clique em <b>"Selecionar Player.log"</b> e escolha o arquivo de log do jogo. Os drops são detectados automaticamente a cada 2 segundos.</span>
              <span class="live-how-note"><i class="ph ph-browser"></i> Precisa ser <b>Chrome ou Edge no computador</b>.</span>
            </div>
          </div>
          <div class="live-how-step">
            <div class="live-how-ic"><i class="ph ph-device-mobile"></i></div>
            <div class="live-how-txt">
              <b>2. No celular <span class="live-how-tag">ou qualquer aparelho</span></b>
              <span>Abra este site, entre com <b>a mesma conta</b> e os cooldowns aparecem ao vivo — sem configurar nada.</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Card: visualizando da nuvem mas PC não está transmitindo -->
      <div v-else-if="!store.active && !store.isViewing && !store.cooldownList.length && !supportsFilePicker" class="at-viewer-idle">
        <i class="ph ph-cloud-slash"></i>
        <p>Nenhum PC conectado ao tracker automático</p>
        <span>Abra esta aba no computador onde o jogo roda, entre com a mesma conta e selecione o Player.log para iniciar.</span>
      </div>

      <!-- Info row e stats (quando há sessão ativa ou dados da nuvem) -->
      <template v-if="store.active || store.isViewing || store.events.length">

        <!-- Status da nuvem (viewer) -->
        <div v-if="store.isViewing && !store.active" class="at-cloud-status" :class="{ stale: store.isStale }">
          <span class="at-status-dot"></span>
          <span class="at-status-text">{{ store.statusText }}</span>
        </div>

        <div class="at-info-row">
          <div class="at-info-item">
            <span class="at-info-label"><i class="ph ph-clock"></i> Sessão iniciada</span>
            <span class="at-info-val">{{ store.sessionStartFmt() }}</span>
          </div>
          <div class="at-info-item">
            <span class="at-info-label"><i class="ph ph-timer"></i> Duração</span>
            <span class="at-info-val">{{ store.sessionDuration() }}</span>
          </div>
          <div class="at-info-item">
            <span class="at-info-label"><i class="ph ph-eye"></i> Última leitura</span>
            <span class="at-info-val" :class="{ 'at-info-dim': !store.lastReadAt }">{{ store.lastReadFmt() }}</span>
          </div>
        </div>

        <div class="at-stats-bar">
          <div class="at-stat">
            <span class="at-stat-val cinza">{{ store.totalCinza }}</span>
            <span class="at-stat-label">Cinza</span>
          </div>
          <div class="at-stat">
            <span class="at-stat-val azul">{{ store.totalAzul }}</span>
            <span class="at-stat-label">Azul</span>
          </div>
          <div class="at-stat">
            <span class="at-stat-val">{{ store.total }}</span>
            <span class="at-stat-label">Total</span>
          </div>
          <div class="at-stat">
            <span class="at-stat-val accent">{{ store.ratePerHour }}</span>
            <span class="at-stat-label">Baús/hora</span>
          </div>
        </div>

        <!-- Cooldowns -->
        <template v-if="store.cooldownList.length">
          <div class="at-section-title">
            Cooldowns ativos ({{ activeCooldownCount }})
            <span class="at-section-sub">Apenas baús com cooldown de farm.</span>
          </div>
          <div class="trackers-list">
            <AutoTrackerCard
              v-for="entry in store.cooldownList"
              :key="entry.itemKey"
              :entry="entry"
              :readonly="store.isViewing && !store.active"
              @remove="store.removeCooldown"
            />
          </div>
        </template>
        <div v-else-if="store.active" class="at-empty">
          <i class="ph ph-magnifying-glass"></i>
          <p>Monitorando o arquivo...</p>
          <span>Drops de baú aparecerão automaticamente quando detectados no log</span>
        </div>

        <!-- Histórico de eventos -->
        <template v-if="store.events.length">
          <div class="at-section-title">Histórico de eventos ({{ store.events.length }})</div>
          <div class="at-events">
            <div class="at-events-table-wrap">
              <table class="at-events-table">
                <thead>
                  <tr>
                    <th>Hora</th><th>Nível</th><th>Raridade</th><th>ItemKey</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(ev, i) in store.events" :key="i" :class="ev.rarity">
                    <td class="at-td-time">{{ fmtTime(ev.ts) }}</td>
                    <td>{{ ev.level }}</td>
                    <td><span class="at-rarity-chip" :class="ev.rarity">{{ ev.rarity }}</span></td>
                    <td class="at-td-key">{{ ev.itemKey }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </template>

      </template>

    </template><!-- end auth.currentUser -->
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, watch } from 'vue'
import { useAutoTrackerStore } from '@/stores/autoTracker.js'
import { useAuthStore }        from '@/stores/auth.js'
import AutoTrackerCard from '@/components/AutoTrackerCard.vue'
import AuthForm        from '@/components/AuthForm.vue'
import GamePathHint    from '@/components/GamePathHint.vue'

const store = useAutoTrackerStore()
const auth  = useAuthStore()

const supportsFilePicker = computed(() => typeof window.showOpenFilePicker === 'function')

const activeCooldownCount = computed(() => {
  void store._tick
  const COOLDOWN_MS = 5 * 60 * 1000
  const now = Date.now()
  return store.cooldownList.filter(e => COOLDOWN_MS - (now - e.droppedAt) > 0).length
})

function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

let tickInterval = null

onMounted(async () => {
  tickInterval = setInterval(() => store.tick(), 1000)
  if (auth.currentUser) store.startListening()
  if (supportsFilePicker.value) await store.init()
})

onUnmounted(() => {
  clearInterval(tickInterval)
})

watch(() => auth.currentUser, user => {
  if (user) store.startListening()
  else      store.stopListening()
})
</script>
