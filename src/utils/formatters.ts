import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'

// ─── Moeda ────────────────────────────────────────────────────────────────────
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatCurrencyShort(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `R$ ${(value / 1_000_000).toFixed(1)}M`
  }
  if (Math.abs(value) >= 1_000) {
    return `R$ ${(value / 1_000).toFixed(1)}K`
  }
  return formatCurrency(value)
}

// ─── Percentual ──────────────────────────────────────────────────────────────
export function formatPercent(value: number, decimals = 2): string {
  return `${value.toFixed(decimals)}%`
}

export function formatPercentBR(value: number, decimals = 2): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value) + '%'
}

// ─── Parsers BRL ─────────────────────────────────────────────────────────────
export const formatCurrencyBRL = formatCurrency

export function parseCurrencyBRL(value: string): number {
  const cleaned = value.replace(/[^\d,.]/g, '')
  if (!cleaned) return 0
  // Formato pt-BR: 1.234,56 → separador milhar = '.', decimal = ','
  if (cleaned.includes(',')) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.')) || 0
  }
  return parseFloat(cleaned) || 0
}

export function parsePercentBR(value: string): number {
  const cleaned = value.replace(/[^\d,.]/g, '')
  if (!cleaned) return 0
  if (cleaned.includes(',')) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.')) || 0
  }
  return parseFloat(cleaned) || 0
}

// ─── Datas ───────────────────────────────────────────────────────────────────
export function formatDate(dateStr: string): string {
  try {
    return format(parseISO(dateStr), 'dd/MM/yyyy', { locale: ptBR })
  } catch {
    return dateStr
  }
}

export function formatDateTime(dateStr: string, timeStr?: string): string {
  const date = formatDate(dateStr)
  return timeStr ? `${date} ${timeStr}` : date
}

export function formatMonthYear(referenceMonth: string): string {
  // referenceMonth: "YYYY-MM"
  try {
    const [year, month] = referenceMonth.split('-').map(Number)
    const date = new Date(year, month - 1, 1)
    return format(date, "MMMM 'de' yyyy", { locale: ptBR })
      .replace(/^\w/, c => c.toUpperCase())
  } catch {
    return referenceMonth
  }
}

// ─── Números ─────────────────────────────────────────────────────────────────
export function formatNumber(value: number, decimals = 2): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

// ─── CPF/CNPJ ────────────────────────────────────────────────────────────────
export function formatDocument(doc: string): string {
  const clean = doc.replace(/\D/g, '')
  if (clean.length === 11) {
    return clean.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
  }
  if (clean.length === 14) {
    return clean.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5')
  }
  return doc
}

// ─── Telefone ────────────────────────────────────────────────────────────────
export function formatPhone(phone: string): string {
  const clean = phone.replace(/\D/g, '')
  if (clean.length === 11) {
    return clean.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3')
  }
  if (clean.length === 10) {
    return clean.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3')
  }
  return phone
}

// ─── Variação percentual ──────────────────────────────────────────────────────
export function calcGrowthPercent(initial: number, current: number): number {
  if (initial === 0) return 0
  return ((current - initial) / initial) * 100
}

export function formatGrowth(initial: number, current: number): string {
  const pct = calcGrowthPercent(initial, current)
  const sign = pct >= 0 ? '+' : ''
  return `${sign}${formatPercent(pct)}`
}

// ─── Mês de referência → label ─────────────────────────────────────────────
export function refMonthToLabel(referenceMonth: string): string {
  try {
    const [year, month] = referenceMonth.split('-').map(Number)
    const date = new Date(year, month - 1, 1)
    return format(date, 'MMM/yyyy', { locale: ptBR }).replace(/^\w/, c => c.toUpperCase())
  } catch {
    return referenceMonth
  }
}
