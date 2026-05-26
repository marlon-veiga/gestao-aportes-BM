import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { DataProvider } from './contexts/DataContext'

// Pages
import Login from './pages/Login'
import Register from './pages/Register'
import Setup from './pages/Setup'
import AdminDashboard from './pages/admin/Dashboard'
import Clients from './pages/admin/Clients'
import ClientDetail from './pages/admin/ClientDetail'
import Simulator from './pages/admin/Simulator'
import Closing from './pages/admin/Closing'
import UsersPage from './pages/admin/Users'
import ClientDashboard from './pages/client/Dashboard'
import ClientReport from './pages/client/Report'
import ClientHistory from './pages/client/History'

// Layout
import { PageLayout } from './components/common/Layout'

// ─── Rotas protegidas ─────────────────────────────────────────────────────────
function RequireAuth({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  if (isLoading) {
    return (
      <div className="min-h-screen bg-navy-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gold-400" />
      </div>
    )
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && user) {
    // Verifica role principal
    const normalRole = roles.includes(user.role)
    // Verifica roles[] adicionais (dupla visão)
    const hasArrayRole = user.roles?.some(r => roles.includes(r)) ?? false
    // client com admin_read pode acessar rotas que admin_view pode acessar
    const adminRead = (user.role === 'client' || (user.roles?.includes('client') ?? false)) &&
      (user.permissions?.includes('admin_read') ?? false) &&
      roles.includes('admin_view')
    if (!normalRole && !hasArrayRole && !adminRead) return <Navigate to="/" replace />
  }
  return <>{children}</>
}

function RootRedirect() {
  const { user, isAuthenticated, isLoading } = useAuth()
  if (isLoading) return null
  if (!isAuthenticated) return <Navigate to="/login" replace />
  // client e socio_view começam na área do cliente
  if (user?.role === 'client' || user?.role === 'socio_view' || user?.roles?.includes('client')) {
    return <Navigate to="/client/dashboard" replace />
  }
  return <Navigate to="/admin/dashboard" replace />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <DataProvider>
          <Routes>
            {/* Rota raiz */}
            <Route path="/" element={<RootRedirect />} />

            {/* Setup — primeiro acesso */}
            <Route path="/setup" element={<Setup />} />

            {/* Login */}
            <Route path="/login" element={<LoginRoute />} />

            {/* Cadastro */}
            <Route path="/register" element={<RegisterRoute />} />

            {/* Admin */}
            <Route
              path="/admin/dashboard"
              element={
                <RequireAuth roles={['admin_master', 'admin_view', 'socio_view']}>
                  <PageLayout title="Dashboard" subtitle="Visão geral dos aportes">
                    <AdminDashboard />
                  </PageLayout>
                </RequireAuth>
              }
            />
            <Route
              path="/admin/clients"
              element={
                <RequireAuth roles={['admin_master', 'admin_view', 'socio_view']}>
                  <PageLayout title="Clientes" subtitle="Gestão de clientes">
                    <Clients />
                  </PageLayout>
                </RequireAuth>
              }
            />
            <Route
              path="/admin/clients/:id"
              element={
                <RequireAuth roles={['admin_master', 'admin_view', 'socio_view']}>
                  <PageLayout title="Detalhes do Cliente">
                    <ClientDetail />
                  </PageLayout>
                </RequireAuth>
              }
            />
            <Route
              path="/admin/simulator"
              element={
                <RequireAuth roles={['admin_master', 'admin_view', 'socio_view']}>
                  <PageLayout title="Simulador de Cenários" subtitle="Projete diferentes estratégias">
                    <Simulator />
                  </PageLayout>
                </RequireAuth>
              }
            />
            <Route
              path="/admin/closing"
              element={
                <RequireAuth roles={['admin_master', 'admin_view', 'socio_view']}>
                  <PageLayout title="Fechamento Mensal" subtitle="Registre os resultados mensais">
                    <Closing />
                  </PageLayout>
                </RequireAuth>
              }
            />
            <Route
              path="/admin/users"
              element={
                <RequireAuth roles={['admin_master']}>
                  <PageLayout title="Usuários" subtitle="Gestão completa de acessos">
                    <UsersPage />
                  </PageLayout>
                </RequireAuth>
              }
            />

            {/* Client */}
            <Route
              path="/client/dashboard"
              element={
                <RequireAuth roles={['client', 'socio_view']}>
                  <PageLayout title="Meu Painel" subtitle="Acompanhe seus aportes">
                    <ClientDashboard />
                  </PageLayout>
                </RequireAuth>
              }
            />
            {/* Rota /client/projection removida — tela de projeção desativada */}
            <Route
              path="/client/history"
              element={
                <RequireAuth roles={['client', 'socio_view']}>
                  <PageLayout title="Histórico" subtitle="Resultados mensais realizados">
                    <ClientHistory />
                  </PageLayout>
                </RequireAuth>
              }
            />
            <Route
              path="/client/report"
              element={
                <RequireAuth roles={['client', 'socio_view']}>
                  <PageLayout title="Meu Relatório" subtitle="Resumo dos seus aportes">
                    <ClientReport />
                  </PageLayout>
                </RequireAuth>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </DataProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

// Login route — redireciona se já autenticado
function LoginRoute() {
  const { isAuthenticated, isLoading, user } = useAuth()
  if (isLoading) return null
  if (isAuthenticated) {
    if (user?.role === 'client' || user?.role === 'socio_view') return <Navigate to="/client/dashboard" replace />
    return <Navigate to="/admin/dashboard" replace />
  }
  return <Login />
}

// Register route — redireciona se já autenticado
function RegisterRoute() {
  const { isAuthenticated, isLoading, user } = useAuth()
  // Não redireciona enquanto isLoading para não desmontar o Register durante o cadastro
  if (!isLoading && isAuthenticated) {
    if (user?.role === 'client' || user?.role === 'socio_view' || user?.roles?.includes('client')) {
      return <Navigate to="/client/dashboard" replace />
    }
    return <Navigate to="/admin/dashboard" replace />
  }
  return <Register />
}


