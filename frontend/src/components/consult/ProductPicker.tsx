import { useEffect, useRef, useState } from 'react'
import { formatRupiah } from '../../lib/format'
import { useProducts } from '../../lib/shop'
import { PrescriptionBadge } from '../shop/GolonganBadge'

/** Pharmacist: search the catalogue and drop a product card into the chat. */
export function ProductPicker({ onPick }: { onPick: (productId: number) => void }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const t = window.setTimeout(() => setTerm(q.trim()), 250)
    return () => window.clearTimeout(t)
  }, [q])
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])
  const products = useProducts({ q: term || undefined, page: 1 })

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-ink"
        aria-expanded={open}
        aria-label="Sisipkan produk"
        title="Sisipkan produk"
        onClick={() => setOpen((v) => !v)}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)" />
          <path d="M9.5 9.5l5 5" />
        </svg>
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-20 mb-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl bg-white p-3 shadow-[0_12px_40px_rgb(11_16_51/0.18)] ring-1 ring-line">
          <label htmlFor="cari-produk-chat" className="text-[0.85rem] font-semibold">
            Sisipkan produk dari katalog
          </label>
          <input
            id="cari-produk-chat"
            autoFocus
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama produk"
            className="mt-1.5 h-10 w-full rounded-xl border border-line bg-surface-2 px-3 outline-none focus:border-primary"
          />
          <ul className="mt-2 max-h-64 overflow-y-auto">
            {products.data?.data.slice(0, 8).map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2"
                  onClick={() => {
                    onPick(p.id)
                    setOpen(false)
                    setQ('')
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[0.9rem] font-medium">{p.name}</span>
                    <span className="text-[0.8rem] text-ink-soft">{formatRupiah(p.price)}</span>
                  </span>
                  {p.requires_prescription && <PrescriptionBadge />}
                </button>
              </li>
            ))}
            {products.data && products.data.data.length === 0 && <li className="px-2 py-3 text-[0.88rem] text-ink-soft">Tidak ada produk yang cocok.</li>}
          </ul>
        </div>
      )}
    </div>
  )
}
