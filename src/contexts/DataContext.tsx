import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import type { Client, MonthlyClosing, OperationalActionType, UserRecord, AuditLog, User } from '../types'
import { useAuth } from './AuthContext'

// ── Serviços Firestore ────────────────────────────────────────────────────────
import {
  subscribeToClients,
  subscribeToClientById,
  createClient as fsCreateClient,
  updateClient as fsUpdateClient,
} from '../services/clientService'

import {
  subscribeToClosings,
  subscribeToClientClosings,
  createClosing as fsCreateClosing,
  updateClosing as fsUpdateClosing,
  reverseOrCancelClosing as fsReverseOrCancelClosing,
} from '../services/closingService'

import {
  subscribeToAuditLogs,
  addAuditLog,
} from '../services/auditService'

import {
  listUsers,
  createUserProfile,
  updateUserProfile,
  setUserActive,
  setUserRole,
  linkClientId,
} from '../services/userService'

import {
  softDeleteUserAndLinkedClient,
  softDeleteClientAndLinkedUser,
} from '../services/deleteService'

// ── Interface ─────────────────────────────────────────────────────────────────
interface DataContextValue {
  isLoadingData: boolean
  refreshData: () => void   // força recarga manual (para botão Atualizar)

  // Clientes
  clients: Client[]
  getClient: (id: string) => Client | undefined
  addClient: (client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>) => Promise<Client>
  updateClient: (id: string, data: Partial<Client>) => Promise<void>
  deleteClient: (id: string) => Promise<void>

  // Fechamentos
  closings: MonthlyClosing[]
  getClientClosings: (clientId: string) => MonthlyClosing[]
  addClosing: (closing: Omit<MonthlyClosing, 'id' | 'createdAt' | 'updatedAt'>) => Promise<MonthlyClosing>
  updateClosing: (id: string, data: Partial<MonthlyClosing>) => Promise<void>
  deleteClosing: (id: string, reason: string) => Promise<{ reversalType: 'cancelled' | 'reversed'; capitalReverted?: number }>

  // Audit / extrato (substitui operationalEntries)
  auditLogs: AuditLog[]
  addEntry: (
    userId: string,
    userName: string,
    actionType: OperationalActionType,
    description: string,
    options?: { clientId?: string; clientName?: string; amount?: number; [key: string]: unknown }
  ) => Promise<void>
  clearEntries: () => void  // no-op nesta versão (mantido por compatibilidade)

  // Usuários (admin master)
  users: UserRecord[]
  addUser: (user: Omit<UserRecord, 'id'>) => Promise<UserRecord>
  updateUser: (id: string, data: Partial<UserRecord>) => Promise<void>
  deleteUser: (id: string) => Promise<void>
  refreshUsers: () => Promise<void>
}

const DataContext = createContext<DataContextValue | null>(null)

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user: authUser } = useAuth()

  const [clients, setClients]     = useState<Client[]>([])
  const [closings, setClosings]   = useState<MonthlyClosing[]>([])
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([])
  const [users, setUsers]         = useState<UserRecord[]>([])
  const [isLoadingData, setIsLoadingData] = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  // Ref para evitar múltiplos subscribes
  const unsubs = useRef<Array<() => void>>([])

  // ── Subscriptions Firestore em tempo real ──────────────────────────────────
  useEffect(() => {
    if (!authUser) {
      setClients([])
      setClosings([])
      setAuditLogs([])
      setUsers([])
      setIsLoadingData(false)
      return
    }

    setIsLoadingData(true)
    // socio_view, admin_master e admin_view têm acesso admin às coleções completas
    const hasAdminAccess =
      authUser.role === 'admin_master' ||
      authUser.role === 'admin_view' ||
      authUser.role === 'socio_view' ||
      (authUser.permissions?.includes('admin_read') ?? false)

    if (hasAdminAccess) {
      // ── Admins: subscriptions completas ────────────────────────────────────
      let resolved = 0
      const total = 3
      function checkDone() {
        resolved++
        if (resolved >= total) setIsLoadingData(false)
      }

      const unsubClients = subscribeToClients(
        data => { setClients(data.filter(c => !c.isDeleted)); checkDone() },
        err => { console.error('clients:', err); checkDone() }
      )
      const unsubClosings = subscribeToClosings(
        data => { setClosings(data); checkDone() },
        err => { console.error('closings:', err); checkDone() }
      )
      const unsubAudit = subscribeToAuditLogs(
        data => { setAuditLogs(data); checkDone() },
        200,
        err => { console.error('audit_logs:', err); checkDone() }
      )
      unsubs.current = [unsubClients, unsubClosings, unsubAudit]

    } else {
      // ── Cliente normal: leitura restrita ao próprio documento ──────────────
      // subscribeToClients (collection query) falha por permissão;
      // subscribeToClientById e subscribeToClientClosings leem apenas os dados do próprio cliente.
      const clientId = authUser.clientId
      if (!clientId) {
        // Usuário cliente sem clientId — não tem dados vinculados
        setClients([])
        setClosings([])
        setIsLoadingData(false)
      } else {
        let resolved = 0
        const total = 2
        function checkDone() {
          resolved++
          if (resolved >= total) setIsLoadingData(false)
        }

        const unsubClient = subscribeToClientById(
          clientId,
          client => {
            setClients(client && !client.isDeleted ? [client] : [])
            checkDone()
          },
          err => { console.error('client:', err); checkDone() }
        )
        const unsubClosings = subscribeToClientClosings(
          clientId,
          data => { setClosings(data); checkDone() },
          err => { console.error('client_closings:', err); checkDone() }
        )
        unsubs.current = [unsubClient, unsubClosings]
      }
    }

    return () => {
      unsubs.current.forEach(fn => fn())
      unsubs.current = []
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.id, refreshKey])

  // ── Carrega usuários (admin_master e admin_view) ──────────────────────────
  const refreshUsers = useCallback(async () => {
    if (!authUser) return
    // Somente admin_master e admin_view listam usuários
    if (authUser.role !== 'admin_master' && authUser.role !== 'admin_view') return
    const list = await listUsers()
    setUsers(list.filter(u => !u.isDeleted) as UserRecord[])
  }, [authUser])

  // ── Refresh manual (botão Atualizar) ───────────────────────────────────────
  const refreshData = useCallback(() => {
    setIsLoadingData(true)
    setRefreshKey(k => k + 1)
  }, [])

  useEffect(() => {
    refreshUsers()
  }, [refreshUsers])

  // ── Helpers de identidade ──────────────────────────────────────────────────
  function actorId(): string   { return authUser?.id   ?? 'system' }
  function actorName(): string { return authUser?.name ?? 'Sistema' }

  // ── Clientes ───────────────────────────────────────────────────────────────
  const getClient = useCallback(
    (id: string) => clients.find(c => c.id === id),
    [clients]
  )

  const addClient = useCallback(
    async (data: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client> => {
      return fsCreateClient(data, actorId(), actorName())
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authUser]
  )

  const updateClient = useCallback(
    async (id: string, data: Partial<Client>): Promise<void> => {
      await fsUpdateClient(id, data, actorId(), actorName())
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authUser]
  )

  const deleteClient = useCallback(
    async (id: string): Promise<void> => {
      await softDeleteClientAndLinkedUser(id, { id: actorId(), name: actorName() })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authUser]
  )

  // ── Fechamentos ────────────────────────────────────────────────────────────
  const getClientClosings = useCallback(
    (clientId: string) =>
      closings
        .filter(fc => fc.clientId === clientId)
        .sort((a, b) => {
          const da = a.closingDate ?? a.referenceMonth
          const db = b.closingDate ?? b.referenceMonth
          return db.localeCompare(da)
        }),
    [closings]
  )

  const addClosing = useCallback(
    async (data: Omit<MonthlyClosing, 'id' | 'createdAt' | 'updatedAt'>): Promise<MonthlyClosing> => {
      return fsCreateClosing(data, actorId(), actorName())
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authUser]
  )

  const updateClosing = useCallback(
    async (id: string, data: Partial<MonthlyClosing>): Promise<void> => {
      await fsUpdateClosing(id, data, actorId(), actorName())
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authUser]
  )
  const deleteClosing = useCallback(
    async (id: string, reason: string) => {
      return fsReverseOrCancelClosing(id, { id: actorId(), name: actorName() }, reason)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authUser, closings]
  )
  // ── Audit / extrato ────────────────────────────────────────────────────────
  const addEntry = useCallback(
    async (
      userId: string,
      userName: string,
      actionType: OperationalActionType,
      description: string,
      options?: { clientId?: string; clientName?: string; amount?: number; [key: string]: unknown }
    ): Promise<void> => {
      const { clientId, clientName, amount, ...extra } = options ?? {}
      await addAuditLog({
        userId,
        userName,
        action: 'create',
        entityType: 'system',
        entityId:   clientId,
        entityName: clientName,
        description,
        metadata: { actionType, amount, ...extra },
      })
    },
    []
  )

  const clearEntries = useCallback(() => {
    // No-op: logs de auditoria são imutáveis no Firestore
    console.warn('clearEntries: audit_logs são imutáveis no Firestore.')
  }, [])

  // ── Usuários ───────────────────────────────────────────────────────────────
  const addUser = useCallback(
    async (data: Omit<UserRecord, 'id'>): Promise<UserRecord> => {
      // data.password é ignorado — Firebase Auth gerencia senhas
      const uid = `manual_${Date.now()}`
      await createUserProfile(uid, {
        name:     data.name,
        email:    data.email,
        role:     data.role,
        active:   data.active ?? true,
        clientId: data.clientId,
        createdBy: actorId(),
        createdByName: actorName(),
      })
      await refreshUsers()
      return { ...data, id: uid }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authUser, refreshUsers]
  )

  const updateUser = useCallback(
    async (id: string, data: Partial<UserRecord>): Promise<void> => {
      const updates: Record<string, unknown> = { ...data }
      delete updates.password // nunca persistir senha no Firestore

      if (data.role !== undefined) {
        await setUserRole(id, data.role, actorId(), actorName())
      }
      if (data.active !== undefined) {
        await setUserActive(id, data.active, actorId(), actorName())
      }
      if (data.clientId !== undefined) {
        await linkClientId(id, data.clientId, actorId(), actorName())
      }
      if (data.name !== undefined || data.email !== undefined || data.avatar !== undefined) {
        await updateUserProfile(id, {
          ...(data.name  ? { name: data.name }   : {}),
          ...(data.email ? { email: data.email } : {}),
          ...(data.avatar ? { avatar: data.avatar } : {}),
          updatedBy: actorId(),
          updatedByName: actorName(),
        })
      }
      await refreshUsers()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authUser, refreshUsers]
  )

  const deleteUser = useCallback(
    async (id: string): Promise<void> => {
      await softDeleteUserAndLinkedClient(id, { id: actorId(), name: actorName() })
      await refreshUsers()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [authUser, refreshUsers]
  )

  return (
    <DataContext.Provider
      value={{
        isLoadingData,
        refreshData,
        clients,
        getClient,
        addClient,
        updateClient,
        deleteClient,
        closings,
        getClientClosings,
        addClosing,
        updateClosing,
        deleteClosing,
        auditLogs,
        addEntry,
        clearEntries,
        users,
        addUser,
        updateUser,
        deleteUser,
        refreshUsers,
      }}
    >
      {children}
    </DataContext.Provider>
  )
}

export function useData(): DataContextValue {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used within DataProvider')
  return ctx
}
