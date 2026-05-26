import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts'
import type { MonthlyProjectionRow } from '../../types'
import { formatCurrencyShort, formatCurrency } from '../../utils/formatters'

interface EvolutionChartProps {
  rows: MonthlyProjectionRow[]
  showWithdrawal?: boolean
  height?: number
}

interface TooltipPayload {
  name: string
  value: number
  color: string
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipPayload[]; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs min-w-[180px]">
      <p className="font-semibold text-gray-700 mb-2">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: entry.color }} />
            <span className="text-gray-500">{entry.name}</span>
          </div>
          <span className="font-semibold text-gray-800">{formatCurrency(entry.value)}</span>
        </div>
      ))}
    </div>
  )
}

export function EvolutionChart({ rows, showWithdrawal = true, height = 300 }: EvolutionChartProps) {
  // Mostrar no máximo 60 pontos. Se houver mais, pegar um a cada N
  const step = Math.max(1, Math.floor(rows.length / 60))
  const data = rows
    .filter((_, i) => i % step === 0)
    .map(r => ({
      label: r.label,
      capital: Math.round(r.finalCapital),
      saque: Math.round(r.clientWithdrawal),
      lucro: Math.round(r.netProfitAfterManagement),
    }))

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
        <defs>
          <linearGradient id="gradCapital" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#1B2E5E" stopOpacity={0.15} />
            <stop offset="95%" stopColor="#1B2E5E" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="gradSaque" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#C9A84C" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#C9A84C" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 10, fill: '#9ca3af' }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={{ fontSize: 10, fill: '#9ca3af' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={v => formatCurrencyShort(v)}
          width={70}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          formatter={(value) => <span className="text-xs text-gray-600">{value}</span>}
          iconSize={8}
          iconType="circle"
        />
        <Area
          type="monotone"
          dataKey="capital"
          name="Capital Projetado"
          stroke="#1B2E5E"
          strokeWidth={2}
          fill="url(#gradCapital)"
          dot={false}
          activeDot={{ r: 4, strokeWidth: 0 }}
        />
        {showWithdrawal && (
          <Area
            type="monotone"
            dataKey="saque"
            name="Saque Mensal"
            stroke="#C9A84C"
            strokeWidth={2}
            fill="url(#gradSaque)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        )}
      </AreaChart>
    </ResponsiveContainer>
  )
}
