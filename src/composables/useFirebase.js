import { initializeApp, getApps } from 'firebase/app'
import {
  initializeAuth, getAuth,
  browserLocalPersistence, browserPopupRedirectResolver,
} from 'firebase/auth'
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
    const existing = getApps().find(a => a.name === '[DEFAULT]')
    if (existing) {
      _app  = existing
      _auth = getAuth(_app)
    } else {
      _app  = initializeApp(firebaseConfig)
      // Use localStorage (not IndexedDB) for persistence and redirect state —
      // IndexedDB is often blocked on mobile browsers, losing the redirect result.
      _auth = initializeAuth(_app, {
        persistence: browserLocalPersistence,
        popupRedirectResolver: browserPopupRedirectResolver,
      })
    }
    _db = getDatabase(_app)
  }
  return { app: _app, auth: _auth, db: _db }
}
