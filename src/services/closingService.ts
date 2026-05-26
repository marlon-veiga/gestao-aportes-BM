// ─── Serviço de Fechamentos Mensais (Firestore) ───────────────────────────────
import {
  collection,
  doc,
  getDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { MonthlyClosing, ClosingStatus } from '../types'

const COLLECTION = 'closings'

// ── Helpers ───────────────────────────────────────────────────────────────────
function docToClosing(id: string, data: Record<string, unknown>): MonthlyClosing {
  return { ...(data as Omit<MonthlyClosing, 'id'>), id }
}

// ── Validações de negócio ─────────────────────────────────────────────────────

/** [R-CLOSING] Verifica se já existe um fechamento 'completed' para clientId+referenceMonth */
export async function checkDuplicateCompleted(
  clientId: string,
  referenceMonth: string,
  excludeId?: string
): Promise<boolean> {
  const q = query(
    collection(db, COLLECTION),
    where('clientId', '==', clientId),
    where('referenceMonth', '==', referenceMonth),
    where('status', '==', 'completed')
  )
  const snap = await getDocs(q)
  const docs = snap.docs.filter(d => d.id !== excludeId)
  return docs.length > 0
}

// ── CRUD ──────────────────────────────────────────────────────────────────────

export async function getClosing(id: string): Promise<MonthlyClosing | null> {
  const snap = await getDoc(doc(db, COLLECTION, id))
  if (!snap.exists()) return null
  return docToClosing(snap.id, snap.data() as Record<string, unknown>)
}

export async function listClosings(): Promise<MonthlyClosing[]> {
  const snap = await getDocs(
    query(collection(db, COLLECTION), orderBy('referenceMonth', 'desc'))
  )
  return snap.docs.map(d => docToClosing(d.id, d.data() as Record<string, unknown>))
}

export async function getClientClosingsList(clientId: string): Promise<MonthlyClosing[]> {
  const snap = await getDocs(
    query(
      collection(db, COLLECTION),
      where('clientId', '==', clientId),
      orderBy('referenceMonth', 'desc')
    )
  )
  return snap.docs.map(d => docToClosing(d.id, d.data() as Record<string, unknown>))
}

export async function createClosing(
  data: Omit<MonthlyClosing, 'id' | 'createdAt' | 'updatedAt'>,
  createdBy: string,
  createdByName: string
): Promise<MonthlyClosing> {
  // Se for completar, valida duplicata
  if (data.status === 'completed') {
    const hasDuplicate = await checkDuplicateCompleted(data.clientId, data.referenceMonth)
    if (hasDuplicate) {
      throw new Error(
        `Já existe um fechamento concluído para ${data.clientId} em ${data.referenceMonth}. Use retificação.`
      )
    }
  }

  const now = new Date().toISOString()
  const payload: Omit<MonthlyClosing, 'id'> = {
    ...data,
    createdBy,
    createdByName,
    updatedBy: createdBy,
    updatedByName: createdByName,
    ...(data.status === 'completed'
      ? { completedAt: now, completedBy: createdBy, completedByName: createdByName }
      : {}),
    createdAt: now,
    updatedAt: now,
  }
  const ref = await addDoc(collection(db, COLLECTION), payload)
  return { ...payload, id: ref.id }
}

export async function updateClosing(
  id: string,
  data: Partial<MonthlyClosing>,
  updatedBy: string,
  updatedByName: string
): Promise<void> {
  const now = new Date().toISOString()

  // Se estiver concluindo, valida duplicata
  if (data.status === 'completed') {
    const current = await getClosing(id)
    if (current && current.status !== 'completed') {
      const hasDuplicate = await checkDuplicateCompleted(
        current.clientId,
        current.referenceMonth,
        id
      )
      if (hasDuplicate) {
        throw new Error(
          `Já existe um fechamento concluído para este cliente/mês. Use retificação.`
        )
      }
    }
  }

  const completedFields =
    data.status === 'completed'
      ? { completedAt: now, completedBy: updatedBy, completedByName: updatedByName }
      : {}

  await updateDoc(doc(db, COLLECTION, id), {
    ...data,
    ...completedFields,
    updatedBy,
    updatedByName,
    updatedAt: now,
  })
}

/** Retificação: cria um novo fechamento marcado como retificação do anterior */
export async function rectifyClosing(
  originalId: string,
  newData: Omit<MonthlyClosing, 'id' | 'createdAt' | 'updatedAt' | 'isRectification' | 'rectifiesClosingId'>,
  rectificationReason: string,
  createdBy: string,
  createdByName: string
): Promise<MonthlyClosing> {
  // Marca o original como 'review'
  await updateDoc(doc(db, COLLECTION, originalId), {
    status: 'review' as ClosingStatus,
    updatedBy: createdBy,
    updatedByName: createdByName,
    updatedAt: new Date().toISOString(),
  })

  // Cria o fechamento retificador
  return createClosing(
    {
      ...newData,
      isRectification: true,
      rectifiesClosingId: originalId,
      rectificationReason,
      status: 'completed',
    },
    createdBy,
    createdByName
  )
}

// ── Listener em tempo real ────────────────────────────────────────────────────

export function subscribeToClosings(
  callback: (closings: MonthlyClosing[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, COLLECTION), orderBy('referenceMonth', 'desc'))
  return onSnapshot(
    q,
    snap => {
      const closings = snap.docs.map(d =>
        docToClosing(d.id, d.data() as Record<string, unknown>)
      )
      callback(closings)
    },
    err => onError?.(err)
  )
}

// ── Estorno / Cancelamento ────────────────────────────────────────────────────

/**
 * Estorna um fechamento concluído (status → 'reversed', reverte capital do cliente)
 * ou cancela um fechamento não-concluído (status → 'cancelled').
 * Regra: se 'completed', só pode estornar o fechamento mais recente concluído do cliente.
 */
export async function reverseOrCancelClosing(
  closingId: string,
  actor: { id: string; name: string },
  reason: string
): Promise<{ reversalType: 'cancelled' | 'reversed'; capitalReverted?: number }> {
  const closing = await getClosing(closingId)
  if (!closing) throw new Error('Fechamento não encontrado.')

  const now = new Date().toISOString()

  // Fechamento não-concluído: apenas cancela
  if (closing.status !== 'completed') {
    await updateDoc(doc(db, COLLECTION, closingId), {
      status: 'cancelled' as ClosingStatus,
      isDeleted: true,
      deletedAt: now,
      deletedBy: actor.id,
      deletedByName: actor.name,
      reversalReason: reason || 'Cancelado pelo administrador',
      updatedBy: actor.id,
      updatedByName: actor.name,
      updatedAt: now,
    })
    return { reversalType: 'cancelled' }
  }

  // Fechamento concluído: verifica se é o mais recente concluído deste cliente
  const moreRecentSnap = await getDocs(
    query(
      collection(db, COLLECTION),
      where('clientId', '==', closing.clientId),
      where('status', '==', 'completed'),
      where('referenceMonth', '>', closing.referenceMonth)
    )
  )

  if (!moreRecentSnap.empty) {
    const months = moreRecentSnap.docs
      .map(d => (d.data() as Record<string, unknown>).referenceMonth as string)
      .sort()
      .reverse()
      .join(', ')
    throw new Error(
      `Não é possível estornar: existem fechamentos concluídos mais recentes (${months}). Estorne-os primeiro.`
    )
  }

  // Procede com estorno
  await updateDoc(doc(db, COLLECTION, closingId), {
    status: 'reversed' as ClosingStatus,
    reversedAt: now,
    reversedBy: actor.id,
    reversedByName: actor.name,
    reversalReason: reason,
    updatedBy: actor.id,
    updatedByName: actor.name,
    updatedAt: now,
  })

  // Capital Atual é informado manualmente no fechamento — não reverte client.currentCapital
  return { reversalType: 'reversed' }
}

export function subscribeToClientClosings(
  clientId: string,
  callback: (closings: MonthlyClosing[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, COLLECTION),
    where('clientId', '==', clientId),
    orderBy('referenceMonth', 'desc')
  )
  return onSnapshot(
    q,
    snap => {
      const closings = snap.docs.map(d =>
        docToClosing(d.id, d.data() as Record<string, unknown>)
      )
      callback(closings)
    },
    err => onError?.(err)
  )
}
