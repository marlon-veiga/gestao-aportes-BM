import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../lib/firebase'
import { signIn, signOut as firebaseSignOut } from '../services/authService'
import { getUserProfile } from '../services/userService'
import { selfRegister as doSelfRegister } from '../services/registerService'
import type { SelfRegisterData } from '../services/registerService'
import type { User, LoginCredentials, UserRole } from '../types'

// ── Interface pública ────────────────────────────────────────────────────────
// Reexportar para que Register.tsx importe de um único lugar
export type RegisterData = SelfRegisterData

interface AuthContextValue {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (credentials: LoginCredentials) => Promise<{ success: boolean; error?: string }>
  logout: () => Promise<void>
  register: (data: RegisterData) => Promise<{ success: boolean; error?: string }>
  hasRole: (...roles: UserRole[]) => boolean
  isAdminMaster: boolean
  isAdminView: boolean   // admin_view OR client+admin_read
  isClient: boolean
  isAdmin: boolean       // qualquer papel com acesso admin
  hasAdminReadAccess: boolean  // client com permissão admin_read
  reloadProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Flag que inibe o sign-out automático durante o fluxo de auto-cadastro.
  // O onAuthStateChanged dispara ao criar a conta no Auth, mas o Firestore
  // ainda não foi escrito — sem esse ref o sistema faria sign-out imediato.
  const isRegisteringRef = useRef(false)

  // ── Listener Firebase Auth ──────────────────────────────────────────────────
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async firebaseUser => {
      if (firebaseUser) {
        // Se o cadastro está em andamento, aguarda — o register() cuidará do estado.
        if (isRegisteringRef.current) return

        try {
          const profile = await getUserProfile(firebaseUser.uid)
          if (profile && profile.active) {
            setUser(profile)
          } else {
            // Usuário sem perfil Firestore ou inativo → faz sign-out
            await firebaseSignOut()
            setUser(null)
          }
        } catch {
          setUser(null)
        }
      } else {
        setUser(null)
      }
      setIsLoading(false)
    })

    return () => unsubscribe()
  }, [])

  // ── Login ──────────────────────────────────────────────────────────────────
  const login = useCallback(
    async ({ email, password }: LoginCredentials): Promise<{ success: boolean; error?: string }> => {
      // Não chamar setIsLoading(true) aqui: causaria desmontagem do componente
      // Login (LoginRoute retorna null quando isLoading=true), zerando o form.
      const result = await signIn(email, password)
      if (result.error) {
        return { success: false, error: result.error }
      }
      // onAuthStateChanged cuidará de setar o user e isLoading=false
      return { success: true }
    },
    []
  )

  // ── Logout ─────────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    await firebaseSignOut()
    // onAuthStateChanged setará user=null
  }, [])

  // ── Cadastro público (auto-registro) — cria Auth + client + user atomicamente
  const register = useCallback(
    async (data: RegisterData): Promise<{ success: boolean; error?: string }> => {
      isRegisteringRef.current = true
      setIsLoading(true)

      try {
        const result = await doSelfRegister(data)

        if (!result.success || !result.uid) {
          isRegisteringRef.current = false
          await firebaseSignOut().catch(() => undefined)
          setIsLoading(false)
          return { success: false, error: result.error }
        }

        // Dados gravados — carrega o perfil e atualiza o estado
        isRegisteringRef.current = false
        try {
          const profile = await getUserProfile(result.uid)
          if (profile && profile.active) {
            setUser(profile)
          } else {
            setUser(null)
          }
        } catch {
          setUser(null)
        }
        setIsLoading(false)
        return { success: true }
      } catch (err) {
        isRegisteringRef.current = false
        await firebaseSignOut().catch(() => undefined)
        setIsLoading(false)
        console.error('[register] erro inesperado:', err)
        return { success: false, error: 'Erro inesperado ao criar conta. Tente novamente.' }
      }
    },
    []
  )

  // ── Recarregar perfil (útil após alterações externas) ─────────────────────
  const reloadProfile = useCallback(async () => {
    const fbUser = auth.currentUser
    if (!fbUser) return
    const profile = await getUserProfile(fbUser.uid).catch(() => null)
    if (profile && profile.active) setUser(profile)
  }, [])

  // ── Helpers ────────────────────────────────────────────────────────────────
  const hasRole = useCallback(
    (...roles: UserRole[]) => (user ? roles.includes(user.role) : false),
    [user]
  )

  const value: AuthContextValue = {
    user,
    isAuthenticated: user !== null && !isLoading,
    isLoading,
    login,
    logout,
    register,
    hasRole,
    reloadProfile,
    // admin_master
    isAdminMaster: user?.role === 'admin_master' || (user?.roles?.includes('admin_master') ?? false),
    // visualizador admin: admin_view | socio_view | client+admin_read | roles contendo admin_view
    hasAdminReadAccess:
      user?.role === 'socio_view' ||
      (user?.role === 'client' && (user.permissions?.includes('admin_read') ?? false)) ||
      (user?.roles?.includes('admin_view') ?? false),
    get isAdminView() {
      return user?.role === 'admin_view' ||
        user?.role === 'socio_view' ||
        (user?.roles?.includes('admin_view') ?? false) ||
        this.hasAdminReadAccess
    },
    get isAdmin() {
      return user?.role === 'admin_master' ||
        user?.role === 'admin_view' ||
        user?.role === 'socio_view' ||
        (user?.roles?.includes('admin_master') ?? false) ||
        (user?.roles?.includes('admin_view') ?? false) ||
        this.hasAdminReadAccess
    },
    // cliente: inclui socio_view (tem clientId e acessa área do cliente)
    isClient: user?.role === 'client' ||
      user?.role === 'socio_view' ||
      (user?.roles?.includes('client') ?? false),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

