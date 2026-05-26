// ─── Utilitários de permissão ────────────────────────────────────────────────
import type { User, UserRole } from '../types'

// ─── Helpers baseados apenas em role (legado / uso simples) ─────────────────

export function canWrite(role: UserRole | undefined): boolean {
  return role === 'admin_master'
}

export function canRead(role: UserRole | undefined): boolean {
  return role === 'admin_master' || role === 'admin_view'
}

export function isAdmin(role: UserRole | undefined): boolean {
  return role === 'admin_master' || role === 'admin_view'
}

export function isAdminMaster(role: UserRole | undefined): boolean {
  return role === 'admin_master'
}

export function isClient(role: UserRole | undefined): boolean {
  return role === 'client'
}

/** Verifica se o usuário pode acessar dados de um cliente específico */
export function canAccessClient(
  role: UserRole | undefined,
  userClientId: string | undefined,
  targetClientId: string
): boolean {
  if (isAdmin(role)) return true
  if (isClient(role)) return userClientId === targetClientId
  return false
}

/** Verifica se o usuário pode gerenciar outros usuários */
export function canManageUsers(role: UserRole | undefined): boolean {
  return role === 'admin_master'
}

/** Verifica se o usuário pode ver logs de auditoria */
export function canViewAuditLogs(role: UserRole | undefined): boolean {
  return isAdmin(role)
}

/** Verifica se o usuário pode exportar relatórios */
export function canExport(role: UserRole | undefined): boolean {
  return isAdmin(role)
}

/** Verifica se o usuário pode fazer upload de documentos */
export function canUploadDocuments(role: UserRole | undefined): boolean {
  return role === 'admin_master'
}

/** Retorna o label amigável do role */
export function roleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    admin_master: 'Administrador Master',
    admin_view: 'Administrador (Leitura)',
    client: 'Cliente',
    socio_view: 'Sócio Consulta',
  }
  return labels[role] ?? role
}

// ─── Helpers completos baseados no objeto User (dupla visão) ─────────────────

/**
 * Verifica se o usuário possui um determinado role.
 * Considera tanto `role` principal quanto o array `roles` para suporte à dupla visão.
 */
export function hasRole(user: User | null | undefined, role: UserRole): boolean {
  if (!user) return false
  if (user.role === role) return true
  if (user.roles?.includes(role)) return true
  return false
}

/**
 * Verifica se o usuário possui uma permissão granular.
 * Ex: hasPermission(user, 'admin_read')
 */
export function hasPermission(user: User | null | undefined, permission: string): boolean {
  if (!user) return false
  return user.permissions?.includes(permission) ?? false
}

/**
 * Verifica se o usuário pode acessar a área do cliente.
 * Requer role === 'client' (principal ou em roles[]) E clientId preenchido.
 */
export function canAccessClientArea(user: User | null | undefined): boolean {
  if (!user) return false
  const isClientRole = user.role === 'client' || (user.roles?.includes('client') ?? false)
  return isClientRole && !!user.clientId
}

/**
 * Verifica se o usuário pode acessar o painel admin em modo leitura.
 * admin_master, admin_view, ou client com permissions['admin_read'] ou roles['admin_view'].
 */
export function canAccessAdminRead(user: User | null | undefined): boolean {
  if (!user) return false
  if (user.role === 'admin_master' || user.role === 'admin_view') return true
  if (user.roles?.includes('admin_master') || user.roles?.includes('admin_view')) return true
  if (user.permissions?.includes('admin_read')) return true
  return false
}

/**
 * Verifica se o usuário pode escrever dados administrativos.
 * Apenas admin_master (role principal ou em roles[]).
 */
export function canWriteAdmin(user: User | null | undefined): boolean {
  if (!user) return false
  return user.role === 'admin_master' || (user.roles?.includes('admin_master') ?? false)
}

/**
 * Retorna uma string descrevendo as visões disponíveis para o usuário.
 * Útil para debug e labels de interface.
 */
export function getUserAccessLabel(user: User | null | undefined): string {
  if (!user) return 'Sem acesso'
  const parts: string[] = []
  if (canAccessAdminRead(user)) {
    parts.push(user.role === 'admin_master' ? 'Admin Master' : 'Admin Consulta')
  }
  if (canAccessClientArea(user)) {
    parts.push('Área do Cliente')
  }
  return parts.join(' · ') || roleLabel(user.role)
}
