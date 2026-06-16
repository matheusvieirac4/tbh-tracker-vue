import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  onAuthStateChanged,
  signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, EmailAuthProvider, linkWithCredential,
  updatePassword, reauthenticateWithPopup,
  GoogleAuthProvider, signOut as fbSignOut,
  browserLocalPersistence, browserPopupRedirectResolver, setPersistence,
} from 'firebase/auth'
import { useFirebase } from '@/composables/useFirebase.js'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const AUTH_ERRORS = {
  'auth/invalid-email':              'E-mail inválido.',
  'auth/missing-password':           'Digite a senha.',
  'auth/weak-password':              'Senha muito curta (mínimo 6 caracteres).',
  'auth/email-already-in-use':       'Esse e-mail já tem conta — use "Entrar".',
  'auth/user-not-found':             'Conta não encontrada — use "Criar conta".',
  'auth/wrong-password':             'Senha incorreta.',
  'auth/invalid-credential':         'E-mail ou senha incorretos.',
  'auth/too-many-requests':          'Muitas tentativas. Aguarde um pouco.',
  'auth/operation-not-allowed':      'Ative "E-mail/senha" no Firebase Console.',
  'auth/network-request-failed':     'Falha de conexão. Tente de novo.',
}
function authErrMsg(code) { return AUTH_ERRORS[code] || ('Erro: ' + (code || 'desconhecido')) }

// Mobile browsers open "popups" as new tabs and the postMessage back to the
// original tab never arrives — redirect is the only reliable option on mobile.
const isMobile = typeof navigator !== 'undefined' &&
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

export const useAuthStore = defineStore('auth', () => {
  const currentUser = ref(null)
  const isLoading   = ref(true)
  const authMsg     = ref('')
  const authMsgOk   = ref(false)
  const showSetPw   = ref(false)

  let _auth = null

  async function init() {
    try {
      const { auth } = useFirebase()
      _auth = auth

      // Fire-and-forget — do NOT await; awaiting setPersistence can hang on
      // some mobile browsers and block onAuthStateChanged from being registered.
      setPersistence(auth, browserLocalPersistence).catch(() => {})

      // onAuthStateChanged always fires at least once; it resolves isLoading.
      onAuthStateChanged(auth, user => {
        currentUser.value = user
        isLoading.value   = false
      })

      // Safety net: unblock UI if Firebase never fires onAuthStateChanged.
      setTimeout(() => { if (isLoading.value) isLoading.value = false }, 8000)

      // Consume pending redirect result from mobile Google OAuth flow.
      // Must pass browserPopupRedirectResolver explicitly for the modular SDK
      // to correctly read and clear the redirect state from localStorage.
      const result = await getRedirectResult(auth, browserPopupRedirectResolver).catch(e => {
        const code = e?.code ?? ''
        if (code && code !== 'auth/no-current-user') {
          console.warn('[auth] getRedirectResult:', code)
          setMsg('Erro ao finalizar login: ' + code)
        }
        return null
      })
      if (result?.user) currentUser.value = result.user
    } catch (e) {
      console.warn('[auth] Firebase init falhou:', e)
      isLoading.value = false
    }
  }

  function setMsg(text, ok = false) { authMsg.value = text; authMsgOk.value = ok }

  async function signInGoogle() {
    if (!_auth) return
    const provider = new GoogleAuthProvider()

    if (isMobile) {
      // On mobile, redirect is the only reliable OAuth method.
      // Pass browserPopupRedirectResolver so Firebase stores redirect state
      // in localStorage (not IndexedDB, which mobile browsers often block).
      try {
        await signInWithRedirect(_auth, provider, browserPopupRedirectResolver)
      } catch (e) {
        setMsg('Erro ao iniciar login: ' + (e?.code || e?.message))
        console.warn('[auth] signInWithRedirect:', e)
      }
      return
    }

    // Desktop: popup is faster and doesn't reload the page.
    try {
      await signInWithPopup(_auth, provider, browserPopupRedirectResolver)
    } catch (e) {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        try { await signInWithRedirect(_auth, provider, browserPopupRedirectResolver) } catch {}
      } else {
        setMsg('Erro ao entrar com Google: ' + (e.code || e.message))
        console.warn('[auth] signInWithPopup:', e)
      }
    }
  }

  async function signInEmail(email, pass) {
    if (!_auth) return
    if (!EMAIL_RE.test(email)) return setMsg('Digite um e-mail válido.')
    if (!pass) return setMsg('Digite a senha.')
    setMsg('Entrando…', true)
    try { await signInWithEmailAndPassword(_auth, email, pass) }
    catch (e) { setMsg(authErrMsg(e?.code)) }
  }

  async function registerEmail(email, pass) {
    if (!_auth) return
    if (!EMAIL_RE.test(email)) return setMsg('Digite um e-mail válido.')
    if (pass.length < 6) return setMsg('Crie uma senha com pelo menos 6 caracteres.')
    setMsg('Criando conta…', true)
    try { await createUserWithEmailAndPassword(_auth, email, pass); setMsg('✓ Conta criada!', true) }
    catch (e) { setMsg(authErrMsg(e?.code)) }
  }

  async function resetPassword(email) {
    if (!_auth) return
    if (!EMAIL_RE.test(email)) return setMsg('Digite seu e-mail no campo acima.')
    try { await sendPasswordResetEmail(_auth, email); setMsg('✓ Link de redefinição enviado para ' + email, true) }
    catch (e) { setMsg(authErrMsg(e?.code)) }
  }

  async function linkPassword(newPass) {
    if (!_auth || !currentUser.value) return
    const email = currentUser.value.email
    if (!email) return setMsg('Sua conta não tem e-mail para vincular.')
    if (newPass.length < 6) return setMsg('A senha precisa de ao menos 6 caracteres.')
    const hasPassword = (currentUser.value.providerData || []).some(p => p.providerId === 'password')
    setMsg('Salvando…', true)
    try {
      if (hasPassword) {
        await updatePassword(currentUser.value, newPass)
        setMsg('✓ Senha atualizada.', true)
      } else {
        await linkWithCredential(currentUser.value, EmailAuthProvider.credential(email, newPass))
        setMsg(`✓ Senha definida! Agora você entra com Google OU e-mail/senha (${email}).`, true)
      }
      showSetPw.value = false
    } catch (e) {
      if (e?.code === 'auth/requires-recent-login') {
        setMsg('Por segurança, vou pedir seu login de novo…')
        try { await reauthenticateWithPopup(currentUser.value, new GoogleAuthProvider()); await linkPassword(newPass) }
        catch  { setMsg('Saia e entre de novo com o Google, depois tente outra vez.') }
      } else { setMsg(authErrMsg(e?.code)) }
    }
  }

  async function signOut() {
    if (_auth) await fbSignOut(_auth).catch(() => {})
  }

  return {
    currentUser, isLoading, authMsg, authMsgOk, showSetPw,
    init, signInGoogle, signInEmail, registerEmail, resetPassword, linkPassword, signOut, setMsg,
  }
})
