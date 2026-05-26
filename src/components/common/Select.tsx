import React from 'react'
import { Info } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  hint?: string
  options: { value: string; label: string; disabled?: boolean }[]
  placeholder?: string
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, options, placeholder, className, id, ...props }, ref) => {
    const selectId = id || label?.toLowerCase().replace(/\s+/g, '_')

    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={selectId} className="text-sm font-medium text-gray-700 flex items-center gap-1">
            <span>{label}{props.required && <span className="text-red-500 ml-0.5">*</span>}</span>
            {hint && (
              <span className="group relative inline-flex items-center">
                <Info size={13} className="text-gray-400 cursor-help hover:text-navy-600 transition-colors" />
                <span className="pointer-events-none absolute z-[9999] top-5 left-0 w-60 rounded-lg bg-gray-800 px-3 py-2 text-[11px] font-normal text-white leading-relaxed shadow-xl opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-normal">
                  <span className="absolute -top-1.5 left-1.5 border-4 border-transparent border-b-gray-800" />
                  {hint}
                </span>
              </span>
            )}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          {...props}
          className={twMerge(
            'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900',
            'focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent',
            'disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed',
            'transition-colors appearance-none',
            'bg-[url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 20 20\' fill=\'%236b7280\'%3E%3Cpath fill-rule=\'evenodd\' d=\'M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z\'/%3E%3C/svg%3E")] bg-no-repeat bg-right-3 bg-[length:16px]',
            'pr-9',
            error && 'border-red-400',
            className
          )}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map(opt => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p className="text-xs text-red-500">{error}</p>}
      </div>
    )
  }
)
Select.displayName = 'Select'
