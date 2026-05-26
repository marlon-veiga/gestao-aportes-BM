import React from 'react'
import { twMerge } from 'tailwind-merge'

interface CardProps {
  children: React.ReactNode
  className?: string
  padding?: 'none' | 'sm' | 'md' | 'lg'
  hover?: boolean
}

export function Card({ children, className, padding = 'md', hover = false }: CardProps) {
  const paddings = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6' }
  return (
    <div
      className={twMerge(
        'bg-white rounded-xl shadow-card',
        hover && 'transition-shadow hover:shadow-card-hover cursor-pointer',
        paddings[padding],
        className
      )}
    >
      {children}
    </div>
  )
}

interface StatCardProps {
  title: string
  value: string
  subtitle?: string
  icon?: React.ReactNode
  color?: 'blue' | 'gold' | 'green' | 'red' | 'purple'
  trend?: { value: string; positive: boolean }
}

const colorMap = {
  blue: { bg: 'bg-blue-50', text: 'text-blue-600', icon: 'bg-blue-100' },
  gold: { bg: 'bg-amber-50', text: 'text-amber-600', icon: 'bg-amber-100' },
  green: { bg: 'bg-emerald-50', text: 'text-emerald-600', icon: 'bg-emerald-100' },
  red: { bg: 'bg-red-50', text: 'text-red-600', icon: 'bg-red-100' },
  purple: { bg: 'bg-purple-50', text: 'text-purple-600', icon: 'bg-purple-100' },
}

export function StatCard({ title, value, subtitle, icon, color = 'blue', trend }: StatCardProps) {
  const c = colorMap[color]
  return (
    <Card className="flex items-start gap-4">
      {icon && (
        <div className={twMerge('p-3 rounded-xl flex-shrink-0', c.icon)}>
          <span className={twMerge('w-5 h-5 block', c.text)}>{icon}</span>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide truncate">{title}</p>
        <p className="text-2xl font-bold text-gray-900 mt-0.5 leading-tight">{value}</p>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
        {trend && (
          <p className={twMerge('text-xs font-medium mt-1', trend.positive ? 'text-emerald-600' : 'text-red-500')}>
            {trend.positive ? '▲' : '▼'} {trend.value}
          </p>
        )}
      </div>
    </Card>
  )
}
