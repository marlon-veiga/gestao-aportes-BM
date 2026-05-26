import React from 'react'
import { Info } from 'lucide-react'
import { twMerge } from 'tailwind-merge'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  icon?: React.ReactNode
  rightElement?: React.ReactNode
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, icon, rightElement, className, id, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '_')

    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-gray-700 flex items-center gap-1">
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
        <div className="relative">
          {icon && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none">
              {icon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            {...props}
            className={twMerge(
              'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900',
              'placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent',
              'disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed',
              'transition-colors',
              icon && 'pl-9',
              rightElement && 'pr-10',
              error && 'border-red-400 focus:ring-red-300',
              className
            )}
          />
          {rightElement && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400">
              {rightElement}
            </span>
          )}
        </div>
        {error && <p className="text-xs text-red-500">{error}</p>}
      </div>
    )
  }
)
Input.displayName = 'Input'

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  hint?: string
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, className, id, ...props }, ref) => {
    const inputId = id || label?.toLowerCase().replace(/\s+/g, '_')
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-gray-700 flex items-center gap-1">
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
        <textarea
          ref={ref}
          id={inputId}
          rows={3}
          {...props}
          className={twMerge(
            'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 resize-y',
            'placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-navy-400 focus:border-transparent',
            'disabled:bg-gray-50 transition-colors',
            error && 'border-red-400',
            className
          )}
        />
        {error && <p className="text-xs text-red-500">{error}</p>}
      </div>
    )
  }
)
Textarea.displayName = 'Textarea'
