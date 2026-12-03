export function Spinner({ className = 'size-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`animate-spin ${className}`} aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  )
}

export function FullPageLoader({ label = 'Memuat…' }: { label?: string }) {
  return (
    <div className="grid min-h-[60svh] place-items-center text-primary" role="status">
      <div className="flex items-center gap-3 text-[0.95rem] text-ink-soft">
        <Spinner className="size-5 text-primary" />
        {label}
      </div>
    </div>
  )
}
