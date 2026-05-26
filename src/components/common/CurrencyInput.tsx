import React, { useState } from 'react'
import { Info } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

interface CurrencyInputProps {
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
}

/** Converte string de entrada BRL para número.
 *  Suporta: "1.000,50", "1000,50", "1000.50", "1000" */
function parseBRL(raw: string): number {
  const cleaned = raw.replace(/[^\d,.]/g, '')
  if (!cleaned) return 0
  // Formato BRL com ambos separadores: "1.234,56"
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.')) || 0
  }
  // Apenas vírgula como decimal: "1234,56"
  if (cleaned.includes(',')) {
    return parseFloat(cleaned.replace(',', '.')) || 0
  }
  // Número simples ou decimal com ponto: "1234" ou "1234.56"
  return parseFloat(cleaned) || 0
}

/** Formata número para exibição BRL sem prefixo R$: "1.234,56" */
function toBRLDisplay(value: number | undefined): string {
  if (value === undefined || value === null || isNaN(value as number)) return ''
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value as number)
}

export function CurrencyInput({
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
}: CurrencyInputProps) {
  const [isFocused, setIsFocused] = useState(false)
  const [rawInput, setRawInput] = useState('')

  const displayValue = isFocused ? rawInput : toBRLDisplay(value)
  const inputId = id || name

  function handleFocus(e: React.FocusEvent<HTMLInputElement>) {
    setIsFocused(true)
    // Ao focar, mostra o número bruto para edição fácil
    const raw =
      value != null && !isNaN(value) && value !== 0
        ? String(value)
        : ''
    setRawInput(raw)
    // Seleciona todo o texto após renderização
    requestAnimationFrame(() => e.target.select())
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value
    setRawInput(raw)
    const parsed = parseBRL(raw)
    onChange?.(isNaN(parsed) ? 0 : parsed)
  }

  function handleBlur() {
    setIsFocused(false)
    setRawInput('')
    onBlur?.()
  }

  return (
    <div className={twMerge('flex flex-col gap-1', className)}>
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-gray-700 flex items-center gap-1"
        >
          <span>
            {label}
            {required && <span className="text-red-500 ml-0.5">*</span>}
          </span>
          {hint && (
            <span className="group relative inline-flex items-center ml-1">
              <Info size={13} className="text-gray-400 cursor-help hover:text-navy-600 transition-colors" />
              <span className="pointer-events-none absolute z-[9999] top-5 left-0 w-60 rounded-lg bg-gray-800 px-3 py-2 text-[11px] font-normal text-white leading-relaxed shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-normal">
                <span className="absolute -top-1.5 left-1.5 border-4 border-transparent border-b-gray-800" />
                {hint}
              </span>
            </span>
          )}
        </label>
      )}
      <input
        id={inputId}
        name={name}
        type="text"
        inputMode="decimal"
        disabled={disabled}
        placeholder={placeholder ?? '0,00'}
        value={displayValue}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={handleBlur}
        className={twMerge(
          'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900',
          'placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent',
          'disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed',
          'transition-colors',
          error && 'border-red-400 focus:ring-red-300',
        )}
      />
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}
