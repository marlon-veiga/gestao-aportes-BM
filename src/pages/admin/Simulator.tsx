import { useState, useMemo, useCallback } from 'react'
import {
  Calculator, TrendingUp, DollarSign, ArrowDownCircle, RefreshCw,
  ChevronDown, ChevronRight,
} from 'lucide-react'
import { Card, StatCard } from '../../components/common/Card'
import { Button } from '../../components/common/Button'
import { Input } from '../../components/common/Input'
import { Select } from '../../components/common/Select'
import { runFifoSimulation } from '../../utils/calculations'
import { formatCurrency } from '../../utils/formatters'
import type {
  FifoSimulatorInput,
  FifoStrategyConfig,
  FifoStrategy,
  FifoMonthRow,
} from '../../types'
import { FIFO_STRATEGY_LABELS } from '../../types'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts'

// Formatadores locais
function fUSD(v: number) {
  return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
function fBRL(v: number, rate: number) {
  if (!rate) return ''
  return 'R$ ' + (v * rate).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

// Tooltip customizado
function CustomTooltip({ active, payload, label, usdBrl }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-gray-200 rounded-lg shadow-lg p-3 text-xs min-w-[200px]">
      <p className="font-semibold text-gray-800 mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex justify-between gap-4 mb-1">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-medium">${fUSD(p.value)}{usdBrl ? ` (${fBRL(p.value, usdBrl)})` : ''}</span>
        </div>
      ))}
    </div>
  )
}

// Grupo anual colapsável
function YearGroup({ year, rows, usdBrl }: { year: number; rows: FifoMonthRow[]; usdBrl: number }) {
  const [open, setOpen] = useState(true)
  const yearTotals = rows.reduce(
    (acc, r) => ({
      income: acc.income + r.income,
      reinvested: acc.reinvested + r.reinvested,
      grossWithdrawn: acc.grossWithdrawn + r.grossWithdrawn,
      netWithdrawn: acc.netWithdrawn + r.netWithdrawn,
    }),
    { income: 0, reinvested: 0, grossWithdrawn: 0, netWithdrawn: 0 }
  )

  return (
    <>
      <tr
        className="bg-navy-50 cursor-pointer hover:bg-navy-100 select-none"
        onClick={() => setOpen(o => !o)}
      >
        <td className="px-4 py-2.5 font-bold text-navy-800 flex items-center gap-1.5">
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          {year} — {rows.length} meses
        </td>
        <td className="px-4 py-2.5 text-right font-semibold text-gray-700">${fUSD(yearTotals.income)}</td>
        <td className="px-4 py-2.5 text-right font-semibold text-blue-700">${fUSD(yearTotals.reinvested)}</td>
        <td className="px-4 py-2.5 text-right font-semibold text-amber-700">${fUSD(yearTotals.netWithdrawn)}</td>
        <td className="px-4 py-2.5 text-right text-gray-500">${fUSD(yearTotals.grossWithdrawn)}</td>
        <td className="px-4 py-2.5" />
        <td className="px-4 py-2.5" />
        <td className="px-4 py-2.5" />
      </tr>
      {open && rows.map(r => (
        <tr key={r.month} className="hover:bg-gray-50 border-b border-gray-50">
          <td className="px-4 py-2 pl-10 text-gray-700">{r.label}</td>
          <td className="px-4 py-2 text-right">${fUSD(r.income)}{usdBrl ? <span className="block text-[10px] text-gray-400">{fBRL(r.income, usdBrl)}</span> : null}</td>
          <td className="px-4 py-2 text-right text-blue-600">${fUSD(r.reinvested)}</td>
          <td className="px-4 py-2 text-right text-emerald-600 font-medium">${fUSD(r.netWithdrawn)}</td>
          <td className="px-4 py-2 text-right text-gray-500 text-xs">${fUSD(r.grossWithdrawn)}</td>
          <td className="px-4 py-2 text-right text-navy-700 font-medium">{r.activePackages}</td>
          <td className="px-4 py-2 text-right font-semibold text-gray-800">${fUSD(r.activeCapital)}{usdBrl ? <span className="block text-[10px] text-gray-400">{fBRL(r.activeCapital, usdBrl)}</span> : null}</td>
          <td className="px-4 py-2 text-right text-gray-400 text-xs">${fUSD(r.pendingCash)}</td>
        </tr>
      ))}
    </>
  )
}

// Simulador principal
export default function Simulator() {
  // Inputs
  const [initialInvestment, setInitialInvestment] = useState(10000)
  const [months, setMonths] = useState(24)
  const [usdToBrl, setUsdToBrl] = useState(5.1)
  const [fetchingRate, setFetchingRate] = useState(false)
  const [extraAporteMonths, setExtraAporteMonths] = useState(0)
  const [extraAporteAmount, setExtraAporteAmount] = useState(0)
  const [strategyType, setStrategyType] = useState<FifoStrategy>('full_reinvest')
  const [withdrawPct, setWithdrawPct] = useState(50)
  const [fixedWithdrawal, setFixedWithdrawal] = useState(500)
  const [fixedAdjustPct, setFixedAdjustPct] = useState(0)
  const [fixedAdjustEvery, setFixedAdjustEvery] = useState(12)
  const [fixedStopMonth, setFixedStopMonth] = useState(0)
  const [phasedMonths, setPhasedMonths] = useState(12)
  const [phasedP2Type, setPhasedP2Type] = useState<'full_withdrawal' | 'hybrid' | 'fixed_withdrawal'>('full_withdrawal')
  const [phasedP2Pct, setPhasedP2Pct] = useState(50)
  const [phasedP2Fixed, setPhasedP2Fixed] = useState(500)
  const [fullWithdrawalStartMonth, setFullWithdrawalStartMonth] = useState(0)
  const [ran, setRan] = useState(false)

  // Busca cotação USD/BRL
  const fetchRate = useCallback(async () => {
    setFetchingRate(true)
    try {
      const res = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL')
      const data = await res.json()
      const rate = parseFloat(data.USDBRL?.bid ?? '0')
      if (rate > 0) setUsdToBrl(parseFloat(rate.toFixed(4)))
    } catch {
      // mantém o valor atual
    } finally {
      setFetchingRate(false)
    }
  }, [])

  const buildStrategyConfig = (): FifoStrategyConfig => ({
    type: strategyType,
    withdrawPct,
    fixedWithdrawal,
    fixedAdjustPct: fixedAdjustPct || undefined,
    fixedAdjustEveryMonths: fixedAdjustEvery || undefined,
    fixedStopMonth: fixedStopMonth || undefined,
    phasedAccumulationMonths: phasedMonths,
    phasedPhase2Type: phasedP2Type,
    phasedPhase2WithdrawPct: phasedP2Pct,
    phasedPhase2FixedWithdrawal: phasedP2Fixed,
    fullWithdrawalStartMonth: fullWithdrawalStartMonth || undefined,
  })

  const simulatorInput: FifoSimulatorInput = {
    initialInvestment,
    months,
    usdToBrl,
    extraAporteMonths,
    extraAporteAmount,
    strategyConfig: buildStrategyConfig(),
  }

  const result = useMemo(() => {
    if (!ran) return null
    return runFifoSimulation(simulatorInput)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ran])

  // Agrupar rows por ano
  const rowsByYear = useMemo(() => {
    if (!result) return []
    const map = new Map<number, FifoMonthRow[]>()
    for (const row of result.rows) {
      if (!map.has(row.year)) map.set(row.year, [])
      map.get(row.year)!.push(row)
    }
    return Array.from(map.entries()).sort(([a], [b]) => a - b)
  }, [result])

  // Dados do gráfico (amostragem para não sobrecarregar)
  const chartData = useMemo(() => {
    if (!result) return []
    const step = Math.max(1, Math.floor(result.rows.length / 60))
    return result.rows.filter((_, i) => i % step === 0 || i === result.rows.length - 1).map(r => ({
      label: r.label,
      'Capital Ativo': r.activeCapital,
      'Rendimento': r.income,
      'Sacado Líq.': r.netWithdrawn,
    }))
  }, [result])

  const phase2Options = [
    { value: 'full_withdrawal', label: '100% Saque' },
    { value: 'hybrid', label: 'Híbrido (%)' },
    { value: 'fixed_withdrawal', label: 'Saque Fixo ($)' },
  ]

  return (
    <div className="space-y-6">
      {/* Parâmetros */}
      <Card padding="lg">
        <h2 className="text-base font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Calculator size={18} className="text-navy-700" />
          Parâmetros da Simulação
          <span className="ml-auto text-xs font-normal text-gray-400">Taxa fixa: 12,5% a.m. | Teto: 2,5× | Taxa saque: 10%</span>
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          <Input
            label="Aporte Inicial (USD)"
            type="number"
            min={100}
            step={100}
            value={initialInvestment}
            onChange={e => { setInitialInvestment(Number(e.target.value)); setRan(false) }}
          />
          <Input
            label="Meses de Simulação"
            type="number"
            min={1}
            max={120}
            value={months}
            onChange={e => { setMonths(Number(e.target.value)); setRan(false) }}
          />
          <div className="flex gap-2 items-end">
            <Input
              label="Cotação (R$/USD)"
              type="number"
              step={0.01}
              min={0}
              value={usdToBrl}
              onChange={e => setUsdToBrl(Number(e.target.value))}
              className="flex-1"
            />
            <Button
              size="sm"
              variant="outline"
              className="mb-0.5 flex-shrink-0"
              loading={fetchingRate}
              icon={<RefreshCw size={14} />}
              onClick={fetchRate}
              title="Buscar cotação atual"
            >Atualizar</Button>
          </div>
          <div />
          <Input
            label="Aportes extras — meses"
            type="number"
            min={0}
            value={extraAporteMonths}
            onChange={e => { setExtraAporteMonths(Number(e.target.value)); setRan(false) }}
          />
          <Input
            label="Valor do aporte extra ($)"
            type="number"
            min={0}
            step={100}
            value={extraAporteAmount}
            onChange={e => { setExtraAporteAmount(Number(e.target.value)); setRan(false) }}
          />
          <Input
            label="Iniciar 100% saque no mês (0 = desativado)"
            type="number"
            min={0}
            value={fullWithdrawalStartMonth}
            onChange={e => { setFullWithdrawalStartMonth(Number(e.target.value)); setRan(false) }}
          />
        </div>

        {/* Estratégia */}
        <div className="mt-4 border-t border-gray-100 pt-4">
          <h3 className="text-sm font-semibold text-gray-700 mb-3">Estratégia de Rendimento</h3>
          <div className="flex flex-wrap gap-2 mb-4">
            {Object.entries(FIFO_STRATEGY_LABELS).map(([v, l]) => (
              <button
                key={v}
                onClick={() => { setStrategyType(v as FifoStrategy); setRan(false) }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  strategyType === v
                    ? 'bg-navy-700 text-white border-navy-700'
                    : 'bg-white text-gray-600 border-gray-200 hover:border-navy-400'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          {/* Campos específicos por estratégia */}
          {strategyType === 'hybrid' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 bg-blue-50 rounded-xl p-4">
              <div>
                <label className="text-xs font-medium text-gray-600 mb-1 block">
                  % do rendimento para saque: <strong>{withdrawPct}%</strong>
                </label>
                <input
                  type="range" min={0} max={100} step={5}
                  value={withdrawPct}
                  onChange={e => { setWithdrawPct(Number(e.target.value)); setRan(false) }}
                  className="w-full accent-navy-700"
                />
                <div className="flex justify-between text-[10px] text-gray-400 mt-0.5">
                  <span>0% saque</span><span>100% saque</span>
                </div>
              </div>
              <div className="flex items-center text-sm text-gray-600 pt-4">
                Reinvest.: <strong className="ml-1 text-blue-700">{100 - withdrawPct}%</strong>
              </div>
            </div>
          )}

          {strategyType === 'fixed_withdrawal' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-amber-50 rounded-xl p-4">
              <Input
                label="Saque fixo líquido ($/mês)"
                type="number" min={0} step={100}
                value={fixedWithdrawal}
                onChange={e => { setFixedWithdrawal(Number(e.target.value)); setRan(false) }}
              />
              <Input
                label="Reajuste (%) — 0 = sem reajuste"
                type="number" min={0} step={0.5}
                value={fixedAdjustPct}
                onChange={e => { setFixedAdjustPct(Number(e.target.value)); setRan(false) }}
              />
              <Input
                label="A cada N meses"
                type="number" min={1}
                value={fixedAdjustEvery}
                onChange={e => { setFixedAdjustEvery(Number(e.target.value)); setRan(false) }}
              />
              <Input
                label="Parar saque no mês (0 = nunca)"
                type="number" min={0}
                value={fixedStopMonth}
                onChange={e => { setFixedStopMonth(Number(e.target.value)); setRan(false) }}
              />
            </div>
          )}

          {strategyType === 'phased' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-emerald-50 rounded-xl p-4">
              <Input
                label="Meses de acumulação (fase 1)"
                type="number" min={1}
                value={phasedMonths}
                onChange={e => { setPhasedMonths(Number(e.target.value)); setRan(false) }}
              />
              <Select
                label="Estratégia fase 2"
                options={phase2Options}
                value={phasedP2Type}
                onChange={e => { setPhasedP2Type(e.target.value as any); setRan(false) }}
              />
              {phasedP2Type === 'hybrid' && (
                <Input
                  label="% saque fase 2"
                  type="number" min={0} max={100}
                  value={phasedP2Pct}
                  onChange={e => { setPhasedP2Pct(Number(e.target.value)); setRan(false) }}
                />
              )}
              {phasedP2Type === 'fixed_withdrawal' && (
                <Input
                  label="Saque fixo líquido fase 2 ($)"
                  type="number" min={0} step={100}
                  value={phasedP2Fixed}
                  onChange={e => { setPhasedP2Fixed(Number(e.target.value)); setRan(false) }}
                />
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex justify-end">
          <Button
            size="lg"
            icon={<Calculator size={18} />}
            onClick={() => setRan(true)}
          >
            Simular
          </Button>
        </div>
      </Card>

      {/* Resultados */}
      {result && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Patrimônio Ativo"
              value={`$${fUSD(result.finalActiveCapital)}`}
              subtitle={usdToBrl ? fBRL(result.finalActiveCapital, usdToBrl) : undefined}
              icon={<TrendingUp size={20} />}
              color="blue"
            />
            <StatCard
              title="Ganho Mensal Atual"
              value={`$${fUSD(result.currentMonthlyIncome)}`}
              subtitle={usdToBrl ? fBRL(result.currentMonthlyIncome, usdToBrl) : undefined}
              icon={<DollarSign size={20} />}
              color="gold"
            />
            <StatCard
              title="Total Sacado Líquido"
              value={`$${fUSD(result.totalNetWithdrawn)}`}
              subtitle={usdToBrl ? fBRL(result.totalNetWithdrawn, usdToBrl) : undefined}
              icon={<ArrowDownCircle size={20} />}
              color="green"
            />
            <StatCard
              title="Sacado Bruto Total"
              value={`$${fUSD(result.totalGrossWithdrawn)}`}
              subtitle="antes da taxa de 10%"
              icon={<ArrowDownCircle size={20} />}
              color="green"
            />
          </div>

          {/* Gráfico */}
          <Card padding="lg">
            <h2 className="text-sm font-semibold text-gray-900 mb-4">Evolução — Capital × Rendimento × Saque</h2>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} />
                <Tooltip content={<CustomTooltip usdBrl={usdToBrl} />} />
                <Legend />
                <Line type="monotone" dataKey="Capital Ativo" stroke="#1e3a5f" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Rendimento" stroke="#b8962e" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="Sacado Líq." stroke="#10b981" strokeWidth={1.5} dot={false} strokeDasharray="5 3" />
              </LineChart>
            </ResponsiveContainer>
          </Card>

          {/* Tabela histórica */}
          <Card padding="none">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900">Histórico Mensal</h2>
              <span className="text-xs text-gray-400">{result.rows.length} meses simulados</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    {['Mês', 'Rendimento', 'Reinvestido', 'Sacado Líq.', 'Sacado Bruto', 'Pac. Ativos', 'Capital Ativo', 'Caixa Próx.'].map(h => (
                      <th key={h} className="px-4 py-2.5 text-right first:text-left text-[10px] font-semibold text-gray-500 uppercase whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rowsByYear.map(([year, rows]) => (
                    <YearGroup key={year} year={year} rows={rows} usdBrl={usdToBrl} />
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-gray-100 text-[10px] text-gray-400">
              * Taxa de 10% deduzida no Sacado Líquido. Sacado Bruto = valor debitado do rendimento antes da taxa.
              Pacotes: $1.000, $600 e $100 com rendimento de 12,5%/mês e teto de 2,5× o capital.
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
