import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import type { FieldError } from 'react-hook-form'

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: FieldError
  hint?: ReactNode
}

/** Labelled input with hint and error text wired up for screen readers. */
export function Field({ label, error, hint, className = '', ...input }: FieldProps) {
  const id = useId()
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined

  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[0.9rem] font-medium text-ink">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`mt-1.5 block h-12 w-full rounded-xl border bg-white px-3.5 text-base text-ink transition-colors outline-none placeholder:text-ink-mute focus:border-primary focus:ring-2 focus:ring-primary/20 ${
          error ? 'border-accent-700' : 'border-line'
        }`}
        {...input}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-[0.83rem] text-ink-mute">
          {hint}
        </p>
      )}
      {error?.message && (
        <p id={`${id}-error`} className="mt-1.5 text-[0.83rem] font-medium text-accent-700">
          {error.message}
        </p>
      )}
    </div>
  )
}
