import { useMemo } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useData } from '../../contexts/DataContext'
import { calculateProjection, calculateAllScenarios } from '../../utils/calculations'
import { EvolutionChart } from '../../components/charts/EvolutionChart'
import { ComparisonChart } from '../../components/charts/ComparisonChart'
import { Card } from '../../components/common/Card'
import { formatCurrency } from '../../utils/formatters'
import { STRATEGY_LABELS } from '../../types'

function NoClientBound() {
  return (
    <div className="flex items-center justify-center min-h-[60vh] px-4 text-center">
      <div>
        <p className="text-gray-700 font-semibold text-base">Cadastro não vinculado</p>
        <p className="text-sm text-gray-400 mt-1 max-w-xs">
          Seu cadastro ainda não está vinculado a um cliente. Contate o suporte GFI.
        </p>
      </div>
    </div>
  )
}

export default function ClientProjection() {
  const { user } = useAuth()
  const { getClient } = useData()

  const clientId = user?.clientId ?? ''
  const client   = getClient(clientId)

  const projection = useMemo(
    () => (client ? calculateProjection(client, 60) : null),
    [client]
  )

  const scenarios = useMemo(() => {
    if (!client) return []
    return calculateAllScenarios({
      initialInvestment: client.currentCapital,
      months: 60,
      strategy: client.strategy,
      grossReturnPercent: client.grossReturnPercent,
      platformFeePercent: client.platformFeePercent,
      monthlyFeePercent: client.monthlyFeePercent,
      performanceFeePercent: 0,
      customConfig: client.customStrategyConfig,
    })
  }, [client])

  if (!user?.clientId) return <NoClientBound />

  if (!client || !projection) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-gray-500">Dados não encontrados.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Minha Projeção</h1>
        <p className="text-sm text-gray-500">
          Estratégia atual: <span className="font-medium text-navy-700">{STRATEGY_LABELS[client.strategy]}</span>
        </p>
      </div>

      {/* Totais da projeção */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {[
          { label: 'Capital Final (60m)', value: formatCurrency(projection.finalCapital), color: 'bg-navy-700 text-white' },
          { label: 'Total Sacado (60m)', value: formatCurrency(projection.totalClientWithdrawal), color: 'bg-white' },
          { label: 'Lucro Líquido (60m)', value: formatCurrency(projection.totalNetProfit), color: 'bg-white' },
        ].map(item => (
          <div key={item.label} className={`rounded-xl p-4 shadow-card ${item.color}`}>
            <p className={`text-xs mb-1 ${item.color.includes('navy') ? 'text-navy-300' : 'text-gray-400'}`}>{item.label}</p>
            <p className={`text-2xl font-bold ${item.color.includes('navy') ? 'text-white' : 'text-gray-900'}`}>{item.value}</p>
          </div>
        ))}
      </div>

      {/* Gráfico */}
      <Card padding="lg">
        <h2 className="text-sm font-semibold text-gray-900 mb-4">Evolução do Capital (60 meses)</h2>
        <EvolutionChart rows={projection.rows} height={280} />
        <p className="text-[10px] text-gray-400 text-center mt-3">
          Projeção estimada. Valores reais podem variar.
        </p>
      </Card>

      {/* Comparativo de cenários (simplificado para o cliente) */}
      {scenarios.length > 1 && (
        <Card padding="lg">
          <h2 className="text-sm font-semibold text-gray-900 mb-2">
            Como diferentes estratégias impactariam seu patrimônio?
          </h2>
          <p className="text-xs text-gray-400 mb-4">Comparativo para 60 meses com base no seu capital atual</p>
          <ComparisonChart scenarios={scenarios} height={280} />
        </Card>
      )}
    </div>
  )
}
