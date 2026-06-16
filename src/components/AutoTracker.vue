<template>
  <div class="auto-tracker">

    <!-- Controles de sessão -->
    <div class="at-connect-bar">
      <template v-if="!store.active">
        <button class="at-btn primary" @click="store.openFile()" :disabled="!supportsFilePicker">
          <i class="ph ph-file-search"></i> Selecionar Player.log
        </button>
        <span class="at-hint">Selecione o arquivo <code>Player.log</code> do jogo para monitoramento automático</span>
      </template>
      <template v-else>
        <span class="at-status-dot"></span>
        <span class="at-status-text">{{ store.statusText }}</span>
        <button class="at-btn danger" @click="store.stopSession()">
          <i class="ph ph-stop-circle"></i> Parar
        </button>
        <button class="at-btn ghost" @click="store.clearEvents()">
          <i class="ph ph-arrow-counter-clockwise"></i> Resetar sessão
        </button>
      </template>
      <div v-if="store.error" class="at-error">{{ store.error }}</div>
    </div>

    <!-- Aviso de compatibilidade -->
    <div v-if="!supportsFilePicker" class="at-compat-warn">
      <i class="ph ph-warning"></i>
      Seu navegador não suporta a File System Access API. Use o Chrome ou Edge para o tracker automático.
    </div>

    <!-- Stats info row -->
    <div v-if="store.active || store.events.length" class="at-info-row">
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

    <!-- Stats principais -->
    <div v-if="store.active || store.events.length" class="at-stats-bar">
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

    <!-- Tracker cards dos boxes detectados -->
    <template v-if="sessionTrackers.length">
      <div class="at-section-title">Cooldowns ativos</div>
      <div class="trackers-list">
        <TrackerCard
          v-for="tracker in sessionTrackers"
          :key="tracker.id"
          :tracker="tracker"
          @registerDrop="trackersStore.registerDrop"
          @reset="trackersStore.resetCooldown"
          @remove="trackersStore.remove"
        />
      </div>
    </template>
    <div v-else-if="store.active" class="at-empty-cards">
      <i class="ph ph-stack"></i>
      <p>Nenhum tracker configurado para os boxes detectados</p>
      <span>Adicione stages na aba <strong>Manual</strong> para que os cooldowns sejam registrados automaticamente</span>
    </div>

    <!-- Tabela de eventos -->
    <template v-if="store.events.length">
      <div class="at-section-title">Eventos detectados</div>
      <div class="at-events">
        <div class="at-events-table-wrap">
          <table class="at-events-table">
            <thead>
              <tr>
                <th>Hora</th>
                <th>Nível</th>
                <th>Raridade</th>
                <th>ItemKey</th>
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

    <!-- Estado vazio enquanto ativo mas sem eventos -->
    <div v-else-if="store.active" class="at-empty">
      <i class="ph ph-magnifying-glass"></i>
      <p>Monitorando o arquivo...</p>
      <span>Drops de baú aparecerão aqui automaticamente</span>
    </div>

  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted } from 'vue'
import { useAutoTrackerStore } from '@/stores/autoTracker.js'
import { useTrackersStore }    from '@/stores/trackers.js'
import TrackerCard from '@/components/TrackerCard.vue'

const store         = useAutoTrackerStore()
const trackersStore = useTrackersStore()

const supportsFilePicker = computed(() => typeof window.showOpenFilePicker === 'function')

// Trackers manuais cujos boxes foram detectados nesta sessão
const sessionTrackers = computed(() => {
  void store._tick
  if (!store.sessionBoxKeys.size) return []
  return trackersStore.trackers.filter(t => store.sessionBoxKeys.has(t.box))
})

function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

let tickInterval = null
onMounted(() => { tickInterval = setInterval(() => store.tick(), 1000) })
onUnmounted(() => clearInterval(tickInterval))
</script>
