// ─── Inicialização Firebase ──────────────────────────────────────────────────
// As variáveis de ambiente são definidas em .env.local (não versionado)
// Copie .env.example para .env.local e preencha com os dados do seu projeto.

import { initializeApp, getApps, getApp } from 'firebase/app'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getStorage, connectStorageEmulator } from 'firebase/storage'

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId:         import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket:     import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
}

// Evita reinicializar em HMR (Hot Module Replacement do Vite)
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp()

export const auth    = getAuth(app)
export const db      = getFirestore(app)
export const storage = getStorage(app)

// ── Emuladores locais (opcional, para desenvolvimento offline) ────────────────
// Para usar emuladores, rode: firebase emulators:start
// e descomente o bloco abaixo:
//
// if (import.meta.env.DEV && import.meta.env.VITE_USE_EMULATORS === 'true') {
//   connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true })
//   connectFirestoreEmulator(db, 'localhost', 8080)
//   connectStorageEmulator(storage, 'localhost', 9199)
// }

export default app
