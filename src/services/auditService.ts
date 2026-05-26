// ─── Serviço de Auditoria (Firestore) ────────────────────────────────────────
//
// ENABLE_AUDIT_LOGS = false → desativa escrita de logs no Firestore.
// Todas as funções de escrita tornam-se no-ops silenciosos.
// A leitura ainda funciona (dados históricos existentes) mas não grava novos.
//
export const ENABLE_AUDIT_LOGS = false

import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit,
  where,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { AuditLog, AuditAction, AuditEntityType } from '../types'

const COLLECTION = 'audit_logs'

// ── Helpers ───────────────────────────────────────────────────────────────────
function docToLog(id: string, data: Record<string, unknown>): AuditLog {
  return { ...(data as Omit<AuditLog, 'id'>), id }
}

// ── Escrita ───────────────────────────────────────────────────────────────────

export interface AddAuditLogParams {
  userId: string
  userName: string
  userEmail?: string
  action: AuditAction
  entityType: AuditEntityType
  entityId?: string
  entityName?: string
  description: string
  before?: Record<string, unknown>
  after?: Record<string, unknown>
  metadata?: Record<string, unknown>
}

export async function addAuditLog(params: AddAuditLogParams): Promise<void> {
  if (!ENABLE_AUDIT_LOGS) return   // logs desativados — no-op silencioso
  await addDoc(collection(db, COLLECTION), {
    ...params,
    createdAt: new Date().toISOString(),
  })
}

// ── Leitura ───────────────────────────────────────────────────────────────────

export async function listAuditLogs(maxItems = 500): Promise<AuditLog[]> {
  const q = query(
    collection(db, COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => docToLog(d.id, d.data() as Record<string, unknown>))
}

export async function getAuditLogsByEntity(
  entityType: AuditEntityType,
  entityId: string
): Promise<AuditLog[]> {
  const q = query(
    collection(db, COLLECTION),
    where('entityType', '==', entityType),
    where('entityId', '==', entityId),
    orderBy('createdAt', 'desc')
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => docToLog(d.id, d.data() as Record<string, unknown>))
}

export async function getAuditLogsByUser(userId: string): Promise<AuditLog[]> {
  const q = query(
    collection(db, COLLECTION),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc'),
    limit(200)
  )
  const snap = await getDocs(q)
  return snap.docs.map(d => docToLog(d.id, d.data() as Record<string, unknown>))
}

// ── Listener em tempo real ────────────────────────────────────────────────────

export function subscribeToAuditLogs(
  callback: (logs: AuditLog[]) => void,
  maxItems = 200,
  onError?: (err: Error) => void
): Unsubscribe {
  if (!ENABLE_AUDIT_LOGS) {
    // logs desativados — retorna no-op e avisa com array vazio
    callback([])
    return () => undefined
  }
  const q = query(
    collection(db, COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  )
  return onSnapshot(
    q,
    snap => {
      const logs = snap.docs.map(d => docToLog(d.id, d.data() as Record<string, unknown>))
      callback(logs)
    },
    err => onError?.(err)
  )
}
