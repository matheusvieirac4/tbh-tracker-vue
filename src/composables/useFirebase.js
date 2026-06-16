import { initializeApp, getApps } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getDatabase } from 'firebase/database'

// Use the current host as authDomain in production so the popup/redirect opens
// at the same origin (via the /__/auth/* Vercel proxy). This allows postMessage
// to work between the popup and parent window — cross-origin postMessage is blocked.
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
