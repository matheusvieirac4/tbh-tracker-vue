import { initializeApp, getApps } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getDatabase } from 'firebase/database'

// Use the current host as authDomain in production.
// This makes the Firebase auth iframe (/__/auth/iframe) and popup/redirect
// handler (/__/auth/handler) load from the same origin as the app, so they
// are treated as first-party by the browser. Without this, the iframe runs
// on tbhtracker.firebaseapp.com (third-party), and Chrome blocks its access
// to localStorage via third-party cookie restrictions — causing getRedirectResult
// to return null and the login to silently fail.
// The Vercel rewrite in vercel.json proxies /__/auth/* to tbhtracker.firebaseapp.com.
const authDomain = (typeof window !== 'undefined' && window.location.hostname !== 'localhost')
  ? window.location.host
  : import.meta.env.VITE_FIREBASE_AUTH_DOMAIN

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain,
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
