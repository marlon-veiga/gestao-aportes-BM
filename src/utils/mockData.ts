import type { User } from '../types'

// ─── Usuário admin master inicial ─────────────────────────────────────────────
// Usado apenas como fallback na primeira execução (sem dados no localStorage)
export const MOCK_USERS: (User & { password: string })[] = [
  {
    id: 'u_master',
    name: 'Marlon',
    email: 'marlonvds20@outlook.com',
    role: 'admin_master',
    active: true,
    password: 'Palhoca@2020',
  },
]
