import { defineStore } from 'pinia'
import { ref } from 'vue'
import {
  onAuthStateChanged,
  signInWithPopup, signInWithRedirect, getRedirectResult,
  signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, EmailAuthProvider, linkWithCredential,
  updatePassword, reauthenticateWithPopup,
  GoogleAuthProvider, signOut as fbSignOut,
  browserLocalPersistence, setPersistence,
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

      // Set localStorage persistence (fire-and-forget — do NOT await, it can hang
      // on some mobile browsers and block onAuthStateChanged from being registered).
      setPersistence(auth, browserLocalPersistence).catch(() => {})

      // onAuthStateChanged always fires at least once; it sets isLoading = false.
      onAuthStateChanged(auth, user => {
        currentUser.value = user
        isLoading.value   = false
      })

      // Safety net: if onAuthStateChanged never fires (Firebase internal error),
      // unblock the UI after 8 seconds so the user isn't stuck on the spinner.
      setTimeout(() => { if (isLoading.value) isLoading.value = false }, 8000)

      // Consume pending redirect result (fallback flow when popup was blocked).
      const result = await getRedirectResult(auth).catch(e => {
        if (e?.code !== 'auth/no-current-user') console.warn('[auth] getRedirectResult:', e?.code)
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
    try {
      // signInWithPopup works on all modern browsers including Chrome Android.
      // With authDomain = current host + Vercel /__/auth/* proxy, the popup and
      // parent share the same origin, so postMessage is not blocked.
      await signInWithPopup(_auth, provider)
    } catch (e) {
      if (e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request') return
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        // Popup blocked (some iOS browsers) — fall back to redirect
        try { await signInWithRedirect(_auth, provider) } catch {}
      } else {
        setMsg('Erro ao entrar com Google: ' + (e.code || e.message))
        console.warn('[auth] Google login:', e)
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
