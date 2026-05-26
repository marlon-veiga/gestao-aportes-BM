import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'

interface LayoutProps {
  title: string
  subtitle?: string
}

export function Layout({ title, subtitle }: LayoutProps) {
  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header title={title} subtitle={subtitle} />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
        <footer className="flex-shrink-0 px-6 py-2 text-center">
          <p className="text-[10px] text-gray-400">
            Os valores apresentados são projeções e/ou registros operacionais baseados nas informações cadastradas.
            Resultados podem variar conforme movimentações, taxas, regras da plataforma e condições operacionais.
          </p>
        </footer>
      </div>
    </div>
  )
}

// Layout wrapper sem Outlet (para uso em páginas leaf)
export function PageLayout({ title, subtitle, children }: LayoutProps & { children: React.ReactNode }) {
  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header title={title} subtitle={subtitle} />
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
        <footer className="flex-shrink-0 px-6 py-2 text-center">
          <p className="text-[10px] text-gray-400">
            Os valores apresentados são projeções e/ou registros operacionais baseados nas informações cadastradas.
            Resultados podem variar conforme movimentações, taxas, regras da plataforma e condições operacionais.
          </p>
        </footer>
      </div>
    </div>
  )
}
