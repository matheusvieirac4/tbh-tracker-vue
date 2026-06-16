<template>
  <div class="prof-auth-wrap">
    <div class="prof-auth-box">
      <div class="prof-auth-icon"><i class="ph ph-user-circle"></i></div>

      <div class="prof-auth-tabs">
        <button class="prof-auth-tab" :class="{ active: tab === 'login' }" @click="switchTab('login')">Entrar</button>
        <button class="prof-auth-tab" :class="{ active: tab === 'register' }" @click="switchTab('register')">Criar conta</button>
      </div>

      <div v-if="tab === 'login'" class="prof-auth-form">
        <input v-model="email" type="email" inputmode="email" autocomplete="username"
          placeholder="E-mail" class="prof-auth-input" @keydown.enter="auth.signInEmail(email, pass)" />
        <input v-model="pass" type="password" autocomplete="current-password"
          placeholder="Senha" class="prof-auth-input" @keydown.enter="auth.signInEmail(email, pass)" />
        <button class="build-btn-share prof-auth-submit" @click="auth.signInEmail(email, pass)">Entrar</button>
        <a class="prof-auth-link" @click="auth.resetPassword(email)">Esqueci minha senha</a>
      </div>

      <div v-else class="prof-auth-form">
        <input v-model="email" type="email" inputmode="email" autocomplete="username"
          placeholder="E-mail" class="prof-auth-input" @keydown.enter="doRegister" />
        <input v-model="pass" type="password" autocomplete="new-password"
          placeholder="Senha (mín. 6 caracteres)" class="prof-auth-input" @keydown.enter="doRegister" />
        <input v-model="passConfirm" type="password" autocomplete="new-password"
          placeholder="Confirmar senha" class="prof-auth-input"
          :class="{ 'prof-auth-input-error': passConfirm && pass !== passConfirm }"
          @keydown.enter="doRegister" />
        <div v-if="passConfirm && pass !== passConfirm" class="prof-auth-inline-err">
          <i class="ph ph-warning-circle"></i> As senhas não coincidem
        </div>
        <button class="build-btn-share prof-auth-submit" @click="doRegister">Criar conta</button>
      </div>

      <div class="prof-auth-or">ou</div>

      <button class="prof-google-btn" @click="auth.signInGoogle()">
        <i class="ph ph-google-logo"></i> Entrar com Google
      </button>

      <div v-if="auth.authMsg" class="prof-auth-msg" :class="{ ok: auth.authMsgOk }">
        {{ auth.authMsg }}
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useAuthStore } from '@/stores/auth.js'

const auth = useAuthStore()

const tab         = ref('login')
const email       = ref('')
const pass        = ref('')
const passConfirm = ref('')

function switchTab(t) {
  tab.value = t
  auth.setMsg('')
  passConfirm.value = ''
}

function doRegister() {
  if (pass.value !== passConfirm.value) { auth.setMsg('As senhas não coincidem.'); return }
  auth.registerEmail(email.value, pass.value)
}
</script>
