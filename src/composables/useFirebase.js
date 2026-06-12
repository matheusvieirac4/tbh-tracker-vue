import { initializeApp, getApps } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getDatabase } from 'firebase/database'

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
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
    // Remap authDomain para o host atual (evita problemas de cross-site no iOS/WebKit)
    const cfg = { ...firebaseConfig }
    const host = location.hostname
    if (host && host !== 'localhost' && host !== '127.0.0.1') {
      cfg.authDomain = host
    }
    _app  = getApps().length ? getApps()[0] : initializeApp(cfg)
    _auth = getAuth(_app)
    _db   = getDatabase(_app)
  }
  return { app: _app, auth: _auth, db: _db }
}
