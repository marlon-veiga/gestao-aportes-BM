// ─── Serviço de Auto-Cadastro Público ────────────────────────────────────────
// Fluxo:
//   1. Cria usuário no Firebase Auth (createUserWithEmailAndPassword)
//   2. Batch write atômico: users/{uid} + clients/{newId}
//   3. Audit logs (fire-and-forget)
//
// Segurança:
//   - Senha jamais salva no Firestore ou localStorage
//   - role sempre 'client', active sempre true
//   - status inicial 'pending' (admin precisa ativar)
// ─────────────────────────────────────────────────────────────────────────────
import { writeBatch, doc, collection } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { createAuthUser } from './authService'
import { addAuditLog } from './auditService'
import type { Strategy } from '../types'

// ── Payload de entrada ────────────────────────────────────────────────────────
export interface SelfRegisterData {
  name: string
  email: string
  password: string
  phone?: string
  cpfCnpj?: string
  initialInvestment?: number
}

// ── Resultado ─────────────────────────────────────────────────────────────────
export type SelfRegisterResult =
  | { success: true;  uid: string; clientId: string; error?: never }
  | { success: false; uid?: string; clientId?: never; error: string }

// ── Implementação ─────────────────────────────────────────────────────────────
export async function selfRegister(
  data: SelfRegisterData
): Promise<SelfRegisterResult> {
  const name  = data.name.trim()
  const email = data.email.toLowerCase().trim()
  const investment = Number(data.initialInvestment ?? 0) || 0
  const entryDate  = new Date().toISOString().slice(0, 10) // YYYY-MM-DD
  const now        = new Date().toISOString()

  // ── 1. Criar usuário no Firebase Auth ─────────────────────────────────────
  const authResult = await createAuthUser(email, data.password)

  if (authResult.error || !authResult.uid) {
    // E-mail já em uso: pode ser conta ativa ou conta excluída apenas do Firestore
    // (Firebase Auth não exclui automaticamente ao fazer soft-delete).
    // O administrador precisa remover o usuário também no Firebase Authentication Console.
    const isEmailInUse = (authResult.error ?? '').includes('já está cadastrado')
    if (isEmailInUse) {
      return {
        success: false,
        error:
          'Este e-mail já está associado a uma conta. ' +
          'Se você esqueceu a senha, use "Esqueci minha senha" na tela de login. ' +
          'Caso acredite que sua conta foi removida, entre em contato com o administrador.',
      }
    }
    return { success: false, error: authResult.error ?? 'Erro ao criar conta.' }
  }

  const uid = authResult.uid

  // ── 2. Pré-gerar referências para batch atômico ───────────────────────────
  const clientRef = doc(collection(db, 'clients'))   // ID gerado antes do write
  const userRef   = doc(db, 'users', uid)

  const clientPayload = {
    name,
    email,
    phone:    data.phone?.trim()    || null,
    cpfCnpj: data.cpfCnpj?.trim()  || null,
    entryDate,
    initialInvestment:         investment,
    currentCapital:            investment,
    strategy:                  '40_60' as Strategy,
    grossReturnPercent:        0,
    platformFeePercent:        0,
    monthlyFeePercent:         0,
    monthlyFeeFixed:           0,
    performanceFeePercent:     0,
    capitalDevolutionReinvested: false,
    status:                    'pending',
    userId:                    uid,
    createdBy:                 uid,
    createdByName:             name,
    updatedBy:                 uid,
    updatedByName:             name,
    createdAt:                 now,
    updatedAt:                 now,
  }

  const userPayload = {
    name,
    email,
    role:      'client',
    active:    true,
    clientId:  clientRef.id,
    uid,
    createdAt: now,
    updatedAt: now,
  }

  // ── 3. Batch write: users + clients (atômico) ─────────────────────────────
  try {
    const batch = writeBatch(db)
    batch.set(clientRef, clientPayload)
    batch.set(userRef,   userPayload)
    await batch.commit()
  } catch (err) {
    // Auth user criado, mas Firestore falhou.
    // Retorna UID para o caller poder fazer limpeza se necessário.
    return {
      success: false,
      uid,
      error:
        'Conta criada, mas houve um erro ao salvar os dados. ' +
        'Entre em contato com o suporte informando seu e-mail.',
    }
  }

  // ── 4. Audit logs (fire-and-forget — não bloqueia o cadastro) ─────────────
  const auditBase = {
    userId:    uid,
    userName:  name,
    userEmail: email,
    entityName: name,
    metadata:  { clientId: clientRef.id },
  }
  Promise.allSettled([
    addAuditLog({
      ...auditBase,
      action:     'create',
      entityType: 'user',
      entityId:   uid,
      description: `Auto-cadastro de usuário: ${name} (${email})`,
      after: { uid, role: 'client', clientId: clientRef.id },
    }),
    addAuditLog({
      ...auditBase,
      action:     'create',
      entityType: 'client',
      entityId:   clientRef.id,
      description: `Cadastro de cliente via auto-cadastro: ${name}`,
      after: { clientId: clientRef.id, userId: uid, status: 'pending' },
    }),
  ])

  return { success: true, uid, clientId: clientRef.id }
}
