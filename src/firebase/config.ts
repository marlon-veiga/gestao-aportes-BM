// ─── Firebase Configuration ───────────────────────────────────────────────────
// Para ativar o Firebase, substitua os valores abaixo pelas suas credenciais
// e descomente as linhas de inicialização.
//
// Acesse: https://console.firebase.google.com
// 1. Crie um projeto chamado "gfi-gestao"
// 2. Adicione um app Web
// 3. Copie as credenciais para cá
// 4. Ative Firestore Database e Authentication (Email/Password)

import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'
import { getStorage } from 'firebase/storage'

// ⚠️ Substitua com as credenciais reais do seu projeto Firebase
const firebaseConfig = {
  apiKey: 'COLE_SUA_API_KEY_AQUI',
  authDomain: 'COLE_SEU_AUTH_DOMAIN_AQUI',
  projectId: 'COLE_SEU_PROJECT_ID_AQUI',
  storageBucket: 'COLE_SEU_STORAGE_BUCKET_AQUI',
  messagingSenderId: 'COLE_SEU_MESSAGING_SENDER_ID_AQUI',
  appId: 'COLE_SEU_APP_ID_AQUI',
}

// Flag para controlar se o Firebase está configurado
export const FIREBASE_CONFIGURED =
  firebaseConfig.apiKey !== 'COLE_SUA_API_KEY_AQUI'

let app: ReturnType<typeof initializeApp> | null = null
let db: ReturnType<typeof getFirestore> | null = null
let auth: ReturnType<typeof getAuth> | null = null
let storage: ReturnType<typeof getStorage> | null = null

if (FIREBASE_CONFIGURED) {
  app = initializeApp(firebaseConfig)
  db = getFirestore(app)
  auth = getAuth(app)
  storage = getStorage(app)
  console.log('✅ Firebase inicializado com sucesso')
} else {
  console.info('ℹ️ Firebase não configurado — operando com dados locais (mock)')
}

export { db, auth, storage }
export default app

// ─── Coleções Firestore ───────────────────────────────────────────────────────
// Nomes das coleções para manter consistência
export const COLLECTIONS = {
  USERS: 'users',
  CLIENTS: 'clients',
  CLOSINGS: 'monthly_closings',
  OPERATIONAL: 'operational_entries',
} as const
