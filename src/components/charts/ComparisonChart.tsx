import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts'
import type { ScenarioResult } from '../../types'
import { formatCurrencyShort, formatCurrency } from '../../utils/formatters'

interface ComparisonChartProps {
  scenarios: ScenarioResult[]
  height?: number
}

interface TooltipPayload {
  name: string
  value: number
  fill: string
}

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipPayload[]; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg p-3 text-xs min-w-[200px]">
      <p className="font-semibold text-gray-700 mb-2">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center justify-between gap-4 py-0.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ background: entry.fill }} />
            <span className="text-gray-500">{entry.name}</span>
          </div>
          <span className="font-semibold text-gray-800">{formatCurrency(entry.value)}</span>
        </div>
      ))}
    </div>
  )
}

export function ComparisonChart({ scenarios, height = 300 }: ComparisonChartProps) {
  const data = scenarios.map(s => ({
    label: s.label,
    'Capital Final': Math.round(s.finalCapital),
    'Total Sacado': Math.round(s.totalWithdrawn),
    'Total de Fee': Math.round(s.totalGFIRemuneration),
  }))

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 40 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 9, fill: '#9ca3af' }}
          tickLine={false}
          axisLine={false}
          angle={-30}
          textAnchor="end"
          interval={0}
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
          wrapperStyle={{ paddingTop: '10px' }}
        />
        <Bar dataKey="Capital Final" fill="#1B2E5E" radius={[4, 4, 0, 0]} />
        <Bar dataKey="Total Sacado" fill="#C9A84C" radius={[4, 4, 0, 0]} />
        <Bar dataKey="Total de Fee" fill="#6B7280" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}

// ─── Gráfico simples de barras para evolução acumulada ───────────────────────
interface SimpleBarChartProps {
  data: { label: string; value: number }[]
  color?: string
  height?: number
}

export function SimpleBarChart({ data, color = '#1B2E5E', height = 200 }: SimpleBarChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 4, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 9, fill: '#9ca3af' }}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={{ fontSize: 9, fill: '#9ca3af' }}
          tickLine={false}
          axisLine={false}
          tickFormatter={v => formatCurrencyShort(v)}
          width={60}
        />
        <Tooltip
          formatter={(v: number) => [formatCurrency(v), 'Valor']}
          contentStyle={{ fontSize: 11, borderRadius: 8 }}
        />
        <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
