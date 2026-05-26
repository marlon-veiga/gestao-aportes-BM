import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Users,
  Calculator,
  ClipboardList,
  LogOut,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  User,
  BarChart3,
  UserCog,
  KeyRound,
  FileText,
} from 'lucide-react'
import { twMerge } from 'tailwind-merge'
import { useAuth } from '../../contexts/AuthContext'
import { ChangePasswordModal } from './ChangePasswordModal'

interface NavItem {
  to: string
  label: string
  icon: React.ReactNode
  roles?: ('admin_master' | 'admin_view' | 'client' | 'socio_view')[]
}

const ADMIN_NAV: NavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={18} /> },
  { to: '/admin/clients',   label: 'Clientes',  icon: <Users size={18} /> },
  { to: '/admin/closing',   label: 'Fechamento', icon: <ClipboardList size={18} /> },
  { to: '/admin/simulator', label: 'Simulador',  icon: <Calculator size={18} /> },
  { to: '/admin/users',     label: 'Usuários',   icon: <UserCog size={18} />, roles: ['admin_master'] },
]

const CLIENT_NAV: NavItem[] = [
  { to: '/client/dashboard', label: 'Meu Painel',  icon: <LayoutDashboard size={18} /> },
  { to: '/client/history',   label: 'Histórico',   icon: <BarChart3 size={18} /> },
  { to: '/client/report',    label: 'Relatório',   icon: <FileText size={18} /> },
]

export function Sidebar() {
  const { user, logout, isAdmin, isAdminMaster, hasAdminReadAccess } = useAuth()
  const [collapsed, setCollapsed] = useState(false)
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  // socio_view | client+admin_read | client+roles[admin_view] → mostrar toggle de painel
  const isClientWithAdminRead = user?.role === 'socio_view' ||
    ((user?.role === 'client' || (user?.roles?.includes('client') ?? false)) && hasAdminReadAccess)
  const inAdminArea = location.pathname.startsWith('/admin')

  function getNavItems() {
    if (isClientWithAdminRead) {
      // socio_view: acesso admin somente leitura — exclui itens restritos ao admin_master
      const filteredAdmin = ADMIN_NAV.filter(
        item => !item.roles || !item.roles.includes('admin_master')
      )
      return { admin: filteredAdmin, client: CLIENT_NAV }
    }
    if (isAdmin) {
      const filtered = ADMIN_NAV.filter(item => {
        if (!item.roles) return true
        return user && (item.roles as string[]).includes(user.role)
      })
      return { admin: filtered, client: [] }
    }
    return { admin: [], client: CLIENT_NAV }
  }

  const { admin: adminItems, client: clientItems } = getNavItems()

  function renderNav(items: NavItem[], label: string) {
    if (items.length === 0) return null
    return (
      <>
        {!collapsed && (
          <p className="text-[10px] font-semibold text-navy-400 uppercase tracking-widest px-2 mb-1 mt-3 first:mt-0">
            {label}
          </p>
        )}
        <ul className="space-y-0.5">
          {items.map(item => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  twMerge(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-white/15 text-white'
                      : 'text-navy-200 hover:bg-white/10 hover:text-white',
                    collapsed && 'justify-center px-0'
                  )
                }
                title={collapsed ? item.label : undefined}
              >
                <span className="flex-shrink-0">{item.icon}</span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            </li>
          ))}
        </ul>
      </>
    )
  }

  return (
    <aside
      className={twMerge(
        'h-screen flex flex-col bg-navy-700 text-white transition-all duration-300 relative flex-shrink-0',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className={twMerge(
        'flex items-center border-b border-navy-600 flex-shrink-0',
        collapsed ? 'justify-center px-0 h-16' : 'px-4 h-16 gap-3'
      )}>
        <div className="w-9 h-9 bg-gold-500 rounded-xl flex items-center justify-center flex-shrink-0">
          <TrendingUp size={18} className="text-white" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="font-bold text-sm leading-tight">Gestão</p>
            <p className="text-[10px] text-navy-300 leading-tight">de Aportes</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2">
        {isClientWithAdminRead ? (
          <>
            {/* Alternador de painel */}
            {!collapsed && (
              <div className="flex rounded-lg overflow-hidden mb-3 border border-navy-500">
                <button
                  onClick={() => navigate('/client/dashboard')}
                  className={twMerge(
                    'flex-1 py-1.5 text-[11px] font-semibold transition-colors',
                    !inAdminArea
                      ? 'bg-gold-500 text-white'
                      : 'text-navy-300 hover:text-white hover:bg-white/10'
                  )}
                >
                  Minha Conta
                </button>
                <button
                  onClick={() => navigate('/admin/dashboard')}
                  className={twMerge(
                    'flex-1 py-1.5 text-[11px] font-semibold transition-colors',
                    inAdminArea
                      ? 'bg-gold-500 text-white'
                      : 'text-navy-300 hover:text-white hover:bg-white/10'
                  )}
                >
                  Admin
                </button>
              </div>
            )}
            {collapsed && (
              <div className="flex flex-col gap-1 mb-2">
                <button
                  onClick={() => navigate('/client/dashboard')}
                  className={twMerge(
                    'w-full flex items-center justify-center rounded-lg py-2 transition-colors',
                    !inAdminArea ? 'bg-gold-500 text-white' : 'text-navy-300 hover:bg-white/10 hover:text-white'
                  )}
                  title="Minha Conta"
                >
                  <User size={15} />
                </button>
                <button
                  onClick={() => navigate('/admin/dashboard')}
                  className={twMerge(
                    'w-full flex items-center justify-center rounded-lg py-2 transition-colors',
                    inAdminArea ? 'bg-gold-500 text-white' : 'text-navy-300 hover:bg-white/10 hover:text-white'
                  )}
                  title="Admin"
                >
                  <LayoutDashboard size={15} />
                </button>
              </div>
            )}
            {inAdminArea
              ? renderNav(adminItems, 'Administração')
              : renderNav(clientItems, 'Minha Conta')
            }
          </>
        ) : (
          renderNav(isAdmin ? adminItems : clientItems, isAdmin ? 'Administração' : 'Cliente')
        )}
      </nav>

      {/* User info + logout */}
      <div className={twMerge(
        'border-t border-navy-600 py-3 flex-shrink-0',
        collapsed ? 'px-2' : 'px-3'
      )}>
        {!collapsed && (
          <div className="flex items-center gap-2 mb-2 px-1">
            <div className="w-7 h-7 bg-gold-500 rounded-full flex items-center justify-center flex-shrink-0">
              <User size={14} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{user?.name}</p>
              <p className="text-[10px] text-navy-300 truncate">
                {user?.role === 'admin_master' ? 'Admin Master' :
                  user?.role === 'admin_view' ? 'Admin Consulta' :
                  user?.role === 'socio_view' ? 'Sócio · Admin Consulta' :
                  isClientWithAdminRead ? 'Cliente · Admin Consulta' : 'Cliente'}
              </p>
            </div>
          </div>
        )}
        {/* Alterar Senha — apenas clientes */}
        {(user?.role === 'client' || user?.role === 'socio_view') && (
          <button
            onClick={() => setShowPasswordModal(true)}
            className={twMerge(
              'flex items-center gap-2 w-full rounded-lg px-3 py-2 text-xs text-navy-300 hover:text-white hover:bg-white/10 transition-colors mb-0.5',
              collapsed && 'justify-center px-0'
            )}
            title={collapsed ? 'Alterar Senha' : undefined}
          >
            <KeyRound size={16} />
            {!collapsed && 'Alterar Senha'}
          </button>
        )}
        <button
          onClick={logout}
          className={twMerge(
            'flex items-center gap-2 w-full rounded-lg px-3 py-2 text-xs text-navy-300 hover:text-white hover:bg-white/10 transition-colors',
            collapsed && 'justify-center px-0'
          )}
          title={collapsed ? 'Sair' : undefined}
        >
          <LogOut size={16} />
          {!collapsed && 'Sair'}
        </button>
      </div>

      {showPasswordModal && (
        <ChangePasswordModal open={showPasswordModal} onClose={() => setShowPasswordModal(false)} />
      )}

      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(c => !c)}
        className="absolute -right-3 top-20 w-6 h-6 bg-white border border-gray-200 rounded-full flex items-center justify-center shadow-sm text-gray-500 hover:text-navy-700 transition-colors"
        title={collapsed ? 'Expandir' : 'Recolher'}
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
    </aside>
  )
}
