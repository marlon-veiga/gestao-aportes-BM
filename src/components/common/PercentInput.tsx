import React, { useState } from 'react'
import { Info } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

interface PercentInputProps {
  label?: string
  hint?: string
  error?: string
  required?: boolean
  disabled?: boolean
  placeholder?: string
  className?: string
  value?: number
  onChange?: (value: number) => void
  onBlur?: () => void
  name?: string
  id?: string
  decimals?: number
}

/** Converte string de entrada (pt-BR) para número de percentual.
 *  Suporta: "10,50%", "10.5", "10,5", "10" */
function parsePercent(raw: string): number {
  const cleaned = raw.replace(/[^\d,.]/g, '')
  if (!cleaned) return 0
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.')) || 0
  }
  if (cleaned.includes(',')) {
    return parseFloat(cleaned.replace(',', '.')) || 0
  }
  return parseFloat(cleaned) || 0
}

/** Formata número para exibição pt-BR com símbolo %: "10,50%" */
function toPercentDisplay(value: number | undefined, decimals: number): string {
  if (value === undefined || value === null || isNaN(value as number)) return ''
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value as number) + '%'
}

export function PercentInput({
  label,
  hint,
  error,
  required,
  disabled,
  placeholder,
  className,
  value,
  onChange,
  onBlur,
  name,
  id,
  decimals = 2,
}: PercentInputProps) {
  const [isFocused, setIsFocused] = useState(false)
  const [rawText, setRawText] = useState<string>('')

  // Valor exibido: no foco mostra bruto (ex: "10.5"), fora mostra formatado (ex: "10,50%")
  const displayValue = isFocused
    ? rawText
    : toPercentDisplay(value, decimals)

  function handleFocus(e: React.FocusEvent<HTMLInputElement>) {
    setIsFocused(true)
    // Inicia com o valor numérico bruto formatado com ponto (EN)
    const num = value ?? 0
    setRawText(num === 0 ? '' : String(num))
    // Seleciona tudo para facilitar edição
    setTimeout(() => e.target.select(), 0)
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value
    setRawText(raw)
    const parsed = parsePercent(raw)
    onChange?.(parsed)
  }

  function handleBlur() {
    setIsFocused(false)
    setRawText('')
    onBlur?.()
  }

  const hasError = Boolean(error)
  const inputId = id ?? name

  return (
    <div className={twMerge('flex flex-col gap-1', className)}>
      {label && (
        <div className="flex items-center gap-1">
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-gray-700"
          >
            {label}
            {required && <span className="text-red-500 ml-0.5">*</span>}
          </label>
          {hint && (
            <div className="relative group">
              <Info size={13} className="text-gray-400 cursor-help" />
              <div className="absolute left-5 top-0 z-20 hidden group-hover:block w-56 rounded-lg bg-gray-800 px-3 py-2 text-xs text-white shadow-lg">
                {hint}
              </div>
            </div>
          )}
        </div>
      )}
      <input
        id={inputId}
        name={name}
        type="text"
        inputMode="decimal"
        disabled={disabled}
        placeholder={placeholder ?? '0,00%'}
        value={displayValue}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={handleBlur}
        className={twMerge(
          'block w-full rounded-lg border px-3 py-2 text-sm transition-colors',
          'placeholder:text-gray-400',
          hasError
            ? 'border-red-300 bg-red-50 focus:border-red-500 focus:ring-red-500/20'
            : 'border-gray-300 bg-white focus:border-gold-500 focus:ring-gold-500/20',
          'focus:outline-none focus:ring-2',
          disabled && 'cursor-not-allowed bg-gray-50 text-gray-400',
        )}
      />
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  )
}

export default PercentInput
