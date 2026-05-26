// ─── Serviço de Reparo de Vínculos usuário⟷cliente ──────────────────────────
// Percorre todos os usuários com role='client' e tenta associá-los a um
// documento de cliente no Firestore via e-mail ou cpfCnpj.
// Atualiza user.clientId E client.userId quando encontra par não vinculado.
// ─────────────────────────────────────────────────────────────────────────────
import { collection, getDocs, query, where, updateDoc, doc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { addAuditLog } from './auditService'
import type { User, Client } from '../types'

interface RepairResult {
  repaired: Array<{ userId: string; clientId: string; matchedBy: string }>
  pending: Array<{ userId: string; userName: string; reason: string }>
}

export async function repairUserClientLinks(
  actor: { id: string; name: string }
): Promise<RepairResult> {
  const result: RepairResult = { repaired: [], pending: [] }

  // ── 1. Carregar usuários com role='client' ─────────────────────────────────
  const usersSnap = await getDocs(
    query(collection(db, 'users'), where('role', '==', 'client'))
  )
  const allUsers = usersSnap.docs.map(d => ({
    id: d.id,
    ...(d.data() as Omit<User, 'id'>),
  })) as User[]

  // ── 2. Carregar todos os clientes ──────────────────────────────────────────
  const clientsSnap = await getDocs(collection(db, 'clients'))
  const allClients = clientsSnap.docs.map(d => ({
    id: d.id,
    ...(d.data() as Omit<Client, 'id'>),
  })) as Client[]

  // ── 3. Índices para busca rápida ───────────────────────────────────────────
  const clientByEmail = new Map<string, Client>()
  const clientByCpfCnpj = new Map<string, Client>()
  for (const c of allClients) {
    if (c.email) clientByEmail.set(c.email.toLowerCase().trim(), c)
    if (c.cpfCnpj) clientByCpfCnpj.set(c.cpfCnpj.replace(/\D/g, ''), c)
  }

  // ── 4. Processar cada usuário sem clientId válido ──────────────────────────
  for (const u of allUsers) {
    // Verificar se o vínculo já existe e é válido
    if (u.clientId) {
      const linked = allClients.find(c => c.id === u.clientId)
      if (linked) continue // vínculo já existe e é válido
    }

    // Tentar correspondência por e-mail
    let matched: Client | undefined
    let matchedBy = ''

    if (u.email) {
      const byEmail = clientByEmail.get(u.email.toLowerCase().trim())
      if (byEmail) {
        matched = byEmail
        matchedBy = 'email'
      }
    }

    // Se não encontrou por e-mail, tentar por CPF/CNPJ
    if (!matched && (u as unknown as Record<string, unknown>).cpfCnpj) {
      const cpf = ((u as unknown as Record<string, unknown>).cpfCnpj as string).replace(/\D/g, '')
      if (cpf) {
        const byCpf = clientByCpfCnpj.get(cpf)
        if (byCpf) {
          matched = byCpf
          matchedBy = 'cpfCnpj'
        }
      }
    }

    if (!matched) {
      result.pending.push({
        userId: u.id,
        userName: u.name,
        reason: 'Nenhuma correspondência encontrada (e-mail ou CPF/CNPJ)',
      })
      continue
    }

    // Verificar se o cliente encontrado já está vinculado a outro usuário
    if (matched.userId && matched.userId !== u.id) {
      result.pending.push({
        userId: u.id,
        userName: u.name,
        reason: `Cliente "${matched.name}" já vinculado ao usuário ${matched.userId}`,
      })
      continue
    }

    // ── Aplicar vínculo bidirecional ───────────────────────────────────────
    const now = new Date().toISOString()
    await updateDoc(doc(db, 'users', u.id), { clientId: matched.id, updatedAt: now })
    await updateDoc(doc(db, 'clients', matched.id), { userId: u.id, updatedAt: now })

    // Audit log
    await addAuditLog({
      userId: actor.id,
      userName: actor.name,
      action: 'update',
      entityType: 'user',
      entityId: u.id,
      description: `Vínculo usuário↔cliente reparado (matched by ${matchedBy}): user ${u.id} ↔ client ${matched.id}`,
    }).catch(console.error)

    result.repaired.push({ userId: u.id, clientId: matched.id, matchedBy })
  }

  return result
}
