import { useState, useEffect } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { Plus, ClipboardList, Trash2, AlertTriangle } from 'lucide-react'
import { Card } from '../../components/common/Card'
import { ClosingStatusBadge } from '../../components/common/Badge'
import { Button } from '../../components/common/Button'
import { Modal } from '../../components/common/Modal'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { CurrencyInput } from '../../components/common/CurrencyInput'
import { PercentInput } from '../../components/common/PercentInput'
import { useData } from '../../contexts/DataContext'
import { useAuth } from '../../contexts/AuthContext'
import { formatCurrency, formatDate, refMonthToLabel } from '../../utils/formatters'
import type { ClosingStatus, MonthlyClosing } from '../../types'

type WithdrawalFeeType = 'ten_percent' | 'two_percent'

type ClosingFormValues = {
  clientId: string
  closingDate: string
  monthlyReturnAmount: number
  withdrawalFeeType: WithdrawalFeeType
  monthlyFeeType: 'fixed' | 'percent'
  monthlyFeeCalculationBase: 'capital' | 'monthly_return' | 'withdrawal'
  monthlyFeePercent: number
  monthlyFeeFixed: number
  realizedWithdrawal: number
  realizedReinvestment: number
  closingCurrentCapital: number
  status: ClosingStatus
  notes?: string
}

export default function Closing() {
  const { clients, closings, addClosing, updateClosing, deleteClosing, addEntry, getClient } = useData()
  const { user, isAdminMaster } = useAuth()
  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState<MonthlyClosing | null>(null)
  const [filterClientId, setFilterClientId] = useState<string>('all')
  const [filterStatus, setFilterStatus] = useState<ClosingStatus | 'all'>('all')

  // Filtro de período — padrão: mês atual
  const _now = new Date()
  const _y = _now.getFullYear()
  const _m = String(_now.getMonth() + 1).padStart(2, '0')
  const _lastDay = new Date(_now.getFullYear(), _now.getMonth() + 1, 0).getDate()
  const [filterStartDate, setFilterStartDate] = useState(`${_y}-${_m}-01`)
  const [filterEndDate, setFilterEndDate] = useState(`${_y}-${_m}-${String(_lastDay).padStart(2, '0')}`)

  /** Data de referência do fechamento para filtros de período. */
  function getClosingDate(fc: MonthlyClosing): string {
    return fc.closingDate ?? fc.completedAt?.slice(0, 10) ?? fc.createdAt.slice(0, 10)
  }

  const datesValid = filterStartDate.length === 10 && filterEndDate.length === 10

  // Estorno / cancelamento
  const [reverseTarget, setReverseTarget] = useState<MonthlyClosing | null>(null)
  const [reverseReason, setReverseReason] = useState('')
  const [reverseLoading, setReverseLoading] = useState(false)
  const [reverseError, setReverseError] = useState<string | null>(null)

  const filtered = closings.filter(fc => {
    if (filterClientId !== 'all' && fc.clientId !== filterClientId) return false
    if (filterStatus !== 'all' && fc.status !== filterStatus) return false
    if (datesValid) {
      const d = getClosingDate(fc)
      if (d < filterStartDate || d > filterEndDate) return false
    }
    return true
  }).sort((a, b) => {
    const da = a.closingDate ?? a.referenceMonth
    const db_ = b.closingDate ?? b.referenceMonth
    return db_.localeCompare(da)
  })

  const clientOptions = [
    { value: 'all', label: 'Todos os clientes' },
    ...clients.map(c => ({ value: c.id, label: c.name })),
  ]

  const statusOptions = [
    { value: 'all', label: 'Todos os status' },
    { value: 'pending', label: 'Pendente' },
    { value: 'partial', label: 'Parcial' },
    { value: 'completed', label: 'Concluído' },
    { value: 'review', label: 'Revisar' },
    { value: 'cancelled', label: 'Cancelado' },
    { value: 'reversed', label: 'Estornado' },
  ]

  function openEdit(fc: MonthlyClosing) {
    setEditTarget(fc)
    setShowForm(true)
  }

  function onClose() {
    setShowForm(false)
    setEditTarget(null)
  }

  function openReverseModal(fc: MonthlyClosing) {
    setReverseTarget(fc)
    setReverseReason('')
    setReverseError(null)
  }

  function closeReverseModal() {
    setReverseTarget(null)
    setReverseReason('')
    setReverseError(null)
    setReverseLoading(false)
  }

  async function handleReverse() {
    if (!reverseTarget) return
    if (reverseTarget.status === 'completed' && !reverseReason.trim()) {
      setReverseError('Informe o motivo do estorno.')
      return
    }
    setReverseLoading(true)
    setReverseError(null)
    try {
      const result = await deleteClosing(reverseTarget.id, reverseReason.trim())
      const actionType = result.reversalType === 'reversed' ? 'closing_reversed' : 'closing_cancelled'
      const label = result.reversalType === 'reversed' ? 'Estorno' : 'Cancelamento'
      await addEntry(
        user!.id, user!.name, actionType,
        `${label} do fechamento de ${refMonthToLabel(reverseTarget.referenceMonth)} — ${reverseTarget.clientName}`,
        { clientId: reverseTarget.clientId, clientName: reverseTarget.clientName }
      )
      closeReverseModal()
    } catch (err) {
      setReverseError(err instanceof Error ? err.message : 'Erro ao processar operação.')
      setReverseLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Header: título + botão */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Fechamento Mensal</h1>
          <p className="text-sm text-gray-500">{filtered.length} registro{filtered.length !== 1 ? 's' : ''} encontrado{filtered.length !== 1 ? 's' : ''}</p>
        </div>
        {isAdminMaster && (
          <Button icon={<Plus size={16} />} onClick={() => setShowForm(true)}>
            Novo Fechamento
          </Button>
        )}
      </div>

      {/* Filtros compactos — tudo numa linha */}
      <Card padding="sm">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            options={clientOptions}
            value={filterClientId}
            onChange={e => setFilterClientId(e.target.value)}
            className="flex-1 min-w-[160px]"
          />
          <Select
            options={statusOptions}
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as ClosingStatus | 'all')}
            className="min-w-[150px]"
          />
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <input
              type="date"
              value={filterStartDate}
              onChange={e => setFilterStartDate(e.target.value)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-[7px] text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent"
            />
            <span className="text-xs text-gray-400">até</span>
            <input
              type="date"
              value={filterEndDate}
              onChange={e => setFilterEndDate(e.target.value)}
              className="rounded-lg border border-gray-200 bg-white px-3 py-[7px] text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent"
            />
          </div>
        </div>
      </Card>

      {/* Tabela */}
      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                {['Cliente', 'Data', 'Retorno Mensal', 'Fee', 'Saque', 'Reinvest.', 'Status', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map(fc => (
                <tr key={fc.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-800">{fc.clientName}</td>
                  <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fc.closingDate ? formatDate(fc.closingDate) : refMonthToLabel(fc.referenceMonth)}</td>
                  <td className="px-4 py-3 text-right text-emerald-600">{formatCurrency(fc.monthlyReturnAmount ?? fc.realizedReturn ?? 0)}</td>
                  <td className="px-4 py-3 text-right text-orange-600">{formatCurrency(fc.monthlyFeeAmount ?? fc.monthlyFee ?? 0)}</td>
                  <td className="px-4 py-3 text-right text-gold-600">{formatCurrency(fc.realizedWithdrawal)}</td>
                  <td className="px-4 py-3 text-right text-blue-600">{formatCurrency(fc.realizedReinvestment)}</td>
                  <td className="px-4 py-3"><ClosingStatusBadge status={fc.status} /></td>
                  <td className="px-4 py-3">
                    {isAdminMaster && (
                      <div className="flex items-center gap-2">
                        {fc.status !== 'cancelled' && fc.status !== 'reversed' && (
                          <button
                            className="text-xs text-navy-700 hover:text-navy-900 font-medium"
                            onClick={() => openEdit(fc)}
                          >
                            Editar
                          </button>
                        )}
                        {fc.status !== 'cancelled' && fc.status !== 'reversed' && (
                          <button
                            className="text-xs text-red-600 hover:text-red-800 font-medium flex items-center gap-1"
                            onClick={() => openReverseModal(fc)}
                            title={fc.status === 'completed' ? 'Estornar fechamento' : 'Cancelar fechamento'}
                          >
                            <Trash2 size={12} />
                            {fc.status === 'completed' ? 'Estornar' : 'Cancelar'}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-gray-400">
                    <ClipboardList size={32} className="mx-auto mb-2 opacity-30" />
                    Nenhum fechamento encontrado
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {showForm && (
        <ClosingFormModal
          onClose={onClose}
          clients={clients}
          user={user!}
          addClosing={addClosing}
          updateClosing={updateClosing}
          addEntry={addEntry}
          getClient={getClient}
          editTarget={editTarget}
        />
      )}

      {/* Modal de estorno / cancelamento */}
      {reverseTarget && (
        <Modal
          open
          onClose={closeReverseModal}
          title={
            reverseTarget.status === 'completed'
              ? 'Estornar Fechamento Concluído'
              : 'Cancelar Fechamento'
          }
          size="md"
          footer={
            <>
              <Button variant="outline" onClick={closeReverseModal} disabled={reverseLoading}>Voltar</Button>
              <Button
                variant="danger"
                loading={reverseLoading}
                onClick={handleReverse}
              >
                {reverseTarget.status === 'completed' ? 'Confirmar Estorno' : 'Confirmar Cancelamento'}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            {reverseTarget.status === 'completed' && (
              <div className="flex gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
                <AlertTriangle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-amber-800 mb-1">Atenção: operação irreversível</p>
                  <p className="text-amber-700">
                    O fechamento de <strong>{reverseTarget.clientName}</strong> será marcado como <strong>estornado</strong> e deixará de ser considerado nas métricas do sistema.
                  </p>
                  <p className="text-amber-600 text-xs mt-1">
                    Ref.: {refMonthToLabel(reverseTarget.referenceMonth)} &middot; Retorno Mensal: {formatCurrency(reverseTarget.monthlyReturnAmount ?? reverseTarget.realizedReturn ?? 0)}
                  </p>
                </div>
              </div>
            )}

            {reverseTarget.status !== 'completed' && (
              <p className="text-sm text-gray-600">
                O fechamento de <strong>{refMonthToLabel(reverseTarget.referenceMonth)}</strong> ({reverseTarget.clientName}) será marcado como <strong>cancelado</strong>.
                Esta ação não afeta o capital do cliente pois o fechamento ainda não estava concluído.
              </p>
            )}

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Motivo {reverseTarget.status === 'completed' ? '(obrigatório)' : '(opcional)'}
              </label>
              <textarea
                rows={3}
                className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 resize-none"
                placeholder={reverseTarget.status === 'completed' ? 'Descreva o motivo do estorno...' : 'Descreva o motivo do cancelamento (opcional)...'}
                value={reverseReason}
                onChange={e => setReverseReason(e.target.value)}
              />
            </div>

            {reverseError && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {reverseError}
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}

function ClosingFormModal({
  onClose,
  clients,
  user,
  addClosing,
  updateClosing,
  addEntry,
  getClient,
  editTarget,
}: {
  onClose: () => void
  clients: import('../../types').Client[]
  user: import('../../types').User
  addClosing: ReturnType<typeof useData>['addClosing']
  updateClosing: ReturnType<typeof useData>['updateClosing']
  addEntry: ReturnType<typeof useData>['addEntry']
  getClient: ReturnType<typeof useData>['getClient']
  editTarget: MonthlyClosing | null
}) {
  const today = new Date()

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { isSubmitting },
  } = useForm<ClosingFormValues>({
    defaultValues: editTarget
      ? {
          clientId: editTarget.clientId,
          closingDate: editTarget.closingDate ?? editTarget.completedAt?.slice(0, 10) ?? today.toISOString().slice(0, 10),
          monthlyReturnAmount: editTarget.monthlyReturnAmount ?? editTarget.realizedReturn ?? 0,
          withdrawalFeeType: (editTarget.withdrawalFeeType ?? (
            (editTarget.platformFeePercent ?? 0) <= 2 ? 'two_percent' : 'ten_percent'
          )) as WithdrawalFeeType,
          monthlyFeeType: editTarget.monthlyFeeType ?? 'fixed',
          monthlyFeeCalculationBase: editTarget.monthlyFeeCalculationBase ?? 'monthly_return',
          monthlyFeePercent: editTarget.monthlyFeePercent ?? 0,
          monthlyFeeFixed: editTarget.monthlyFeeFixed ?? editTarget.monthlyFee ?? 0,
          realizedWithdrawal: editTarget.realizedWithdrawal ?? 0,
          realizedReinvestment: editTarget.realizedReinvestment ?? 0,
          closingCurrentCapital: editTarget.closingCurrentCapital ?? 0,
          status: editTarget.status,
          notes: editTarget.notes,
        }
      : {
          status: 'completed' as ClosingStatus,
          closingDate: today.toISOString().slice(0, 10),
          monthlyReturnAmount: 0,
          withdrawalFeeType: 'ten_percent' as WithdrawalFeeType,
          monthlyFeeType: 'fixed' as const,
          monthlyFeeCalculationBase: 'monthly_return' as const,
          monthlyFeePercent: 0,
          monthlyFeeFixed: 0,
          realizedWithdrawal: 0,
          realizedReinvestment: 0,
          closingCurrentCapital: 0,
        },
  })

  const watchedClientId = watch('clientId')
  const watchedFeeType = watch('monthlyFeeType') as 'fixed' | 'percent'
  const watchedFeeBase = watch('monthlyFeeCalculationBase')
  const watchedReturn = watch('monthlyReturnAmount') ?? 0
  const watchedWithdrawalFeeType = (watch('withdrawalFeeType') ?? 'ten_percent') as WithdrawalFeeType
  const watchedFeePercent = watch('monthlyFeePercent') ?? 0
  const watchedFeeFixed = watch('monthlyFeeFixed') ?? 0
  const watchedWithdrawal = watch('realizedWithdrawal') ?? 0
  const watchedReinvestment = watch('realizedReinvestment') ?? 0

  const withdrawalFeePercent = watchedWithdrawalFeeType === 'ten_percent' ? 10 : 2

  const selectedClient = getClient(watchedClientId)
  const capitalBefore = editTarget
    ? (editTarget.capitalBeforeClosing ?? editTarget.capitalBase ?? 0)
    : (selectedClient?.currentCapital ?? 0)

  // Auto-fill ao selecionar cliente (apenas em novo lançamento)
  useEffect(() => {
    if (!watchedClientId || editTarget) return
    const client = getClient(watchedClientId)
    if (!client) return
    // Mapear platformFeePercent do cliente para withdrawalFeeType
    const wFeeType: WithdrawalFeeType =
      (client.platformFeePercent ?? 10) <= 2 ? 'two_percent' : 'ten_percent'
    setValue('withdrawalFeeType', wFeeType)
    const feeType: 'fixed' | 'percent' = client.monthlyFeeType
      ?? (client.monthlyFeeFixed ? 'fixed' : (client.monthlyFeePercent > 0 ? 'percent' : 'fixed'))
    setValue('monthlyFeeType', feeType)
    setValue('monthlyFeeCalculationBase', client.monthlyFeeCalculationBase ?? 'monthly_return')
    setValue('monthlyFeePercent', client.monthlyFeePercent ?? 0)
    setValue('monthlyFeeFixed', client.monthlyFeeFixed ?? 0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedClientId])

  // Cálculos derivados (para preview)
  let monthlyFeeAmount = 0
  if (watchedFeeType === 'fixed') {
    monthlyFeeAmount = watchedFeeFixed
  } else {
    const base = watchedFeeBase === 'capital' ? capitalBefore
      : watchedFeeBase === 'monthly_return' ? watchedReturn
      : watchedWithdrawal
    monthlyFeeAmount = (base ?? 0) * watchedFeePercent / 100
  }
  const platformFeeAmount = watchedWithdrawal * withdrawalFeePercent / 100
  const netWithdrawal = watchedWithdrawal - platformFeeAmount
  const totalGFI = monthlyFeeAmount + platformFeeAmount
  const capitalAfter = capitalBefore + watchedReinvestment

  async function onSubmit(data: ClosingFormValues) {
    const client = getClient(data.clientId)
    const capitalBef = editTarget
      ? (editTarget.capitalBeforeClosing ?? editTarget.capitalBase ?? client?.currentCapital ?? 0)
      : (client?.currentCapital ?? 0)

    // Deriving referenceMonth from closingDate (YYYY-MM)
    const referenceMonth = data.closingDate.slice(0, 7)

    const wdFeePercent = data.withdrawalFeeType === 'ten_percent' ? 10 : 2

    let feeAmt = 0
    if (data.monthlyFeeType === 'fixed') {
      feeAmt = data.monthlyFeeFixed
    } else {
      const base = data.monthlyFeeCalculationBase === 'capital' ? capitalBef
        : data.monthlyFeeCalculationBase === 'monthly_return' ? data.monthlyReturnAmount
        : data.realizedWithdrawal
      feeAmt = (base ?? 0) * data.monthlyFeePercent / 100
    }
    const platFeeAmt = data.realizedWithdrawal * wdFeePercent / 100
    const netWd = data.realizedWithdrawal - platFeeAmt
    const totalGfi = feeAmt + platFeeAmt
    const capAfter = capitalBef + data.realizedReinvestment

    const payload: Omit<MonthlyClosing, 'id' | 'createdAt' | 'updatedAt'> = {
      clientId: data.clientId,
      clientName: client?.name ?? '',
      referenceMonth,
      closingDate: data.closingDate,
      status: data.status,
      notes: data.notes,
      // Campos de saque com taxa
      withdrawalFeeType: data.withdrawalFeeType,
      withdrawalFeePercent: wdFeePercent,
      netWithdrawal: netWd,
      // Campos novos
      monthlyReturnAmount: data.monthlyReturnAmount,
      platformFeePercent: wdFeePercent,
      platformFeeAmount: platFeeAmt,
      monthlyFeeType: data.monthlyFeeType,
      monthlyFeeCalculationBase: data.monthlyFeeCalculationBase,
      monthlyFeePercent: data.monthlyFeePercent,
      monthlyFeeFixed: data.monthlyFeeFixed,
      monthlyFeeAmount: feeAmt,
      totalGFIRemuneration: totalGfi,
      realizedWithdrawal: data.realizedWithdrawal,
      realizedReinvestment: data.realizedReinvestment,
      capitalBeforeClosing: capitalBef,
      capitalAfterClosing: capAfter,
      // Capital Atual manual (campo closingCurrentCapital informado pelo admin)
      closingCurrentCapital: data.closingCurrentCapital ?? 0,
      // Aliases legados (backward compat)
      realizedReturn: data.monthlyReturnAmount,
      platformFee: platFeeAmt,
      monthlyFee: feeAmt,
      capitalBase: capitalBef,
      newCapital: capAfter,
    }

    if (editTarget) {
      await updateClosing(editTarget.id, payload)
    } else {
      await addClosing(payload)
      await addEntry(user.id, user.name, 'monthly_closing',
        `Fechamento de ${referenceMonth} para ${client?.name} — Data: ${data.closingDate}`,
        {
          clientId: data.clientId,
          clientName: client?.name,
          closingDate: data.closingDate,
          amount: data.monthlyReturnAmount,
          withdrawalFeeType: data.withdrawalFeeType,
          withdrawalFeePercent: wdFeePercent,
          platformFeeAmount: platFeeAmt,
          netWithdrawal: netWd,
          monthlyFeeAmount: feeAmt,
        }
      )
    }
    onClose()
  }

  const clientOptions = clients.map(c => ({ value: c.id, label: c.name }))
  const statusOpts = [
    { value: 'pending', label: 'Pendente' },
    { value: 'partial', label: 'Parcial' },
    { value: 'completed', label: 'Concluído' },
    { value: 'review', label: 'Revisar' },
  ]
  const feeBaseOpts = [
    { value: 'capital', label: 'Sobre o capital' },
    { value: 'monthly_return', label: 'Sobre o rendimento mensal' },
    { value: 'withdrawal', label: 'Sobre o saque realizado' },
  ]

  return (
    <Modal
      open
      onClose={onClose}
      title={editTarget ? 'Editar Fechamento' : 'Novo Fechamento Mensal'}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button loading={isSubmitting} onClick={handleSubmit(onSubmit)}>Salvar</Button>
        </>
      }
    >
      <form className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-4">
          <Select
            label="Cliente"
            options={[{ value: '', label: 'Selecione o cliente...' }, ...clientOptions]}
            hint="Ao selecionar, os campos de taxa são preenchidos automaticamente com os dados do contrato"
            {...register('clientId', { required: true })}
          />
          {/* Data do lançamento — campo principal, obrigatório */}
          <Input
            label="Data do Lançamento"
            type="date"
            required
            hint="Data real do lançamento (mês de referência derivado automaticamente)"
            {...register('closingDate', { required: true })}
          />
        </div>

        {/* Info do cliente selecionado */}
        {selectedClient && !editTarget && (
          <div className="bg-navy-50 border border-navy-100 rounded-xl px-4 py-3 text-xs text-navy-800 grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div><p className="text-navy-400 mb-0.5">Estratégia</p><p className="font-semibold">{selectedClient.strategy}</p></div>
            <div><p className="text-navy-400 mb-0.5">Retorno Mensal</p><p className="font-semibold">{selectedClient.grossReturnPercent}%</p></div>
            <div><p className="text-navy-400 mb-0.5">Taxa saque plataforma</p><p className="font-semibold">{selectedClient.platformFeePercent}%</p></div>
            <div>
              <p className="text-navy-400 mb-0.5">Fee mensal</p>
              <p className="font-semibold">
                {selectedClient.monthlyFeeType === 'percent' || (!selectedClient.monthlyFeeFixed && selectedClient.monthlyFeePercent > 0)
                  ? `${selectedClient.monthlyFeePercent}%`
                  : selectedClient.monthlyFeeFixed ? `R$ ${selectedClient.monthlyFeeFixed}` : '—'}
              </p>
            </div>
          </div>
        )}

        {/* Capital antes do fechamento (informativo) */}
        {selectedClient && (
          <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg px-4 py-2 text-xs text-gray-600">
            <span className="font-medium">Capital antes do fechamento:</span>
            <span className="font-bold text-gray-800">{formatCurrency(capitalBefore)}</span>
          </div>
        )}

        {/* Retorno e taxas */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Retorno e Taxas</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Controller
              control={control}
              name="monthlyReturnAmount"
              render={({ field }) => (
                <CurrencyInput
                  label="Retorno Mensal (R$)"
                  required
                  hint="Valor de retorno efetivamente obtido pelo cliente neste mês"
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            <Select
              label="Tipo de Taxa de Saque"
              options={[
                { value: 'ten_percent', label: 'Saque com 10%' },
                { value: 'two_percent', label: 'Saque com 2%' },
              ]}
              hint={`Taxa cobrada sobre o saque — atual: ${withdrawalFeePercent}%`}
              {...register('withdrawalFeeType')}
            />
            <Select
              label="Tipo de Fee Mensal"
              options={[
                { value: 'fixed', label: 'Fee Fixo (R$)' },
                { value: 'percent', label: 'Fee Percentual (%)' },
              ]}
              {...register('monthlyFeeType')}
            />
          </div>

          {watchedFeeType === 'fixed' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-3">
              <Controller
                control={control}
                name="monthlyFeeFixed"
                render={({ field }) => (
                  <CurrencyInput
                    label="Fee Mensal em R$"
                    hint="Valor fixo cobrado como fee de gestão neste mês"
                    value={field.value as number}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
            </div>
          )}

          {watchedFeeType === 'percent' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-3">
              <Controller
                control={control}
                name="monthlyFeePercent"
                render={({ field }) => (
                  <PercentInput
                    label="Fee Mensal em %"
                    hint="Percentual do fee de gestão sobre a base selecionada"
                    value={field.value as number}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                  />
                )}
              />
              <Select
                label="Base de cálculo do Fee"
                options={feeBaseOpts}
                hint="Define sobre qual valor o percentual será aplicado"
                {...register('monthlyFeeCalculationBase')}
              />
            </div>
          )}
        </div>

        {/* Saque e reinvestimento */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Movimentação</p>
          <div className="grid grid-cols-2 gap-4">
            <Controller
              control={control}
              name="realizedWithdrawal"
              render={({ field }) => (
                <CurrencyInput
                  label="Saque Realizado (R$)"
                  hint="Valor efetivamente retirado pelo cliente neste mês"
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
            <Controller
              control={control}
              name="realizedReinvestment"
              render={({ field }) => (
                <CurrencyInput
                  label="Reinvestimento (R$)"
                  hint="Valor que permanece e soma ao capital para o próximo mês"
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
          </div>
        </div>

        {/* Capital Atual */}
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Capital Atual</p>
          <div className="grid grid-cols-2 gap-4">
            <Controller
              control={control}
              name="closingCurrentCapital"
              render={({ field }) => (
                <CurrencyInput
                  label="Capital Atual (R$)"
                  hint="Informado manualmente — não é calculado automaticamente. Opcional."
                  value={field.value as number}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                />
              )}
            />
          </div>
        </div>

        {/* Preview de cálculos */}
        {(selectedClient || editTarget) && (
          <div className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div>
              <p className="text-gray-400 mb-0.5">Fee Mensal Calculado</p>
              <p className="font-bold text-gray-800">{formatCurrency(monthlyFeeAmount)}</p>
            </div>
            <div>
              <p className="text-gray-400 mb-0.5">Taxa saque ({withdrawalFeePercent}%)</p>
              <p className="font-bold text-gray-800">{formatCurrency(platformFeeAmount)}</p>
            </div>
            <div>
              <p className="text-gray-400 mb-0.5">Saque Líquido</p>
              <p className="font-bold text-blue-700">{formatCurrency(netWithdrawal)}</p>
            </div>
            <div>
              <p className="text-gray-400 mb-0.5">Total de Fee</p>
              <p className="font-bold text-orange-700">{formatCurrency(totalGFI)}</p>
            </div>
            <div>
              <p className="text-gray-400 mb-0.5">Capital após fechamento</p>
              <p className="font-bold text-navy-800">{formatCurrency(capitalAfter)}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Select label="Status" options={statusOpts}
            hint="Pendente = não processado | Parcial = em andamento | Concluído = finalizado | Revisar = requer conferência"
            {...register('status')} />
          <Input label="Observações" type="text" placeholder="Observações do fechamento"
            hint="Anotações internas sobre este fechamento"
            {...register('notes')} />
        </div>
      </form>
    </Modal>
  )
}

