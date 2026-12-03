type Props = {
  value: number
  max: number
  onChange: (value: number) => void
  disabled?: boolean
  label: string
}

export function QuantityStepper({ value, max, onChange, disabled, label }: Props) {
  const btn =
    'grid size-10 place-items-center rounded-full text-lg font-semibold text-ink transition-colors hover:bg-primary-50 disabled:opacity-40 disabled:hover:bg-transparent'
  return (
    <div className="inline-flex items-center rounded-full border border-line bg-white" role="group" aria-label={label}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label="Kurangi">
        −
      </button>
      <output className="min-w-8 text-center font-semibold tabular-nums" aria-live="polite">
        {value}
      </output>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label="Tambah">
        +
      </button>
    </div>
  )
}
