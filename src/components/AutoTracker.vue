<template>
  <div class="auto-tracker">

    <!-- Controles de sessão -->
    <div class="at-connect-bar">
      <template v-if="!store.active">
        <button class="at-btn primary" @click="store.openFile()">
          <i class="ph ph-file-search"></i> Selecionar Player.log
        </button>
        <span class="at-hint">Selecione o arquivo <code>Player.log</code> do jogo para iniciar o monitoramento automático</span>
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

    <!-- Stats -->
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
      <div class="at-stat">
        <span class="at-stat-val muted">{{ store.sessionDuration }}</span>
        <span class="at-stat-label">Sessão</span>
      </div>
    </div>

    <!-- Tabela de eventos -->
    <div v-if="store.events.length" class="at-events">
      <div class="at-events-title">Eventos detectados</div>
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

    <!-- Estado vazio enquanto ativo mas sem eventos -->
    <div v-else-if="store.active" class="at-empty">
      <i class="ph ph-magnifying-glass"></i>
      <p>Monitorando o arquivo...</p>
      <span>Drops de baú aparecerão aqui automaticamente</span>
    </div>

    <!-- Aviso de compatibilidade -->
    <div v-if="!supportsFilePicker && !store.active" class="at-compat-warn">
      <i class="ph ph-warning"></i>
      Seu navegador não suporta a File System Access API. Use o Chrome ou Edge para o tracker automático.
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted } from 'vue'
import { useAutoTrackerStore } from '@/stores/autoTracker.js'

const store = useAutoTrackerStore()

const supportsFilePicker = computed(() => typeof window.showOpenFilePicker === 'function')

function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

let tickInterval = null
onMounted(() => { tickInterval = setInterval(() => store.tick(), 1000) })
onUnmounted(() => clearInterval(tickInterval))
</script>
