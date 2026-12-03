import type { Golongan } from '../../lib/shop'

/**
 * The official Indonesian drug-class marks: green circle (obat bebas), blue circle
 * (obat bebas terbatas), red circle with a black "K" (obat keras). Black outline on all three.
 * These colours are regulatory, not brand colours.
 */
const MARK: Record<Golongan, { fill: string; label: string }> = {
  bebas: { fill: '#16a34a', label: 'Obat bebas' },
  bebas_terbatas: { fill: '#1d5fd6', label: 'Obat bebas terbatas' },
  keras: { fill: '#e11d1d', label: 'Obat keras' },
}

export function GolonganMark({ golongan, className = 'size-5' }: { golongan: Golongan; className?: string }) {
  const { fill, label } = MARK[golongan]
  return (
    <svg viewBox="0 0 24 24" className={className} role="img" aria-label={label}>
      <title>{label}</title>
      <circle cx="12" cy="12" r="10.5" fill={fill} stroke="#000" strokeWidth="2" />
      {golongan === 'keras' && (
        <path d="M8.6 6.5v11M15.6 6.5l-5.4 5.6 5.6 5.4" fill="none" stroke="#000" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )
}

/** Mark plus its name, e.g. on the product page. */
export function GolonganBadge({ golongan }: { golongan: Golongan }) {
  return (
    <span className="inline-flex items-center gap-2 text-[0.88rem] font-medium text-ink">
      <GolonganMark golongan={golongan} />
      {MARK[golongan].label}
    </span>
  )
}

export function PrescriptionBadge({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full bg-accent-50 px-2.5 py-1 text-[0.75rem] font-semibold tracking-[0.02em] text-accent-700 ${className}`}
    >
      Perlu resep
    </span>
  )
}
