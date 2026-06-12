<template>
  <div class="tab-panel active">

    <!-- Loading inicial -->
    <div v-if="auth.isLoading.value" style="padding:40px 0;color:var(--text-muted);font-family:var(--font-mono)">
      <i class="fa-solid fa-spinner fa-spin" style="margin-right:8px"></i>Carregando...
    </div>

    <!-- LOGADO -->
    <div v-else-if="auth.currentUser.value" class="prof-sync">
      <span class="prof-sync-dot on"></span>

      <!-- Avatar -->
      <img
        v-if="auth.currentUser.value.photoURL"
        class="prof-sync-avatar"
        :src="auth.currentUser.value.photoURL"
        referrerpolicy="no-referrer"
        @error="e => e.target.style.display = 'none'"
      />

      <span>Conectado como <b>{{ displayName }}</b></span>
      <span class="prof-sync-badge">sincronizando</span>

      <!-- Link/troca de senha -->
      <span
        class="prof-auth-link"
        @click="auth.showSetPw.value = !auth.showSetPw.value"
      >{{ hasPassword ? 'trocar senha' : 'Definir senha' }}</span>

      <!-- Sair -->
      <button class="live-btn ghost sm" @click="auth.signOut()">
        <i class="fa-solid fa-right-from-bracket"></i> Sair
      </button>

      <!-- Formulário definir/trocar senha -->
      <div v-if="auth.showSetPw.value" class="prof-setpw" style="display:inline-flex">
        <input
          v-model="newPass"
          type="password"
          autocomplete="new-password"
          placeholder="nova senha (mín. 6)"
          class="fb-auth-input"
          @keydown.enter="auth.linkPassword(newPass)"
        />
        <button class="live-btn primary sm" @click="auth.linkPassword(newPass)">Salvar</button>
      </div>

      <!-- Mensagem de feedback -->
      <span v-if="auth.authMsg.value" class="prof-sync-msg" :style="{ color: auth.authMsgOk.value ? '#4fe5b5' : '#f0a500' }">
        {{ auth.authMsg.value }}
      </span>
    </div>

    <!-- DESLOGADO -->
    <div v-else class="prof-sync">
      <div class="prof-auth-head">
        <span class="prof-sync-dot off"></span>
        <span>Entre para sincronizar e acompanhar pelo celular</span>
      </div>

      <div class="prof-auth-form">
        <input
          v-model="email"
          type="email"
          inputmode="email"
          autocomplete="username"
          placeholder="e-mail"
          class="fb-auth-input"
          @keydown.enter="auth.signInEmail(email, pass)"
        />
        <input
          v-model="pass"
          type="password"
          autocomplete="current-password"
          placeholder="senha"
          class="fb-auth-input pass"
          @keydown.enter="auth.signInEmail(email, pass)"
        />
        <button class="live-btn primary sm" @click="auth.signInEmail(email, pass)">Entrar</button>
        <button class="live-btn ghost sm"   @click="auth.registerEmail(email, pass)">Criar conta</button>
        <a class="prof-auth-link" @click="auth.resetPassword(email)">Esqueci a senha</a>
      </div>

      <div class="prof-auth-or">ou</div>

      <button class="live-btn ghost sm prof-auth-google" @click="auth.signInGoogle()">
        <i class="fa-brands fa-google"></i> Entrar com Google
      </button>

      <!-- Mensagem de feedback -->
      <span v-if="auth.authMsg.value" class="prof-sync-msg" :style="{ color: auth.authMsgOk.value ? '#4fe5b5' : '#f0a500' }">
        {{ auth.authMsg.value }}
      </span>
    </div>

    <!-- Seção: restante do Profile (Save Viewer) — Fase 5 -->
    <div style="padding:40px 0;color:var(--text-muted);font-family:var(--font-mono);font-size:13px">
      [ Save Viewer — será migrado na Fase 5 ]
    </div>

  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAuthStore } from '@/stores/auth.js'

const auth    = useAuthStore()
const email   = ref('')
const pass    = ref('')
const newPass = ref('')

const displayName = computed(() =>
  auth.currentUser.value?.displayName || auth.currentUser.value?.email || 'conta'
)
const hasPassword = computed(() =>
  (auth.currentUser.value?.providerData || []).some(p => p.providerId === 'password')
)
</script>
