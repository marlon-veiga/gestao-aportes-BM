import { useMemo } from 'react'
import { FileText, Download, Users } from 'lucide-react'
import { Card, StatCard } from '../../components/common/Card'
import { EvolutionChart } from '../../components/charts/EvolutionChart'
import { ClientStatusBadge } from '../../components/common/Badge'
import { useData } from '../../contexts/DataContext'
import { calculateProjection } from '../../utils/calculations'
import { formatCurrency } from '../../utils/formatters'

export default function AdminReports() {
  const { clients, closings } = useData()

  const activeClients = clients.filter(c => c.status === 'active')

  const consolidated = useMemo(() => {
    let totalCapital = 0
    let totalProjectedProfit = 0
    let totalGFIRemuneration = 0
    let totalWithdrawn = 0
    let totalReinvested = 0

    activeClients.forEach(client => {
      totalCapital += client.currentCapital
      const proj = calculateProjection(client, 12)
      totalProjectedProfit += proj.totalNetProfit
      totalGFIRemuneration += proj.totalGFIRemuneration
      totalWithdrawn += proj.totalClientWithdrawal
      totalReinvested += proj.totalReinvestment
    })

    return { totalCapital, totalProjectedProfit, totalGFIRemuneration, totalWithdrawn, totalReinvested }
  }, [activeClients])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Relatórios</h1>
        <p className="text-sm text-gray-500">Visão consolidada de desempenho</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        <StatCard title="Total sob Gestão" value={formatCurrency(consolidated.totalCapital)} color="blue" icon={<Users size={20} />} />
        <StatCard title="Projeção Lucro Líq. 12m" value={formatCurrency(consolidated.totalProjectedProfit)} color="green" icon={<FileText size={20} />} />
        <StatCard title="Total de Fee (12m)" value={formatCurrency(consolidated.totalGFIRemuneration)} color="gold" icon={<FileText size={20} />} />
      </div>

      {/* Tabela por cliente */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-gray-50 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-gray-900">Desempenho por Cliente (Projeção 12 meses)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                {['Cliente', 'Capital Atual', 'Retorno Mensal', 'Lucro Líq.', 'Saque', 'Reinvest.', 'Total de Fee', 'Status'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {clients.map(client => {
                const proj = calculateProjection(client, 12)
                return (
                  <tr key={client.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">{client.name}</td>
                    <td className="px-4 py-3 font-semibold text-navy-700">{formatCurrency(client.currentCapital)}</td>
                    <td className="px-4 py-3 text-emerald-600">{formatCurrency(proj.totalGrossReturn)}</td>
                    <td className="px-4 py-3 text-gray-700">{formatCurrency(proj.totalNetProfit)}</td>
                    <td className="px-4 py-3 text-gold-600">{formatCurrency(proj.totalClientWithdrawal)}</td>
                    <td className="px-4 py-3 text-blue-600">{formatCurrency(proj.totalReinvestment)}</td>
                    <td className="px-4 py-3 font-medium text-navy-700">{formatCurrency(proj.totalGFIRemuneration)}</td>
                    <td className="px-4 py-3"><ClientStatusBadge status={client.status} /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
        <strong>Aviso:</strong> Os valores apresentados são projeções baseadas nas configurações atuais dos clientes.
        Resultados podem variar conforme movimentações, taxas, regras da plataforma e condições operacionais.
        Exportação em PDF disponível em breve.
      </div>
    </div>
  )
}
