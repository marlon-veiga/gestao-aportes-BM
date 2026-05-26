// ─── Serviço de Usuários (Firestore) ─────────────────────────────────────────
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
} from 'firebase/firestore'
import { initializeApp, deleteApp, getApps } from 'firebase/app'
import {
  getAuth,
  createUserWithEmailAndPassword,
} from 'firebase/auth'
import { db } from '../lib/firebase'
import type { User, UserRole } from '../types'

const COLLECTION = 'users'

// ── Helpers de conversão ──────────────────────────────────────────────────────
function docToUser(id: string, data: Record<string, unknown>): User {
  return {
    id,
    name:     (data.name as string)     ?? '',
    email:    (data.email as string)    ?? '',
    role:     (data.role as UserRole)   ?? 'client',
    active:   (data.active as boolean)  ?? true,
    clientId: (data.clientId as string | undefined),
    avatar:   (data.avatar as string | undefined),
  }
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

/** Busca perfil por UID (mesmo id do documento) */
export async function getUserProfile(uid: string): Promise<User | null> {
  const snap = await getDoc(doc(db, COLLECTION, uid))
  if (!snap.exists()) return null
  return docToUser(snap.id, snap.data() as Record<string, unknown>)
}

/** Cria ou substitui perfil do usuário */
export async function createUserProfile(
  uid: string,
  data: Omit<User, 'id'> & { createdBy?: string; createdByName?: string }
): Promise<void> {
  await setDoc(doc(db, COLLECTION, uid), {
    ...data,
    uid,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  })
}

/**
 * Cria um usuário no Firebase Auth usando uma app secundária (sem deslogar o admin)
 * e depois salva o perfil no Firestore.
 */
export async function adminCreateUser(
  email: string,
  password: string,
  profile: Omit<User, 'id'>,
  createdBy: string,
  createdByName: string
): Promise<{ uid: string; error?: never } | { uid?: never; error: string }> {
  // Recupera config do app principal
  const mainApp = getApps().find(a => a.name === '[DEFAULT]')
  if (!mainApp) return { error: 'App Firebase não inicializado.' }

  const secondaryAppName = `secondary_${Date.now()}`
  let secondaryApp
  try {
    // Usa mesma config da app principal
    secondaryApp = initializeApp(mainApp.options, secondaryAppName)
    const secondaryAuth = getAuth(secondaryApp)
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password)
    const uid = cred.user.uid

    // Salva perfil no Firestore
    await createUserProfile(uid, {
      ...profile,
      createdBy,
      createdByName,
    })

    return { uid }
  } catch (err) {
    const code = (err as { code?: string })?.code ?? ''
    const messages: Record<string, string> = {
      'auth/email-already-in-use': 'Este e-mail já está cadastrado.',
      'auth/weak-password':        'A senha deve ter pelo menos 6 caracteres.',
      'auth/invalid-email':        'E-mail inválido.',
    }
    return { error: messages[code] ?? 'Erro ao criar usuário.' }
  } finally {
    if (secondaryApp) await deleteApp(secondaryApp)
  }
}

/** Atualiza campos específicos do perfil */
export async function updateUserProfile(
  uid: string,
  data: Partial<User> & { updatedBy?: string; updatedByName?: string }
): Promise<void> {
  await updateDoc(doc(db, COLLECTION, uid), {
    ...data,
    updatedAt: new Date().toISOString(),
  })
}

/** Lista todos os usuários (apenas admin_master) */
export async function listUsers(): Promise<User[]> {
  const snap = await getDocs(collection(db, COLLECTION))
  return snap.docs.map(d => docToUser(d.id, d.data() as Record<string, unknown>))
}

/** Ativa/desativa usuário */
export async function setUserActive(
  uid: string,
  active: boolean,
  updatedBy: string,
  updatedByName: string
): Promise<void> {
  await updateDoc(doc(db, COLLECTION, uid), {
    active,
    updatedBy,
    updatedByName,
    updatedAt: new Date().toISOString(),
  })
}

/** Altera role do usuário (apenas admin_master) */
export async function setUserRole(
  uid: string,
  role: UserRole,
  updatedBy: string,
  updatedByName: string
): Promise<void> {
  await updateDoc(doc(db, COLLECTION, uid), {
    role,
    updatedBy,
    updatedByName,
    updatedAt: new Date().toISOString(),
  })
}

/** Vincula um clientId ao usuário */
export async function linkClientId(
  uid: string,
  clientId: string,
  updatedBy: string,
  updatedByName: string
): Promise<void> {
  await updateDoc(doc(db, COLLECTION, uid), {
    clientId,
    updatedBy,
    updatedByName,
    updatedAt: new Date().toISOString(),
  })
}

/** Remove vínculo de clientId */
export async function unlinkClientId(
  uid: string,
  updatedBy: string,
  updatedByName: string
): Promise<void> {
  await updateDoc(doc(db, COLLECTION, uid), {
    clientId: null,
    updatedBy,
    updatedByName,
    updatedAt: new Date().toISOString(),
  })
}

/** Deleta documento do usuário no Firestore (não deleta Firebase Auth) */
export async function deleteUserProfile(uid: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION, uid))
}

/** Verifica se já existe ao menos um admin_master cadastrado */
export async function hasAdminMaster(): Promise<boolean> {
  const q = query(
    collection(db, COLLECTION),
    where('role', '==', 'admin_master'),
    where('active', '==', true)
  )
  const snap = await getDocs(q)
  return !snap.empty
}
