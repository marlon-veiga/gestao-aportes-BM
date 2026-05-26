// ─── Serviço de Exclusão / Inativação ─────────────────────────────────────────
import {
  doc,
  getDoc,
  getDocs,
  updateDoc,
  writeBatch,
  collection,
  addDoc,
  deleteField,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import { addAuditLog } from './auditService'

interface Actor {
  id: string
  name: string
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function chunkArray<T>(arr: T[], size: number): T[][] {
  const result: T[][] = []
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size))
  }
  return result
}

async function deleteCollectionDocs(col: string): Promise<void> {
  const snap = await getDocs(collection(db, col))
  for (const chunk of chunkArray(snap.docs.map(d => d.ref), 500)) {
    const batch = writeBatch(db)
    chunk.forEach(ref => batch.delete(ref))
    await batch.commit()
  }
}

// ─── Soft Delete: Usuário → Cliente ──────────────────────────────────────────

/**
 * Soft-deleta um usuário (active=false, isDeleted=true) e, se houver clientId,
 * soft-deleta também o cliente vinculado. Operação atômica via writeBatch.
 */
export async function softDeleteUserAndLinkedClient(
  uid: string,
  actor: Actor
): Promise<void> {
  const now = new Date().toISOString()

  const userSnap = await getDoc(doc(db, 'users', uid))
  if (!userSnap.exists()) throw new Error('Usuário não encontrado.')

  const userData = userSnap.data() as Record<string, unknown>
  const clientId = userData.clientId as string | undefined
  const userName = userData.name as string

  const batch = writeBatch(db)

  batch.update(doc(db, 'users', uid), {
    active: false,
    isDeleted: true,
    deletedAt: now,
    deletedBy: actor.id,
    deletedByName: actor.name,
    updatedAt: now,
    updatedBy: actor.id,
    updatedByName: actor.name,
  })

  if (clientId) {
    batch.update(doc(db, 'clients', clientId), {
      status: 'inactive',
      isDeleted: true,
      deletedAt: now,
      deletedBy: actor.id,
      deletedByName: actor.name,
      updatedAt: now,
      updatedBy: actor.id,
      updatedByName: actor.name,
    })
  }

  await batch.commit()

  // Audit logs (fire-and-forget)
  addAuditLog({
    userId: actor.id,
    userName: actor.name,
    action: 'deactivate',
    entityType: 'user',
    entityId: uid,
    entityName: userName,
    description: `Usuário "${userName}" inativado por ${actor.name}`,
  }).catch(console.error)

  if (clientId) {
    addAuditLog({
      userId: actor.id,
      userName: actor.name,
      action: 'deactivate',
      entityType: 'client',
      entityId: clientId,
      entityName: userName,
      description: `Cliente vinculado a "${userName}" inativado por ${actor.name}`,
    }).catch(console.error)
  }
}

// ─── Soft Delete: Cliente → Usuário ──────────────────────────────────────────

/**
 * Soft-deleta um cliente (status=inactive, isDeleted=true) e, se houver userId,
 * soft-deleta também o usuário vinculado. Operação atômica via writeBatch.
 */
export async function softDeleteClientAndLinkedUser(
  clientId: string,
  actor: Actor
): Promise<void> {
  const now = new Date().toISOString()

  const clientSnap = await getDoc(doc(db, 'clients', clientId))
  if (!clientSnap.exists()) throw new Error('Cliente não encontrado.')

  const clientData = clientSnap.data() as Record<string, unknown>
  const userId = clientData.userId as string | undefined
  const clientName = clientData.name as string

  const batch = writeBatch(db)

  batch.update(doc(db, 'clients', clientId), {
    status: 'inactive',
    isDeleted: true,
    deletedAt: now,
    deletedBy: actor.id,
    deletedByName: actor.name,
    updatedAt: now,
    updatedBy: actor.id,
    updatedByName: actor.name,
  })

  if (userId) {
    batch.update(doc(db, 'users', userId), {
      active: false,
      isDeleted: true,
      deletedAt: now,
      deletedBy: actor.id,
      deletedByName: actor.name,
      updatedAt: now,
      updatedBy: actor.id,
      updatedByName: actor.name,
    })
  }

  await batch.commit()

  addAuditLog({
    userId: actor.id,
    userName: actor.name,
    action: 'deactivate',
    entityType: 'client',
    entityId: clientId,
    entityName: clientName,
    description: `Cliente "${clientName}" inativado por ${actor.name}`,
  }).catch(console.error)

  if (userId) {
    addAuditLog({
      userId: actor.id,
      userName: actor.name,
      action: 'deactivate',
      entityType: 'user',
      entityId: userId,
      entityName: clientName,
      description: `Usuário vinculado a "${clientName}" inativado por ${actor.name}`,
    }).catch(console.error)
  }
}

// ─── Reset de Banco de Dados ──────────────────────────────────────────────────

interface AdminInfo extends Actor {
  email: string
}

/**
 * Reseta o banco de dados:
 * - Grava log permanente em system_logs
 * - Apaga clients, closings, audit_logs, documents, acceptances
 * - Apaga todos os users EXCETO o admin atual
 * - Atualiza o perfil do admin para estado limpo
 */
export async function resetDatabase(admin: AdminInfo): Promise<void> {
  const now = new Date().toISOString()

  // 1. Log permanente em system_logs (nunca deletado)
  await addDoc(collection(db, 'system_logs'), {
    type: 'database_reset',
    performedBy: admin.id,
    performedByName: admin.name,
    performedByEmail: admin.email,
    resetAt: now,
    description: `Reset completo do banco por ${admin.name} (${admin.email})`,
  })

  // 2. Apaga coleções operacionais
  for (const col of ['clients', 'closings', 'audit_logs', 'documents', 'acceptances']) {
    await deleteCollectionDocs(col)
  }

  // 3. Apaga todos os usuários exceto o admin atual
  const usersSnap = await getDocs(collection(db, 'users'))
  const otherUserRefs = usersSnap.docs
    .filter(d => d.id !== admin.id)
    .map(d => d.ref)

  for (const chunk of chunkArray(otherUserRefs, 500)) {
    const batch = writeBatch(db)
    chunk.forEach(ref => batch.delete(ref))
    await batch.commit()
  }

  // 4. Reseta perfil do admin para estado limpo
  await updateDoc(doc(db, 'users', admin.id), {
    name: admin.name,
    email: admin.email,
    role: 'admin_master',
    active: true,
    isDeleted: false,
    deletedAt: deleteField(),
    deletedBy: deleteField(),
    deletedByName: deleteField(),
    clientId: deleteField(),
    updatedAt: now,
    updatedBy: admin.id,
    updatedByName: admin.name,
  })
}
