import { useMemo } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useData } from '../../contexts/DataContext'
import { Card } from '../../components/common/Card'
import { formatCurrency, formatDate, formatPercent, refMonthToLabel, calcGrowthPercent } from '../../utils/formatters'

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

export default function ClientReport() {
  const { user } = useAuth()
  const { getClient, getClientClosings } = useData()

  const clientId = user?.clientId ?? ''
  const client   = getClient(clientId)
  const closings = getClientClosings(clientId)

  const metrics = useMemo(() => {
    const completed = closings.filter(c => c.status === 'completed' && !c.isDeleted)

    const sortedCompleted = [...completed].sort((a, b) =>
      (b.closingDate ?? b.referenceMonth).localeCompare(a.closingDate ?? a.referenceMonth)
    )
    const capitalAtual = sortedCompleted[0]?.closingCurrentCapital ?? 0

    const lucroBruto = completed.reduce(
      (s, c) => s + (c.monthlyReturnAmount ?? c.realizedReturn ?? 0), 0
    )
    const totalRealWithdrawn = completed.reduce(
      (s, c) => s + (c.realizedWithdrawal ?? 0), 0
    )
    const totalReinvestido = completed.reduce(
      (s, c) => s + (c.realizedReinvestment ?? 0), 0
    )

    // Saques por tipo de taxa
    const closings10 = completed.filter(
      c => Number(c.withdrawalFeePercent) === 10 || c.withdrawalFeeType === 'ten_percent'
    )
    const closings2 = completed.filter(
      c => Number(c.withdrawalFeePercent) === 2 || c.withdrawalFeeType === 'two_percent'
    )
    const sacado10 = closings10.reduce((s, c) => {
      const gross = c.realizedWithdrawal ?? 0
      return s + (c.netWithdrawal != null ? c.netWithdrawal : gross * 0.9)
    }, 0)
    const sacado2 = closings2.reduce((s, c) => {
      const gross = c.realizedWithdrawal ?? 0
      return s + (c.netWithdrawal != null ? c.netWithdrawal : gross * 0.98)
    }, 0)

    const growthPct = capitalAtual > 0
      ? calcGrowthPercent(client?.initialInvestment ?? 0, capitalAtual)
      : 0

    return { capitalAtual, lucroBruto, totalRealWithdrawn, totalReinvestido, sacado10, sacado2, sacadoLiquido: sacado10 + sacado2, growthPct }
  }, [closings, client])

  if (!user?.clientId) return <NoClientBound />

  if (!client) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-gray-500">Dados não encontrados.</p>
      </div>
    )
  }

  const completedClosings = closings.filter(c => c.status === 'completed' && !c.isDeleted)

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Cabeçalho do relatório */}
      <div className="bg-gradient-to-r from-navy-700 to-navy-800 rounded-2xl p-6 text-white print:shadow-none">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-navy-300 text-xs uppercase tracking-widest">Gestão de Aportes</p>
            <h1 className="text-2xl font-black mt-1">Relatório do Cliente</h1>
            <p className="text-navy-200 text-sm mt-0.5">{client.name}</p>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div>
            <p className="text-navy-300 text-xs">Entrada</p>
            <p className="font-semibold">{formatDate(client.entryDate)}</p>
          </div>
          <div>
            <p className="text-navy-300 text-xs">Status</p>
            <p className="font-semibold text-emerald-300">
              {client.status === 'active' ? 'Ativo' : client.status === 'pending' ? 'Pendente' : 'Inativo'}
            </p>
          </div>
        </div>
      </div>

      {/* Resumo financeiro */}
      <Card padding="lg">
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-4">Resumo Financeiro</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {[
            { label: 'Aporte Inicial', value: formatCurrency(client.initialInvestment), color: 'text-gray-800' },
            { label: 'Capital Atual', value: formatCurrency(metrics.capitalAtual), color: 'text-navy-700 font-bold' },
            {
              label: 'Resultado Acumulado',
              value: `${metrics.growthPct >= 0 ? '+' : ''}${formatPercent(Math.abs(metrics.growthPct))}`,
              color: metrics.growthPct >= 0 ? 'text-emerald-600 font-bold' : 'text-red-500 font-bold',
            },
            { label: 'Lucro Bruto', value: formatCurrency(metrics.lucroBruto), color: 'text-emerald-600' },
            { label: 'Total Reinvestido', value: formatCurrency(metrics.totalReinvestido), color: 'text-blue-600' },
            { label: 'Total Sacado Líquido', value: formatCurrency(metrics.sacadoLiquido), color: 'text-amber-600' },
          ].map(item => (
            <div key={item.label} className="bg-gray-50 rounded-xl p-3">
              <p className="text-xs text-gray-400 mb-0.5">{item.label}</p>
              <p className={`text-lg ${item.color}`}>{item.value}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Cards de saque por taxa */}
      <Card padding="lg">
        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wide mb-4">Saques por Taxa</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-amber-50 rounded-xl p-4 border border-amber-100">
            <p className="text-xs text-amber-600 mb-0.5">Total Sacado Líquido</p>
            <p className="text-xl font-bold text-amber-700">{formatCurrency(metrics.sacadoLiquido)}</p>
            <p className="text-[10px] text-amber-500 mt-0.5">Soma dos saques líquidos (10% + 2%)</p>
          </div>
          <div className="bg-orange-50 rounded-xl p-4 border border-orange-100">
            <p className="text-xs text-orange-600 mb-0.5">Sacado 10%</p>
            <p className="text-xl font-bold text-orange-700">{formatCurrency(metrics.sacado10)}</p>
            <p className="text-[10px] text-orange-500 mt-0.5">Saques líquidos com taxa de 10%</p>
          </div>
          <div className="bg-yellow-50 rounded-xl p-4 border border-yellow-100">
            <p className="text-xs text-yellow-700 mb-0.5">Sacado 2%</p>
            <p className="text-xl font-bold text-yellow-700">{formatCurrency(metrics.sacado2)}</p>
            <p className="text-[10px] text-yellow-600 mt-0.5">Saques líquidos com taxa de 2%</p>
          </div>
        </div>
      </Card>

      {/* Histórico de resultados reais */}
      {completedClosings.length > 0 && (
        <Card padding="none">
          <div className="px-5 py-4 border-b border-gray-50">
            <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wide">Histórico de Resultados</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  {['Mês', 'Retorno Mensal', 'Saque Bruto', 'Taxa Saque', 'Saque Líquido', 'Reinvestimento', 'Capital Final'].map(h => (
                    <th key={h} className="px-4 py-3 text-right first:text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {completedClosings.map(fc => (
                  <tr key={fc.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-800">
                      {fc.closingDate ? formatDate(fc.closingDate) : refMonthToLabel(fc.referenceMonth)}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(fc.monthlyReturnAmount ?? fc.realizedReturn ?? 0)}</td>
                    <td className="px-4 py-3 text-right text-amber-600">{formatCurrency(fc.realizedWithdrawal ?? 0)}</td>
                    <td className="px-4 py-3 text-right text-gray-500">
                      {fc.withdrawalFeePercent != null ? `${fc.withdrawalFeePercent}%` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-amber-700">{formatCurrency(fc.netWithdrawal ?? 0)}</td>
                    <td className="px-4 py-3 text-right text-blue-600">{formatCurrency(fc.realizedReinvestment ?? 0)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">
                      {formatCurrency(fc.closingCurrentCapital ?? fc.capitalAfterClosing ?? fc.newCapital ?? 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Disclaimer */}
      <div className="text-center text-[10px] text-gray-400 px-4 py-4 border-t border-gray-100">
        <p>
          Os valores apresentados são registros operacionais baseados nas informações cadastradas.
          Resultados podem variar conforme movimentações, taxas, regras da plataforma e condições operacionais.
        </p>
        <p className="mt-1">Gestão de Aportes — Relatório gerado em {new Date().toLocaleDateString('pt-BR')}</p>
      </div>
    </div>
  )
}
