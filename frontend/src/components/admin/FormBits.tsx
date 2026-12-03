import { useId, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import type { FieldError } from 'react-hook-form'

const control =
  'mt-1.5 block w-full rounded-xl border bg-white px-3.5 text-base text-ink outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20'

function Shell({ id, label, hint, error, className, children }: { id: string; label: string; hint?: ReactNode; error?: FieldError; className?: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-[0.9rem] font-medium text-ink">
        {label}
      </label>
      {children}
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

type Common = { label: string; hint?: ReactNode; error?: FieldError; className?: string }

export function SelectField({ label, hint, error, className, children, ...rest }: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return (
    <Shell id={id} label={label} hint={hint} error={error} className={className}>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
        className={`${control} h-12 ${error ? 'border-accent-700' : 'border-line'}`}
        {...rest}
      >
        {children}
      </select>
    </Shell>
  )
}

export function TextareaField({ label, hint, error, className, ...rest }: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <Shell id={id} label={label} hint={hint} error={error} className={className}>
      <textarea
        id={id}
        rows={3}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined}
        className={`${control} py-2.5 ${error ? 'border-accent-700' : 'border-line'}`}
        {...rest}
      />
    </Shell>
  )
}

export function FormSection({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-7">
      <h2 className="text-lg font-semibold">{title}</h2>
      {description && <p className="mt-1 text-[0.92rem] leading-relaxed text-ink-soft">{description}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  )
}
