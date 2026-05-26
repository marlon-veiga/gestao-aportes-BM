/**
 * Script de seed — cria o usuário admin_master no Firebase Auth + Firestore
 * Usa firebase-admin (Admin SDK) para bypassar as regras de segurança do Firestore.
 *
 * Uso: node scripts/seed.mjs
 */

import { initializeApp, cert } from 'firebase-admin/app'
import { getAuth }             from 'firebase-admin/auth'
import { getFirestore }        from 'firebase-admin/firestore'
import { readFileSync, existsSync } from 'fs'
import { resolve, dirname }    from 'path'
import { fileURLToPath }       from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const SA_PATH   = resolve(__dirname, 'service-account.json')

if (!existsSync(SA_PATH)) {
  console.error('\n❌ Arquivo scripts/service-account.json não encontrado.')
  console.error('   Execute o setup novamente para gerar a chave de serviço.\n')
  process.exit(1)
}

// ── Configuração do admin master ───────────────────────────────────────────────
const ADMIN_EMAIL    = 'marlonvds20@outlook.com'
const ADMIN_PASSWORD = 'Palhoca@2020'
const ADMIN_NAME     = 'Marlon'

// ── Inicializa Firebase Admin SDK ─────────────────────────────────────────────
const serviceAccount = JSON.parse(readFileSync(SA_PATH, 'utf-8'))
initializeApp({ credential: cert(serviceAccount) })

const adminAuth = getAuth()
const adminDb   = getFirestore()

async function seed() {
  console.log('\n🌱 Iniciando seed do admin master...\n')

  let uid

  // 1. Cria ou recupera usuário no Firebase Auth
  try {
    const userRecord = await adminAuth.createUser({
      email:         ADMIN_EMAIL,
      password:      ADMIN_PASSWORD,
      displayName:   ADMIN_NAME,
      emailVerified: true,
    })
    uid = userRecord.uid
    console.log(`✅ Usuário criado no Firebase Auth: ${uid}`)
  } catch (err) {
    if (err.code === 'auth/email-already-exists') {
      const userRecord = await adminAuth.getUserByEmail(ADMIN_EMAIL)
      uid = userRecord.uid
      console.log(`ℹ️  Usuário já existe no Auth (uid: ${uid})`)
    } else {
      console.error('❌ Erro ao criar usuário no Auth:', err.message)
      process.exit(1)
    }
  }

  // 2. Cria ou atualiza perfil no Firestore (Admin SDK bypassa regras)
  const userRef  = adminDb.collection('users').doc(uid)
  const existing = await userRef.get()

  if (existing.exists) {
    console.log('ℹ️  Perfil já existe no Firestore — atualizando role para admin_master...')
    await userRef.update({ role: 'admin_master', active: true, updatedAt: new Date().toISOString() })
  } else {
    await userRef.set({
      uid,
      name:          ADMIN_NAME,
      email:         ADMIN_EMAIL,
      role:          'admin_master',
      active:        true,
      createdAt:     new Date().toISOString(),
      updatedAt:     new Date().toISOString(),
      createdBy:     'seed',
      createdByName: 'Script de Seed',
    })
    console.log('✅ Perfil criado no Firestore.')
  }

  console.log('\n🎉 Seed concluído com sucesso!')
  console.log(`   E-mail:  ${ADMIN_EMAIL}`)
  console.log(`   Senha:   ${ADMIN_PASSWORD}`)
  console.log(`   Role:    admin_master`)
  console.log('\n⚠️  Altere a senha após o primeiro login!\n')
  process.exit(0)
}

seed().catch(err => {
  console.error('\n❌ Erro fatal:', err)
  process.exit(1)
})
