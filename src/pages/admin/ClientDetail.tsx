import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Edit2, TrendingUp, DollarSign, ArrowDownCircle, Trash2, AlertTriangle, Wallet } from 'lucide-react'
import { Card, StatCard } from '../../components/common/Card'
import { ClosingStatusBadge, ClientStatusBadge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Modal } from '../../components/common/Modal'
import { useData } from '../../contexts/DataContext'
import { useAuth } from '../../contexts/AuthContext'
import { formatCurrency, formatDate, formatPercent, refMonthToLabel } from '../../utils/formatters'
import { STRATEGY_LABELS } from '../../types'
import ClientFormModal from './ClientFormModal'

export default function ClientDetail() {
  const { id } = useParams<{ id: string }>()
  const { getClient, getClientClosings, deleteClient, users } = useData()
  const { isAdminMaster } = useAuth()
  const navigate = useNavigate()
  const [showEdit, setShowEdit] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const client = getClient(id!)
  const closings = getClientClosings(id!)
  const linkedUser = client?.userId ? users.find(u => u.id === client.userId) : undefined

  async function handleDelete() {
    try {
      setDeleteError(null)
      setDeleteLoading(true)
      await deleteClient(client!.id)
      navigate('/admin/clients')
    } catch (err) {
      setDeleteError((err as Error).message || 'Erro ao inativar cliente.')
      setDeleteLoading(false)
    }
  }

  // Métricas calculadas dos fechamentos reais (apenas completed, não deletados)
  const metrics = useMemo(() => {
    const completedClosings = closings.filter(
      fc => fc.status === 'completed' && !fc.isDeleted
    )
    const lucroBruto = completedClosings.reduce(
      (s, fc) => s + Number(fc.monthlyReturnAmount ?? fc.realizedReturn ?? 0), 0
    )
    const sacadoBruto = completedClosings.reduce(
      (s, fc) => s + Number(fc.realizedWithdrawal ?? 0), 0
    )
    const closings10 = completedClosings.filter(
      fc => Number(fc.withdrawalFeePercent) === 10 || fc.withdrawalFeeType === 'ten_percent'
    )
    const closings2 = completedClosings.filter(
      fc => Number(fc.withdrawalFeePercent) === 2 || fc.withdrawalFeeType === 'two_percent'
    )
    const sacado10 = closings10.reduce((s, fc) => {
      const gross = Number(fc.realizedWithdrawal ?? 0)
      return s + (fc.netWithdrawal != null ? Number(fc.netWithdrawal) : gross * 0.9)
    }, 0)
    const sacado2 = closings2.reduce((s, fc) => {
      const gross = Number(fc.realizedWithdrawal ?? 0)
      return s + (fc.netWithdrawal != null ? Number(fc.netWithdrawal) : gross * 0.98)
    }, 0)
    const sortedCompleted = [...completedClosings].sort((a, b) =>
      (b.closingDate ?? b.referenceMonth).localeCompare(a.closingDate ?? a.referenceMonth)
    )
    const capitalFinal = sortedCompleted[0]?.closingCurrentCapital
      ?? sortedCompleted[0]?.capitalAfterClosing
      ?? sortedCompleted[0]?.newCapital
      ?? 0
    return { lucroBruto, sacadoBruto, sacado10, sacado2, capitalFinal }
  }, [closings])

  if (!client) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <p className="text-gray-500">Cliente não encontrado.</p>
        <Button variant="outline" onClick={() => navigate('/admin/clients')} icon={<ArrowLeft size={16} />}>
          Voltar
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Top bar */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate('/admin/clients')}
          className="p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-gray-900 truncate">{client.name}</h1>
            <ClientStatusBadge status={client.status} />
          </div>
          <p className="text-xs text-gray-400">
            Entrada: {formatDate(client.entryDate)} · {STRATEGY_LABELS[client.strategy]}
          </p>
        </div>
        {isAdminMaster && (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" icon={<Edit2 size={14} />} onClick={() => setShowEdit(true)}>
              Editar
            </Button>
            <Button
              variant="danger"
              size="sm"
              icon={<Trash2 size={14} />}
              onClick={() => { setShowDeleteModal(true); setDeleteError(null) }}
            >
              Inativar
            </Button>
          </div>
        )}
      </div>

      {/* Cards de métricas reais */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <StatCard
          title="Capital Inicial"
          value={formatCurrency(client.initialInvestment)}
          icon={<DollarSign size={20} />}
          color="blue"
        />
        <StatCard
          title="Capital Atual"
          value={formatCurrency(metrics.capitalFinal)}
          subtitle="Último fechamento concluído"
          icon={<Wallet size={20} />}
          color="green"
        />
        <StatCard
          title="Lucro Bruto"
          value={formatCurrency(metrics.lucroBruto)}
          subtitle="Soma dos retornos mensais"
          icon={<TrendingUp size={20} />}
          color="green"
        />
        <StatCard
          title="Sacado Bruto"
          value={formatCurrency(metrics.sacadoBruto)}
          subtitle="Total de saques realizados"
          icon={<ArrowDownCircle size={20} />}
          color="gold"
        />
        <StatCard
          title="Sacado com 2%"
          value={formatCurrency(metrics.sacado2)}
          subtitle="Líquido dos saques com taxa 2%"
          icon={<ArrowDownCircle size={20} />}
          color="red"
        />
        <StatCard
          title="Sacado com 10%"
          value={formatCurrency(metrics.sacado10)}
          subtitle="Líquido dos saques com taxa 10%"
          icon={<ArrowDownCircle size={20} />}
          color="red"
        />
      </div>

      {/* Configurações da conta */}
      <Card padding="lg">
        <h2 className="text-sm font-semibold text-gray-900 mb-4">Configurações do Cliente</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-xs text-gray-400 mb-0.5">Retorno Mensal (%)</p>
            <p className="font-semibold text-gray-800">{formatPercent(client.grossReturnPercent)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-0.5">Taxa saque plataforma</p>
            <p className="font-semibold text-gray-800">{formatPercent(client.platformFeePercent)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-0.5">Tipo de Fee</p>
            <p className="font-semibold text-gray-800">
              {client.monthlyFeeType === 'percent' ? 'Fee Percentual (%)' : 'Fee Fixo (R$)'}
            </p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-0.5">Fee Mensal</p>
            <p className="font-semibold text-gray-800">
              {client.monthlyFeeType === 'fixed' || client.monthlyFeeFixed
                ? formatCurrency(client.monthlyFeeFixed ?? 0)
                : formatPercent(client.monthlyFeePercent)}
            </p>
          </div>
          {client.notes && (
            <div className="col-span-2 sm:col-span-4">
              <p className="text-xs text-gray-400 mb-0.5">Observações</p>
              <p className="text-gray-600 text-xs">{client.notes}</p>
            </div>
          )}
        </div>
      </Card>

      {/* Fechamentos */}
      <Card padding="none">
        <div className="px-5 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-900">Fechamentos ({closings.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                {['Data Lançamento', 'Retorno Mensal', 'Saque Realizado', 'Taxa Saque', 'Saque Líquido', 'Reinvestimento', 'Fee', 'Capital Final', 'Status'].map(h => (
                  <th key={h} className="px-4 py-3 text-right first:text-left text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {closings.map(fc => (
                <tr key={fc.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800 whitespace-nowrap">
                    {fc.closingDate ? formatDate(fc.closingDate) : refMonthToLabel(fc.referenceMonth)}
                  </td>
                  <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(fc.monthlyReturnAmount ?? fc.realizedReturn ?? 0)}</td>
                  <td className="px-4 py-3 text-right text-gold-600">{formatCurrency(fc.realizedWithdrawal)}</td>
                  <td className="px-4 py-3 text-right text-gray-600">{fc.withdrawalFeePercent != null ? `${fc.withdrawalFeePercent}%` : '—'}</td>
                  <td className="px-4 py-3 text-right text-blue-600">{formatCurrency(fc.netWithdrawal ?? 0)}</td>
                  <td className="px-4 py-3 text-right text-blue-600">{formatCurrency(fc.realizedReinvestment)}</td>
                  <td className="px-4 py-3 text-right text-orange-600">{formatCurrency(fc.monthlyFeeAmount ?? fc.monthlyFee ?? 0)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">{formatCurrency(fc.closingCurrentCapital ?? fc.capitalAfterClosing ?? fc.newCapital ?? 0)}</td>
                  <td className="px-4 py-3"><ClosingStatusBadge status={fc.status} /></td>
                </tr>
              ))}
              {closings.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-gray-400">
                    Nenhum fechamento registrado para este cliente
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {showEdit && <ClientFormModal client={client} onClose={() => setShowEdit(false)} />}

      {showDeleteModal && (
        <Modal
          open
          onClose={() => { setShowDeleteModal(false); setDeleteError(null) }}
          title="Inativar cliente"
          size="sm"
          footer={
            <>
              <Button variant="outline" onClick={() => { setShowDeleteModal(false); setDeleteError(null) }}>Cancelar</Button>
              <Button variant="danger" loading={deleteLoading} onClick={handleDelete}>Confirmar Inativação</Button>
            </>
          }
        >
          <div className="space-y-3">
            <div className="bg-gray-50 rounded-lg p-3 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-gray-500">Nome:</span>
                <span className="font-medium text-gray-800">{client.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Capital final:</span>
                <span className="font-semibold text-gray-800">{formatCurrency(metrics.capitalFinal)}</span>
              </div>
              {linkedUser && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Usuário vinculado:</span>
                  <span className="font-medium text-amber-700">{linkedUser.name}</span>
                </div>
              )}
            </div>

            {linkedUser && (
              <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
                <p>O usuário <strong>{linkedUser.name}</strong> também será inativado e não poderá mais acessar o sistema.</p>
              </div>
            )}

            <p className="text-sm text-gray-600">
              O cliente será <strong>inativado</strong>. O histórico financeiro é preservado.
            </p>

            {deleteError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{deleteError}</p>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
