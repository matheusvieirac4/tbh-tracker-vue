import { initializeApp, getApps } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getDatabase } from 'firebase/database'

// On production (non-localhost), use the current host as authDomain so the
// /__/auth/* Vercel rewrite acts as a first-party handler — required for iOS/Safari
// WebKit ITP, which blocks third-party cookies from firebaseapp.com.
const isLocalhost = typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        isLocalhost ? import.meta.env.VITE_FIREBASE_AUTH_DOMAIN : window.location.host,
  databaseURL:       import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
}

let _app  = null
let _auth = null
let _db   = null

export function useFirebase() {
  if (!_app) {
    _app  = getApps().length ? getApps()[0] : initializeApp(firebaseConfig)
    _auth = getAuth(_app)
    _db   = getDatabase(_app)
  }
  return { app: _app, auth: _auth, db: _db }
}
