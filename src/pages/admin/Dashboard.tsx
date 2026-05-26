import { useMemo, useState, useCallback } from 'react'
import {
  DollarSign, Users, TrendingUp, ArrowDownCircle,
  ArrowUpCircle, CheckCircle2, CalendarDays, Wallet, RefreshCw, UserCheck,
} from 'lucide-react'
import { StatCard, Card } from '../../components/common/Card'
import { useData } from '../../contexts/DataContext'
import { formatCurrency } from '../../utils/formatters'
import type { Client, MonthlyClosing } from '../../types'

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Retorna a data de referência do fechamento para filtros de período. */
function getClosingDate(fc: MonthlyClosing): string {
  return fc.closingDate ?? fc.completedAt?.slice(0, 10) ?? fc.createdAt.slice(0, 10)
}

// ─── Agenda de Manutenções (calendário mensal) ────────────────────────────────

function CalendarAgenda({
  clients,
  closings,
  month,
}: {
  clients: Client[]
  closings: MonthlyClosing[]
  month: Date
}) {
  const year = month.getFullYear()
  const monthNum = month.getMonth() + 1

  // Proteção crítica: data inválida causaria Array(NaN) → RangeError → tela branca
  if (isNaN(year) || isNaN(monthNum) || year < 2000 || year > 2100) return null

  const refMonth = `${year}-${String(monthNum).padStart(2, '0')}`

  // clientId → tem fechamento completed neste mês (por referenceMonth)
  const completedSet = useMemo(() => {
    const set = new Set<string>()
    closings
      .filter(fc => fc.status === 'completed' && fc.referenceMonth === refMonth)
      .forEach(fc => set.add(fc.clientId))
    return set
  }, [closings, refMonth])

  // dia → clientes ativos com entryDate naquele dia do mês
  const clientsByDay = useMemo(() => {
    const map = new Map<number, Client[]>()
    clients
      .filter(c => c.status === 'active' && !c.isDeleted)
      .forEach(client => {
        const day = new Date(client.entryDate + 'T00:00:00').getDate()
        const prev = map.get(day) ?? []
        map.set(day, [...prev, client])
      })
    return map
  }, [clients])

  const firstDay = new Date(year, monthNum - 1, 1)
  const daysInMonth = new Date(year, monthNum, 0).getDate()
  const startDow = firstDay.getDay() // 0 = domingo

  const monthLabel = firstDay.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  const today = new Date()
  const isCurrentMonth =
    today.getFullYear() === year && today.getMonth() + 1 === monthNum

  // Proteção extra: valores NaN causariam Array(NaN) → RangeError
  const safeDaysInMonth = Number.isFinite(daysInMonth) && daysInMonth > 0 ? daysInMonth : 0
  const safeStartDow   = Number.isFinite(startDow)   && startDow   >= 0 ? startDow   : 0

  const cells: (number | null)[] = [
    ...Array(safeStartDow).fill(null),
    ...Array.from({ length: safeDaysInMonth }, (_, i) => i + 1),
  ]
  if (cells.length === 0) return null
  while (cells.length % 7 !== 0) cells.push(null)

  const DOW = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

  return (
    <Card padding="none">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
        <CalendarDays size={16} className="text-navy-600" />
        <h2 className="text-sm font-semibold text-gray-900">Agenda de Manutenções</h2>
        <span className="ml-auto text-xs text-gray-400 capitalize">{monthLabel}</span>
      </div>
      <div className="p-4">
        {/* Cabeçalho — dias da semana */}
        <div className="grid grid-cols-7 gap-1 mb-1">
          {DOW.map(d => (
            <div
              key={d}
              className="text-center text-[10px] font-semibold text-gray-400 uppercase py-1"
            >
              {d}
            </div>
          ))}
        </div>

        {/* Grade de dias */}
        <div className="grid grid-cols-7 gap-[3px]">
          {cells.map((day, i) => {
            if (!day) return <div key={`e-${i}`} className="min-h-[72px] border border-transparent" />
            const dayClients = clientsByDay.get(day) ?? []
            const isToday = isCurrentMonth && today.getDate() === day
            const MAX_VISIBLE = 2
            const visible = dayClients.slice(0, MAX_VISIBLE)
            const extra = dayClients.length - MAX_VISIBLE

            return (
              <div
                key={day}
                className={`min-h-[72px] flex flex-col border-2 rounded-md p-1.5 ${
                  isToday
                    ? 'border-gold-400 bg-gold-50'
                    : dayClients.length > 0
                    ? 'border-gray-300 bg-white shadow-sm'
                    : 'border-gray-200 bg-gray-50'
                }`}
              >
                {/* Número do dia */}
                <span
                  className={`block text-[11px] font-bold leading-none mb-1 ${
                    isToday ? 'text-gold-600' : 'text-gray-500'
                  }`}
                >
                  {day}
                </span>
                {/* Lista de clientes */}
                <div className="flex flex-col gap-[3px] overflow-hidden">
                  {visible.map(c => {
                    const done = completedSet.has(c.id)
                    const firstName = c.name.split(' ')[0]
                    return (
                      <span
                        key={c.id}
                        className={`block text-[9px] font-semibold truncate px-1 py-[2px] rounded leading-none ${
                          done
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-orange-100 text-orange-700'
                        }`}
                        title={`${c.name} — ${done ? 'Concluído' : 'Pendente'}`}
                      >
                        {firstName}
                      </span>
                    )
                  })}
                  {extra > 0 && (
                    <span className="block text-[9px] text-gray-400 font-medium px-1 leading-none">
                      +{extra}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>

        {/* Legenda */}
        <div className="flex items-center gap-4 mt-3 text-[10px] text-gray-500">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded bg-emerald-100 border border-emerald-300" />
            Concluído
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded bg-orange-50 border border-orange-300" />
            Pendente
          </span>
        </div>
      </div>
    </Card>
  )
}

// ─── Dashboard principal ───────────────────────────────────────────────────────
export default function AdminDashboard() {
  const { clients, closings, refreshData, isLoadingData } = useData()
  const [refreshFeedback, setRefreshFeedback] = useState<'idle' | 'ok'>('idle')

  const handleRefresh = useCallback(() => {
    refreshData()
    setRefreshFeedback('ok')
    setTimeout(() => setRefreshFeedback('idle'), 2000)
  }, [refreshData])

  // ─── Filtro de período (padrão: mês corrente completo) ──────────────────────
  const now = new Date()
  const defaultStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    .toISOString()
    .slice(0, 10)

  const [startDate, setStartDate] = useState(defaultStart)
  const [endDate, setEndDate] = useState(defaultEnd)

  // Datas só são válidas quando ambas têm 10 caracteres (YYYY-MM-DD)
  const datesValid = startDate.length === 10 && endDate.length === 10

  // ─── Fechamentos filtrados: completed, no período, não deletados ────────────
  const filteredClosings = useMemo(() => {
    return closings.filter(fc => {
      if (fc.status !== 'completed') return false
      if (fc.isDeleted) return false
      if (!datesValid) return true // datas incompletas: mostra todos
      const d = getClosingDate(fc)
      return d >= startDate && d <= endDate
    })
  }, [closings, startDate, endDate, datesValid])

  // ─── Clientes ativos com entryDate dentro do período ───────────────────────
  const filteredClients = useMemo(() => {
    return clients.filter(
      c =>
        c.status === 'active' &&
        !c.isDeleted &&
        (!datesValid || (c.entryDate >= startDate && c.entryDate <= endDate))
    )
  }, [clients, startDate, endDate, datesValid])

  // Todos os ativos (independente do período)
  const activeClients = useMemo(
    () => clients.filter(c => c.status === 'active' && !c.isDeleted),
    [clients]
  )

  // Todos os não-deletados (total geral)
  const allClients = useMemo(
    () => clients.filter(c => !c.isDeleted),
    [clients]
  )

  // ─── Métricas ──────────────────────────────────────────────────────────────
  const metrics = useMemo(() => {
    const totalEntradaInicial = filteredClients.reduce((s, c) => s + c.initialInvestment, 0)
    const lucroGerado = filteredClosings.reduce(
      (s, fc) => s + (fc.monthlyReturnAmount ?? fc.realizedReturn ?? 0),
      0
    )
    // Contadores de clientes
    const totalCadastrados = allClients.length
    const clientesEntrarampPeriodo = filteredClients.length
    const clientesAtivos = activeClients.length
    const totalFee = filteredClosings.reduce(
      (s, fc) => s + (fc.monthlyFeeAmount ?? fc.monthlyFee ?? 0),
      0
    )
    const totalSacadoBruto = filteredClosings.reduce(
      (s, fc) => s + Number(fc.realizedWithdrawal ?? 0),
      0
    )
    const closings10 = filteredClosings.filter(
      fc => Number(fc.withdrawalFeePercent) === 10 || fc.withdrawalFeeType === 'ten_percent'
    )
    const closings2 = filteredClosings.filter(
      fc => Number(fc.withdrawalFeePercent) === 2 || fc.withdrawalFeeType === 'two_percent'
    )
    const totalSacadoCom10 = closings10.reduce((s, fc) => {
      const gross = Number(fc.realizedWithdrawal ?? 0)
      const net = fc.netWithdrawal != null ? Number(fc.netWithdrawal) : gross * 0.9
      return s + net
    }, 0)
    const totalSacadoCom2 = closings2.reduce((s, fc) => {
      const gross = Number(fc.realizedWithdrawal ?? 0)
      const net = fc.netWithdrawal != null ? Number(fc.netWithdrawal) : gross * 0.98
      return s + net
    }, 0)
    const totalReinvestido = filteredClosings.reduce(
      (s, fc) => s + (fc.realizedReinvestment ?? 0),
      0
    )
    const fechamentosConcluidos = filteredClosings.length

    return {
      totalEntradaInicial,
      lucroGerado,
      totalCadastrados,
      clientesEntrarampPeriodo,
      clientesAtivos,
      totalFee,
      totalSacadoBruto,
      totalSacadoCom10,
      totalSacadoCom2,
      totalReinvestido,
      fechamentosConcluidos,
    }
  }, [filteredClients, filteredClosings, activeClients, allClients])

  // Mês do calendário = mês da data início do filtro
  // Guard: se startDate for vazia ou inválida, usa o mês atual (evita tela branca)
  const calendarMonth = useMemo(() => {
    if (!startDate || startDate.length < 10) return new Date()
    const d = new Date(startDate + 'T00:00:00')
    return isNaN(d.getTime()) ? new Date() : d
  }, [startDate])

  return (
    <div className="space-y-6">
      {/* Cabeçalho + filtro de período */}
      <div className="flex flex-col sm:flex-row sm:items-end gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500">Indicadores do período selecionado</p>
        </div>
        <div className="flex flex-wrap items-end gap-3 sm:ml-auto">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Data início
            </label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="block rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Data fim
            </label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="block rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-navy-400"
            />
          </div>
          {/* Botão Atualizar */}
          <button
            onClick={handleRefresh}
            disabled={isLoadingData}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors self-end ${
              refreshFeedback === 'ok'
                ? 'border-emerald-400 bg-emerald-50 text-emerald-700'
                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
            title="Recarregar dados do Firestore"
          >
            <RefreshCw size={14} className={isLoadingData ? 'animate-spin' : ''} />
            {refreshFeedback === 'ok' ? 'Atualizado!' : 'Atualizar'}
          </button>
        </div>
      </div>

      {/* Cards — linha 1: financeiro */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          title="Total de Entrada Inicial"
          value={formatCurrency(metrics.totalEntradaInicial)}
          subtitle="Clientes com entrada no período"
          icon={<DollarSign size={20} />}
          color="blue"
        />
        <StatCard
          title="Lucro Gerado"
          value={formatCurrency(metrics.lucroGerado)}
          subtitle="Retorno mensal lançado"
          icon={<TrendingUp size={20} />}
          color="green"
        />
        <StatCard
          title="Total de Fee"
          value={formatCurrency(metrics.totalFee)}
          subtitle="Fee lançado no período"
          icon={<Wallet size={20} />}
          color="blue"
        />
        <StatCard
          title="Fechamentos Concluídos"
          value={String(metrics.fechamentosConcluidos)}
          subtitle="No período selecionado"
          icon={<CheckCircle2 size={20} />}
          color="blue"
        />
      </div>

      {/* Cards — linha 2: clientes */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total de Clientes"
          value={String(metrics.totalCadastrados)}
          subtitle="Todos os cadastrados"
          icon={<Users size={20} />}
          color="gold"
        />
        <StatCard
          title="Entraram no Período"
          value={String(metrics.clientesEntrarampPeriodo)}
          subtitle="Ativos com entrada no período"
          icon={<UserCheck size={20} />}
          color="green"
        />
        <StatCard
          title="Clientes Ativos"
          value={String(metrics.clientesAtivos)}
          subtitle="Total geral de ativos"
          icon={<Users size={20} />}
          color="blue"
        />
      </div>

      {/* Cards — linha 3: saques */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <StatCard
          title="Total Sacado Bruto"
          value={formatCurrency(metrics.totalSacadoBruto)}
          subtitle="Saques realizados brutos"
          icon={<ArrowDownCircle size={20} />}
          color="red"
        />
        <StatCard
          title="Sacado Líquido com 10%"
          value={formatCurrency(metrics.totalSacadoCom10)}
          subtitle="Líquido dos saques com taxa 10%"
          icon={<ArrowDownCircle size={20} />}
          color="red"
        />
        <StatCard
          title="Sacado Líquido com 2%"
          value={formatCurrency(metrics.totalSacadoCom2)}
          subtitle="Líquido dos saques com taxa 2%"
          icon={<ArrowDownCircle size={20} />}
          color="red"
        />
        <StatCard
          title="Total Reinvestido"
          value={formatCurrency(metrics.totalReinvestido)}
          subtitle="Reaportes realizados"
          icon={<ArrowUpCircle size={20} />}
          color="green"
        />
      </div>

      {/* Agenda de Manutenções */}
      <CalendarAgenda clients={clients} closings={closings} month={calendarMonth} />
    </div>
  )
}
