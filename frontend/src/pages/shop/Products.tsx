import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AddToCartButton } from '../../components/shop/AddToCartButton'
import { GolonganMark, PrescriptionBadge } from '../../components/shop/GolonganBadge'
import { ProductImage } from '../../components/shop/ProductImage'
import { ShopLayout } from '../../components/shop/SiteHeader'
import { EmptyState } from '../../components/AppShell'
import { Alert } from '../../components/ui/Alert'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/api'
import { formatRupiah } from '../../lib/format'
import { useCategories, useProducts, type Product } from '../../lib/shop'

const SORTS = [
  { value: 'nama', label: 'Nama A–Z' },
  { value: 'harga_terendah', label: 'Harga terendah' },
  { value: 'harga_tertinggi', label: 'Harga tertinggi' },
]

const GOLONGAN = [
  { value: '', label: 'Semua golongan' },
  { value: 'bebas', label: 'Obat bebas' },
  { value: 'bebas_terbatas', label: 'Obat bebas terbatas' },
  { value: 'keras', label: 'Obat keras (resep)' },
]

const control =
  'h-11 rounded-xl border border-line bg-white px-3 text-[0.93rem] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'

export default function Products() {
  const [params, setParams] = useSearchParams()
  const filters = {
    q: params.get('q') ?? undefined,
    kategori: params.get('kategori') ?? undefined,
    golongan: params.get('golongan') ?? undefined,
    urut: params.get('urut') ?? undefined,
    page: Number(params.get('page') ?? 1),
  }
  const categories = useCategories()
  const products = useProducts(filters)
  const [search, setSearch] = useState(filters.q ?? '')

  const update = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: !('page' in patch) })
  }

  // Search as you type, settled for 300 ms.
  useEffect(() => {
    if ((filters.q ?? '') === search) return
    const t = window.setTimeout(() => update({ q: search.trim() || undefined }), 300)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const active = categories.data?.find((c) => c.slug === filters.kategori)

  return (
    <ShopLayout>
      <div className="mb-8">
        <p className="eyebrow">Katalog</p>
        <h1 className="mt-2 text-[clamp(2rem,4vw,3rem)] leading-[1.02] font-semibold tracking-[-0.03em]">
          {active ? active.name : 'Semua produk'}
        </h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">
          {active?.description ?? 'Harga dan stok mengikuti apotek. Obat resep hanya diserahkan setelah resep diverifikasi apoteker.'}
        </p>
      </div>

      <div className="mb-6 -mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <ul className="flex gap-2 pb-1" aria-label="Kategori">
          <li>
            <button
              type="button"
              onClick={() => update({ kategori: undefined })}
              aria-pressed={!filters.kategori}
              className={`min-h-10 rounded-full px-4 text-[0.9rem] font-medium whitespace-nowrap transition-colors ${
                !filters.kategori ? 'bg-primary text-white' : 'bg-surface-2 text-ink-soft hover:text-ink'
              }`}
            >
              Semua
            </button>
          </li>
          {categories.data?.map((c) => (
            <li key={c.slug}>
              <button
                type="button"
                onClick={() => update({ kategori: c.slug })}
                aria-pressed={filters.kategori === c.slug}
                className={`min-h-10 rounded-full px-4 text-[0.9rem] font-medium whitespace-nowrap transition-colors ${
                  filters.kategori === c.slug ? 'bg-primary text-white' : 'bg-surface-2 text-ink-soft hover:text-ink'
                }`}
              >
                {c.name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="mb-8 flex flex-wrap gap-3">
        <label htmlFor="cari" className="sr-only">
          Cari produk
        </label>
        <input
          id="cari"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama obat atau produk"
          className={`${control} min-w-0 flex-1 basis-64`}
        />
        <label htmlFor="golongan" className="sr-only">
          Golongan obat
        </label>
        <select id="golongan" className={control} value={filters.golongan ?? ''} onChange={(e) => update({ golongan: e.target.value || undefined })}>
          {GOLONGAN.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
        <label htmlFor="urut" className="sr-only">
          Urutkan
        </label>
        <select id="urut" className={control} value={filters.urut ?? 'nama'} onChange={(e) => update({ urut: e.target.value === 'nama' ? undefined : e.target.value })}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      {products.isPending ? (
        <div className="flex items-center gap-2 py-16 text-ink-soft">
          <Spinner className="size-5 text-primary" /> Memuat produk…
        </div>
      ) : products.isError ? (
        <Alert>{errorMessage(products.error)}</Alert>
      ) : products.data.data.length === 0 ? (
        <EmptyState title="Produk tidak ditemukan">
          Coba kata lain, atau tanyakan langsung ke apoteker lewat WhatsApp. Stok di apotek bisa lebih lengkap dari katalog ini.
        </EmptyState>
      ) : (
        <>
          <p className="mb-4 text-[0.9rem] text-ink-mute" aria-live="polite">
            {products.data.meta.total} produk
            {products.isFetching && <Spinner className="ml-2 inline size-3.5 text-primary" />}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {products.data.data.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
          {products.data.meta.last_page > 1 && (
            <nav className="mt-10 flex items-center justify-center gap-2" aria-label="Halaman">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={filters.page <= 1}
                onClick={() => update({ page: String(filters.page - 1) })}
              >
                Sebelumnya
              </button>
              <span className="px-3 text-[0.9rem] text-ink-soft tabular-nums">
                {filters.page} / {products.data.meta.last_page}
              </span>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={filters.page >= products.data.meta.last_page}
                onClick={() => update({ page: String(filters.page + 1) })}
              >
                Berikutnya
              </button>
            </nav>
          )}
        </>
      )}
    </ShopLayout>
  )
}

function ProductCard({ product }: { product: Product }) {
  return (
    <article className="flex h-full flex-col rounded-3xl bg-surface-2 p-3 shadow-[0_1px_0_rgb(11_16_51/0.06)] sm:p-4">
      <Link to={`/produk/${product.slug}`} className="group block rounded-2xl">
        <div className="relative">
          <ProductImage product={product} />
          {product.golongan && <GolonganMark golongan={product.golongan} className="absolute top-2.5 left-2.5 size-6" />}
          {product.requires_prescription && <PrescriptionBadge className="absolute top-2.5 right-2.5" />}
        </div>
        <h2 className="mt-3 line-clamp-2 text-[0.98rem] leading-snug font-semibold text-ink group-hover:text-primary">{product.name}</h2>
      </Link>
      <p className="mt-1 text-[0.83rem] text-ink-mute">{product.unit}</p>
      <p className="mt-2 font-display text-[1.1rem] font-semibold tabular-nums">{formatRupiah(product.price)}</p>
      <div className="mt-auto pt-3">
        <AddToCartButton product={product} compact />
      </div>
    </article>
  )
}
