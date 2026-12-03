import type { ReactNode } from 'react'

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'success' | 'info'; children: ReactNode }) {
  const styles = {
    error: 'bg-accent-50 text-accent-700',
    success: 'bg-primary-50 text-primary',
    info: 'bg-primary-50 text-ink',
  }[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-[0.9rem] leading-relaxed ${styles}`}>
      {children}
    </div>
  )
}
