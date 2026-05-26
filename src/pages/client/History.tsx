import { useAuth } from '../../contexts/AuthContext'
import { useData } from '../../contexts/DataContext'
import { ClosingStatusBadge } from '../../components/common/Badge'
import { Card } from '../../components/common/Card'
import { formatCurrency, formatDate, refMonthToLabel } from '../../utils/formatters'
import { SimpleBarChart } from '../../components/charts/ComparisonChart'
import { BarChart3 } from 'lucide-react'

function NoClientBound() {
  return (
    <div className="flex items-center justify-center min-h-[60vh] px-4 text-center">
      <div>
        <p className="text-gray-700 font-semibold text-base">Cadastro não vinculado</p>
        <p className="text-sm text-gray-400 mt-1 max-w-xs">
          Seu cadastro ainda não está vinculado a um cliente. Contate o suporte.
        </p>
      </div>
    </div>
  )
}

export default function ClientHistory() {
  const { user } = useAuth()
  const { getClientClosings } = useData()

  const clientId = user?.clientId ?? ''
  const closings  = getClientClosings(clientId)

  if (!user?.clientId) return <NoClientBound />

  const completed = closings.filter(c => c.status === 'completed')

  const chartData = completed.map(c => ({
    label: c.closingDate ? formatDate(c.closingDate) : refMonthToLabel(c.referenceMonth),
    value: c.monthlyReturnAmount ?? c.realizedReturn ?? 0,
  }))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Histórico</h1>
        <p className="text-sm text-gray-500">{completed.length} fechamentos concluídos</p>
      </div>

      {completed.length > 0 && (
        <Card padding="lg">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Retorno Realizado por Mês</h2>
          <SimpleBarChart data={chartData} height={220} />
        </Card>
      )}

      <Card padding="none">
        <div className="px-5 py-4 border-b border-gray-50">
          <h2 className="text-sm font-semibold text-gray-900">Histórico Completo</h2>
        </div>
        {closings.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Mês', 'Retorno Mensal', 'Saque', 'Reinvest.', 'Capital Final', 'Status'].map(h => (
                    <th key={h} className="px-4 py-3 text-right first:text-left text-xs font-semibold text-gray-500 uppercase">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {closings.map(fc => (
                  <tr key={fc.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">{fc.closingDate ? formatDate(fc.closingDate) : refMonthToLabel(fc.referenceMonth)}</td>
                    <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(fc.monthlyReturnAmount ?? fc.realizedReturn ?? 0)}</td>
                    <td className="px-4 py-3 text-right text-amber-600">{formatCurrency(fc.realizedWithdrawal)}</td>
                    <td className="px-4 py-3 text-right text-blue-600">{formatCurrency(fc.realizedReinvestment)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">{formatCurrency(fc.closingCurrentCapital ?? fc.capitalAfterClosing ?? fc.newCapital ?? 0)}</td>
                    <td className="px-4 py-3"><ClosingStatusBadge status={fc.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12 text-center text-sm text-gray-400">
            <BarChart3 size={36} className="mx-auto mb-2 opacity-30" />
            Nenhum fechamento registrado ainda
          </div>
        )}
      </Card>
    </div>
  )
}
