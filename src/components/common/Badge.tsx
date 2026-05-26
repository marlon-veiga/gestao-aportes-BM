import { twMerge } from 'tailwind-merge'
import type { ClosingStatus, ClientStatus } from '../../types'

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'gold'

interface BadgeProps {
  children: React.ReactNode
  variant?: BadgeVariant
  size?: 'sm' | 'md'
  dot?: boolean
  className?: string
}

const variantMap: Record<BadgeVariant, string> = {
  success: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border border-amber-200',
  danger: 'bg-red-50 text-red-700 border border-red-200',
  info: 'bg-blue-50 text-blue-700 border border-blue-200',
  neutral: 'bg-gray-100 text-gray-600 border border-gray-200',
  gold: 'bg-amber-50 text-amber-700 border border-amber-300',
}

const dotColorMap: Record<BadgeVariant, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-red-500',
  info: 'bg-blue-500',
  neutral: 'bg-gray-400',
  gold: 'bg-amber-500',
}

export function Badge({ children, variant = 'neutral', size = 'sm', dot = false, className }: BadgeProps) {
  const sizes = { sm: 'px-2 py-0.5 text-xs', md: 'px-2.5 py-1 text-sm' }
  return (
    <span
      className={twMerge(
        'inline-flex items-center gap-1.5 rounded-full font-medium',
        variantMap[variant],
        sizes[size],
        className
      )}
    >
      {dot && <span className={twMerge('w-1.5 h-1.5 rounded-full flex-shrink-0', dotColorMap[variant])} />}
      {children}
    </span>
  )
}

// ─── Badge de status de fechamento ───────────────────────────────────────────
export function ClosingStatusBadge({ status }: { status: ClosingStatus }) {
  const map: Record<ClosingStatus, { variant: BadgeVariant; label: string }> = {
    pending:   { variant: 'warning', label: 'Pendente' },
    partial:   { variant: 'info',    label: 'Parcial' },
    completed: { variant: 'success', label: 'Concluído' },
    review:    { variant: 'danger',  label: 'Revisar' },
    cancelled: { variant: 'neutral', label: 'Cancelado' },
    reversed:  { variant: 'danger',  label: 'Estornado' },
  }
  const { variant, label } = map[status] ?? { variant: 'neutral' as BadgeVariant, label: status }
  return <Badge variant={variant} dot>{label}</Badge>
}

// ─── Badge de status do cliente ───────────────────────────────────────────────
export function ClientStatusBadge({ status }: { status: ClientStatus }) {
  const map: Record<ClientStatus, { variant: BadgeVariant; label: string }> = {
    active: { variant: 'success', label: 'Ativo' },
    inactive: { variant: 'neutral', label: 'Inativo' },
    pending: { variant: 'warning', label: 'Pendente' },
  }
  const { variant, label } = map[status]
  return <Badge variant={variant} dot>{label}</Badge>
}
