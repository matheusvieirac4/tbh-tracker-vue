<template>
  <div class="prof-page">

    <!-- ── LOADING ── -->
    <div v-if="auth.isLoading" class="prof-loading">
      <i class="ph ph-circle-notch ph-spin"></i> Carregando...
    </div>

    <!-- ── DESLOGADO ── -->
    <div v-else-if="!auth.currentUser" class="prof-auth-wrap">
      <div class="prof-auth-box">
        <div class="prof-auth-icon"><i class="ph ph-user-circle"></i></div>

        <!-- Tabs: Entrar / Criar conta -->
        <div class="prof-auth-tabs">
          <button class="prof-auth-tab" :class="{ active: authTab === 'login' }" @click="switchTab('login')">Entrar</button>
          <button class="prof-auth-tab" :class="{ active: authTab === 'register' }" @click="switchTab('register')">Criar conta</button>
        </div>

        <!-- LOGIN -->
        <div v-if="authTab === 'login'" class="prof-auth-form">
          <input v-model="email" type="email" inputmode="email" autocomplete="username"
            placeholder="E-mail" class="prof-auth-input" @keydown.enter="auth.signInEmail(email, pass)" />
          <input v-model="pass" type="password" autocomplete="current-password"
            placeholder="Senha" class="prof-auth-input" @keydown.enter="auth.signInEmail(email, pass)" />
          <button class="build-btn-share prof-auth-submit" @click="auth.signInEmail(email, pass)">Entrar</button>
          <a class="prof-auth-link" @click="auth.resetPassword(email)">Esqueci minha senha</a>
        </div>

        <!-- REGISTER -->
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

    <!-- ── LOGADO ── -->
    <div v-else class="prof-main">

      <!-- ── HEADER ── -->
      <div class="prof-header-card">
        <div class="prof-header-body">
          <!-- Avatar -->
          <div class="prof-avatar-wrap" @click="editMode && triggerAvatarUrl()">
            <img v-if="avatarSrc" :src="avatarSrc" class="prof-avatar" referrerpolicy="no-referrer"
              @error="e => e.target.style.display = 'none'" />
            <div v-else class="prof-avatar-placeholder">{{ nameInitial }}</div>
            <div v-if="editMode" class="prof-avatar-overlay">
              <i class="ph ph-camera"></i>
            </div>
          </div>

          <!-- Info -->
          <div class="prof-header-info">
            <!-- Name -->
            <div v-if="editMode" class="prof-edit-row">
              <input v-model="editForm.displayName" class="prof-edit-input lg" placeholder="Seu nome" maxlength="40" />
            </div>
            <div v-else class="prof-name">{{ profileDisplay.displayName || auth.currentUser?.displayName || 'Usuário' }}</div>

            <!-- Meta -->
            <div class="prof-meta">
              <span class="prof-username">{{ auth.currentUser?.email?.split('@')[0] }}</span>
              <span class="prof-sep">·</span>
              <span>Membro desde {{ memberSince }}</span>
            </div>

            <!-- Socials -->
            <div v-if="editMode" class="prof-social-edit-grid">
              <div v-for="s in SOCIALS" :key="s.key" class="prof-social-edit-row">
                <i :class="s.icon" class="prof-social-edit-icon" :style="{ color: s.color }"></i>
                <input v-model="editForm.socials[s.key]" :placeholder="s.placeholder" class="prof-edit-input sm" />
              </div>
            </div>
            <div v-else-if="activeSocials.length" class="prof-socials">
              <a v-for="s in activeSocials" :key="s.key" :href="s.url" target="_blank"
                class="prof-social-chip" :title="s.label">
                <i :class="s.icon" :style="{ color: s.color }"></i>
                <span>{{ s.value }}</span>
              </a>
            </div>

            <!-- Bio -->
            <div v-if="editMode">
              <textarea v-model="editForm.bio" class="prof-edit-input prof-bio-input"
                placeholder="Conte um pouco sobre você, seu estilo de jogo, builds favoritas..."
                maxlength="300" rows="3" />
            </div>
            <div v-else-if="profileDisplay.bio" class="prof-bio">{{ profileDisplay.bio }}</div>
          </div>

          <!-- Actions -->
          <div class="prof-header-actions">
            <template v-if="editMode">
              <button class="build-btn-share" @click="doSaveProfile" :disabled="ps.saving">
                <i v-if="ps.saving" class="ph ph-circle-notch ph-spin"></i>
                <i v-else class="ph ph-check"></i>
                {{ ps.saving ? 'Salvando...' : 'Salvar' }}
              </button>
              <button class="build-btn-clear" @click="cancelEdit">Cancelar</button>
            </template>
            <template v-else>
              <button class="prof-edit-btn" @click="startEdit">
                <i class="ph ph-pencil-simple"></i> Editar perfil
              </button>
              <button class="prof-signout-btn" @click="auth.signOut()">
                <i class="ph ph-sign-out"></i> Sair
              </button>
            </template>
          </div>
        </div>

        <!-- Avatar URL input (edit mode) -->
        <div v-if="editMode && showAvatarInput" class="prof-avatar-url-wrap">
          <input v-model="editForm.avatarUrl" class="prof-edit-input" placeholder="URL da imagem de perfil (https://...)" />
          <button class="build-btn-clear sm" @click="showAvatarInput = false">OK</button>
        </div>

        <!-- Auth message -->
        <div v-if="auth.authMsg" class="prof-auth-msg" :class="{ ok: auth.authMsgOk }">{{ auth.authMsg }}</div>
      </div>

      <!-- ── BUILDS ── -->
      <div class="prof-builds-section">
        <div class="prof-section-header">
          <div class="prof-section-title">Builds criadas</div>
          <router-link to="/build/new" class="build-btn-share sm">
            <i class="ph ph-plus"></i> Nova build
          </router-link>
        </div>

        <div v-if="buildsLoading" class="prof-loading">
          <i class="ph ph-circle-notch ph-spin"></i> Carregando builds...
        </div>
        <div v-else-if="!ps.userBuilds.length" class="prof-empty">
          <i class="ph ph-hammer" style="font-size:32px;color:var(--text-muted);margin-bottom:12px"></i>
          <div style="color:var(--text-muted)">Nenhuma build compartilhada ainda.</div>
        </div>
        <div v-else class="prof-builds-grid">
          <div v-for="b in ps.userBuilds" :key="b.id" class="prof-build-card">
            <router-link :to="`/share/${b.id}`" class="prof-build-card-link">
              <div class="prof-build-top">
                <div class="prof-build-name">{{ b.name }}</div>
                <div class="prof-build-hero">{{ b.heroName || '' }}</div>
              </div>
              <div class="prof-build-icons">
                <img v-for="icon in (b.itemIcons || []).slice(0, 8)" :key="icon"
                  :src="`/icons/${icon}`" class="prof-build-icon" onerror="this.style.display='none'" />
              </div>
              <div class="prof-build-date">{{ fmtDate(b.createdAt) }}</div>
            </router-link>
            <div class="prof-build-actions">
              <router-link :to="`/build/new?load=${b.id}`" class="prof-build-action-btn" title="Editar build">
                <i class="ph ph-pencil-simple"></i>
              </router-link>
              <button class="prof-build-action-btn danger" title="Excluir build" @click="confirmDelete(b)">
                <i class="ph ph-trash"></i>
              </button>
            </div>
          </div>
        </div>

        <!-- Delete confirmation modal -->
        <div v-if="deleteTarget" class="prof-modal-overlay" @click.self="deleteTarget = null">
          <div class="prof-modal">
            <div class="prof-modal-title"><i class="ph ph-warning"></i> Excluir build</div>
            <div class="prof-modal-body">Tem certeza que deseja excluir <strong>{{ deleteTarget.name }}</strong>? Essa ação não pode ser desfeita.</div>
            <div class="prof-modal-actions">
              <button class="build-btn-clear" @click="deleteTarget = null">Cancelar</button>
              <button class="prof-delete-btn" @click="doDelete" :disabled="deleteLoading">
                <i v-if="deleteLoading" class="ph ph-circle-notch ph-spin"></i>
                <i v-else class="ph ph-trash"></i>
                {{ deleteLoading ? 'Excluindo...' : 'Excluir' }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, reactive } from 'vue'
import { useAuthStore }    from '@/stores/auth.js'
import { useProfileStore } from '@/stores/profile.js'

const auth = useAuthStore()
const ps   = useProfileStore()

// ── Auth form ─────────────────────────────────────────────────────────────
const authTab     = ref('login')
const email       = ref('')
const pass        = ref('')
const passConfirm = ref('')

function switchTab(tab) {
  authTab.value = tab
  auth.setMsg('')
  passConfirm.value = ''
}

function doRegister() {
  if (pass.value !== passConfirm.value) { auth.setMsg('As senhas não coincidem.'); return }
  auth.registerEmail(email.value, pass.value)
}

// ── Social definitions ────────────────────────────────────────────────────
const SOCIALS = [
  { key: 'discord',  label: 'Discord',  icon: 'ph ph-discord-logo',  color: '#5865f2', placeholder: 'Usuário do Discord',    urlFn: v => `https://discord.com/users/${v}` },
  { key: 'twitch',   label: 'Twitch',   icon: 'ph ph-twitch-logo',   color: '#9146ff', placeholder: 'Canal no Twitch',       urlFn: v => `https://twitch.tv/${v}` },
  { key: 'twitter',  label: 'Twitter/X',icon: 'ph ph-x-logo',        color: '#e7e9ea', placeholder: '@usuário no X',         urlFn: v => `https://x.com/${v.replace('@','')}` },
  { key: 'youtube',  label: 'YouTube',  icon: 'ph ph-youtube-logo',  color: '#ff0000', placeholder: 'Canal no YouTube',      urlFn: v => v.startsWith('http') ? v : `https://youtube.com/@${v}` },
]

// ── Profile display ───────────────────────────────────────────────────────
const profileDisplay = computed(() => ps.profileData || {})
const avatarSrc      = computed(() => editMode.value ? editForm.avatarUrl || auth.currentUser?.photoURL : profileDisplay.value.avatarUrl || auth.currentUser?.photoURL)
const nameInitial    = computed(() => {
  const n = profileDisplay.value.displayName || auth.currentUser?.displayName || auth.currentUser?.email || '?'
  return n[0].toUpperCase()
})

const memberSince = computed(() => {
  const ms = auth.currentUser?.metadata?.creationTime
  if (!ms) return '—'
  return new Date(ms).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })
})

const activeSocials = computed(() => {
  const soc = profileDisplay.value.socials || {}
  return SOCIALS.filter(s => soc[s.key]).map(s => ({
    ...s, value: soc[s.key], url: s.urlFn(soc[s.key]),
  }))
})

// ── Edit mode ─────────────────────────────────────────────────────────────
const editMode       = ref(false)
const showAvatarInput = ref(false)
const editForm = reactive({ displayName: '', bio: '', avatarUrl: '', socials: {} })

function startEdit() {
  const d = profileDisplay.value
  editForm.displayName = d.displayName || auth.currentUser?.displayName || ''
  editForm.bio         = d.bio || ''
  editForm.avatarUrl   = d.avatarUrl || ''
  editForm.socials     = { ...(d.socials || {}) }
  editMode.value = true
}

function cancelEdit() { editMode.value = false; showAvatarInput.value = false }

function triggerAvatarUrl() { showAvatarInput.value = !showAvatarInput.value }

async function doSaveProfile() {
  await ps.saveProfile(auth.currentUser.uid, {
    displayName: editForm.displayName.trim(),
    bio:         editForm.bio.trim(),
    avatarUrl:   editForm.avatarUrl.trim(),
    socials:     { ...editForm.socials },
    createdAt:   profileDisplay.value.createdAt || Date.now(),
  })
  editMode.value = false
  showAvatarInput.value = false
}

// ── Builds ────────────────────────────────────────────────────────────────
const buildsLoading = ref(false)
const deleteTarget  = ref(null)
const deleteLoading = ref(false)

function confirmDelete(build) { deleteTarget.value = build }

async function doDelete() {
  if (!deleteTarget.value) return
  deleteLoading.value = true
  await ps.deleteUserBuild(deleteTarget.value.id)
  deleteTarget.value  = null
  deleteLoading.value = false
}

function fmtDate(ts) {
  if (!ts) return ''
  return new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

// ── Load on user ready ────────────────────────────────────────────────────
async function loadAll(uid) {
  if (!uid) return
  await ps.loadProfile(uid)
  buildsLoading.value = true
  await ps.loadUserBuilds(uid)
  buildsLoading.value = false
}

onMounted(() => { if (auth.currentUser?.uid) loadAll(auth.currentUser.uid) })
watch(() => auth.currentUser?.uid, uid => { if (uid) loadAll(uid) })
</script>
