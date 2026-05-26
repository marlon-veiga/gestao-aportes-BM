import { useMemo } from 'react'
import { TrendingUp, DollarSign, ArrowDownCircle, ArrowUpCircle, Calendar } from 'lucide-react'
import { Card, StatCard } from '../../components/common/Card'
import { ClosingStatusBadge } from '../../components/common/Badge'
import { useAuth } from '../../contexts/AuthContext'
import { useData } from '../../contexts/DataContext'
import { formatCurrency, formatDate, refMonthToLabel } from '../../utils/formatters'

function NoClientBound() {
  return (
    <div className="flex items-center justify-center min-h-[60vh] px-4 text-center">
      <div>
        <p className="text-gray-700 font-semibold text-base">
          Seu usuário ainda não está vinculado a um cliente
        </p>
        <p className="text-sm text-gray-400 mt-1 max-w-xs">
          Entre em contato com o suporte para vincular seu cadastro.
        </p>
      </div>
    </div>
  )
}

export default function ClientDashboard() {
  const { user } = useAuth()
  const { getClient, getClientClosings } = useData()

  const clientId = user?.clientId ?? ''
  const client   = getClient(clientId)
  const closings = getClientClosings(clientId)

  const metrics = useMemo(() => {
    const completed = closings.filter(c => c.status === 'completed' && !c.isDeleted)

    const lucroBruto = completed.reduce(
      (s, c) => s + (c.monthlyReturnAmount ?? c.realizedReturn ?? 0), 0
    )
    const sacadoBruto = completed.reduce(
      (s, c) => s + (c.realizedWithdrawal ?? 0), 0
    )
    const totalReinvestido = completed.reduce(
      (s, c) => s + (c.realizedReinvestment ?? 0), 0
    )

    const sortedCompleted = [...completed].sort((a, b) =>
      (b.closingDate ?? b.referenceMonth).localeCompare(a.closingDate ?? a.referenceMonth)
    )
    const capitalAtual = sortedCompleted[0]?.closingCurrentCapital ?? 0

    return { lucroBruto, sacadoBruto, totalReinvestido, capitalAtual }
  }, [closings])

  if (!user?.clientId) return <NoClientBound />

  if (!client) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <p className="text-gray-500">Cliente vinculado não encontrado. Contate o suporte.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-navy-700 to-navy-800 rounded-2xl p-5 text-white">
        <p className="text-navy-300 text-sm">Olá,</p>
        <h1 className="text-2xl font-black mt-0.5">{client.name.split(' ')[0]} 👋</h1>
        <p className="text-navy-300 text-xs mt-0.5">
          Membro desde {formatDate(client.entryDate)}
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard
          title="Capital Inicial"
          value={formatCurrency(client.initialInvestment)}
          icon={<DollarSign size={20} />}
          color="blue"
        />
        <StatCard
          title="Capital Atual"
          value={formatCurrency(metrics.capitalAtual)}
          subtitle="Informado no último fechamento"
          icon={<TrendingUp size={20} />}
          color="green"
        />
        <StatCard
          title="Lucro Bruto"
          value={formatCurrency(metrics.lucroBruto)}
          subtitle="Soma dos retornos mensais"
          icon={<TrendingUp size={20} />}
          color="purple"
        />
        <StatCard
          title="Total Sacado"
          value={formatCurrency(metrics.sacadoBruto)}
          subtitle="Saques realizados"
          icon={<ArrowDownCircle size={20} />}
          color="gold"
        />
        <StatCard
          title="Total Reinvestido"
          value={formatCurrency(metrics.totalReinvestido)}
          subtitle="Reaportes realizados"
          icon={<ArrowUpCircle size={20} />}
          color="blue"
        />
      </div>

      <Card padding="none">
        <div className="px-5 py-4 border-b border-gray-50">
          <h2 className="text-sm font-semibold text-gray-900">Histórico de Fechamentos</h2>
        </div>
        {closings.length > 0 ? (
          <div className="divide-y divide-gray-50">
            {closings.slice(0, 6).map(fc => (
              <div key={fc.id} className="px-5 py-3 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-800">
                    {fc.closingDate ? formatDate(fc.closingDate) : refMonthToLabel(fc.referenceMonth)}
                  </p>
                  <div className="flex items-center gap-3 mt-0.5">
                    <span className="text-xs text-emerald-600">
                      Retorno Mensal: {formatCurrency(fc.monthlyReturnAmount ?? fc.realizedReturn ?? 0)}
                    </span>
                    {(fc.realizedWithdrawal ?? 0) > 0 && (
                      <span className="text-xs text-gold-600">
                        Saque: {formatCurrency(fc.realizedWithdrawal)}
                      </span>
                    )}
                  </div>
                </div>
                <ClosingStatusBadge status={fc.status} />
              </div>
            ))}
          </div>
        ) : (
          <div className="px-5 py-8 text-center text-sm text-gray-400">
            <Calendar size={32} className="mx-auto mb-2 opacity-30" />
            Nenhum fechamento registrado ainda
          </div>
        )}
      </Card>
    </div>
  )
}
