// ─── Serviço de Clientes (Firestore) ─────────────────────────────────────────
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { Client } from '../types'

const COLLECTION = 'clients'

// ── Helpers ───────────────────────────────────────────────────────────────────
function docToClient(id: string, data: Record<string, unknown>): Client {
  return { ...(data as Omit<Client, 'id'>), id }
}

/** Remove chaves com valor `undefined` para evitar erros no Firestore SDK v9 */
function sanitizeForFirestore<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined)
  ) as Partial<T>
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

export async function getClient(id: string): Promise<Client | null> {
  const snap = await getDoc(doc(db, COLLECTION, id))
  if (!snap.exists()) return null
  return docToClient(snap.id, snap.data() as Record<string, unknown>)
}

export async function listClients(): Promise<Client[]> {
  const snap = await getDocs(query(collection(db, COLLECTION), orderBy('name')))
  return snap.docs.map(d => docToClient(d.id, d.data() as Record<string, unknown>))
}

export async function createClient(
  data: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>,
  createdBy: string,
  createdByName: string
): Promise<Client> {
  const now = new Date().toISOString()
  const payload = {
    ...data,
    createdBy,
    createdByName,
    updatedBy: createdBy,
    updatedByName: createdByName,
    createdAt: now,
    updatedAt: now,
  }
  const ref = await addDoc(collection(db, COLLECTION), payload)
  return { ...payload, id: ref.id }
}

export async function updateClient(
  id: string,
  data: Partial<Client>,
  updatedBy: string,
  updatedByName: string
): Promise<void> {
  await updateDoc(doc(db, COLLECTION, id), {
    ...sanitizeForFirestore(data as Record<string, unknown>),
    updatedBy,
    updatedByName,
    updatedAt: new Date().toISOString(),
  })
}

export async function deleteClient(id: string): Promise<void> {
  await deleteDoc(doc(db, COLLECTION, id))
}

// ── Listener em tempo real ────────────────────────────────────────────────────

export function subscribeToClients(
  callback: (clients: Client[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, COLLECTION), orderBy('name'))
  return onSnapshot(
    q,
    snap => {
      const clients = snap.docs.map(d =>
        docToClient(d.id, d.data() as Record<string, unknown>)
      )
      callback(clients)
    },
    err => onError?.(err)
  )
}

/** Listener apenas dos clientes de um clientId (área do cliente) */
export function subscribeToClientById(
  clientId: string,
  callback: (client: Client | null) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, COLLECTION, clientId),
    snap => {
      if (!snap.exists()) { callback(null); return }
      callback(docToClient(snap.id, snap.data() as Record<string, unknown>))
    },
    err => onError?.(err)
  )
}
