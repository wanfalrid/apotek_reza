import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { SortingState } from '@tanstack/react-table'
import { columnHelper, DataTable, inputClass, Pager, selectClass } from '../../components/admin/DataTable'
import { AppShell, PageHeader } from '../../components/AppShell'
import { GolonganMark, PrescriptionBadge } from '../../components/shop/GolonganBadge'
import { Alert } from '../../components/ui/Alert'
import { errorMessage } from '../../lib/api'
import { useAdminCategories, useAdminProducts, usePatchProduct, type AdminProduct, type AdminProductFilters } from '../../lib/admin'
import { formatRupiah } from '../../lib/format'
import { ADMIN_NAV } from './nav'

const col = columnHelper<AdminProduct>()

export default function AdminProducts() {
  const [params, setParams] = useSearchParams()
  const filters: AdminProductFilters = {
    q: params.get('q') ?? '',
    category_id: params.get('kategori') ? Number(params.get('kategori')) : '',
    golongan: (params.get('golongan') as AdminProductFilters['golongan']) ?? '',
    status: (params.get('status') as AdminProductFilters['status']) ?? '',
    stok: (params.get('stok') as AdminProductFilters['stok']) ?? '',
    sort: (params.get('sort') as AdminProductFilters['sort']) ?? 'name',
    dir: (params.get('dir') as AdminProductFilters['dir']) ?? 'asc',
    page: Number(params.get('page') ?? 1),
  }
  const set = (key: string, value: string | number) => {
    const next = new URLSearchParams(params)
    if (value === '' || value === undefined) next.delete(key)
    else next.set(key, String(value))
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }

  const [q, setQ] = useState(filters.q ?? '')
  useEffect(() => {
    const id = window.setTimeout(() => q !== (params.get('q') ?? '') && set('q', q.trim()), 300)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  const categories = useAdminCategories()
  const products = useAdminProducts(filters)
  const patch = usePatchProduct()
  const threshold = products.data?.meta.low_stock_threshold ?? 10

  const sorting: SortingState = [{ id: filters.sort!, desc: filters.dir === 'desc' }]
  const onSortingChange = (updater: SortingState | ((old: SortingState) => SortingState)) => {
    const next = typeof updater === 'function' ? updater(sorting) : updater
    const s = next[0] ?? { id: 'name', desc: false }
    const p = new URLSearchParams(params)
    p.set('sort', s.id)
    p.set('dir', s.desc ? 'desc' : 'asc')
    p.delete('page')
    setParams(p, { replace: true })
  }

  const columns = useMemo(
    () => [
      col.accessor('name', {
        header: 'Produk',
        cell: ({ row: { original: p } }) => (
          <div className="flex min-w-[14rem] items-center gap-3">
            {p.image_url ? (
              <img src={p.image_url} alt="" className="size-10 shrink-0 rounded-lg bg-surface-2 object-cover" loading="lazy" />
            ) : (
              <span className="size-10 shrink-0 rounded-lg bg-surface-2" aria-hidden="true" />
            )}
            <div className="min-w-0">
              <Link to={`/admin/produk/${p.id}`} className="font-medium hover:text-primary">
                {p.name}
              </Link>
              <p className="text-[0.82rem] text-ink-mute">
                {p.category?.name} · {p.unit}
              </p>
            </div>
          </div>
        ),
      }),
      col.display({
        id: 'golongan',
        header: 'Golongan',
        cell: ({ row: { original: p } }) => (
          <div className="flex items-center gap-2">
            {p.golongan ? <GolonganMark golongan={p.golongan} className="size-4" /> : <span className="text-ink-mute">—</span>}
            {p.requires_prescription && <PrescriptionBadge />}
          </div>
        ),
      }),
      col.accessor('price', { header: 'Harga', meta: { align: 'right' }, cell: (c) => formatRupiah(c.getValue()) }),
      col.accessor('stock', {
        header: 'Stok',
        meta: { align: 'right' },
        cell: ({ row: { original: p } }) => <StockInput product={p} low={p.stock <= threshold} onSave={(stock) => patch.mutate({ id: p.id, stock })} />,
      }),
      col.accessor('is_active', {
        header: 'Dijual',
        enableSorting: false,
        cell: ({ row: { original: p } }) => (
          <label className="inline-flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={p.is_active}
              onChange={(e) => patch.mutate({ id: p.id, is_active: e.target.checked })}
              aria-label={`${p.name} dijual`}
            />
            <span className="text-[0.85rem] text-ink-soft">{p.is_active ? 'Aktif' : 'Nonaktif'}</span>
          </label>
        ),
      }),
      col.accessor('updated_at', {
        header: 'Diubah',
        cell: (c) => <span className="text-[0.85rem] whitespace-nowrap text-ink-soft">{new Date(c.getValue()).toLocaleDateString('id-ID')}</span>,
      }),
    ],
    [patch, threshold],
  )

  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader
        title="Produk"
        description="Ubah stok langsung di tabel (tekan Enter untuk menyimpan). Produk yang pernah dipesan tidak bisa dihapus, cukup nonaktifkan."
        actions={
          <Link to="/admin/produk/baru" className="btn btn-primary">
            + Tambah produk
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <input type="search" className={`${inputClass} min-w-0 flex-1 sm:max-w-64`} placeholder="Cari nama produk" aria-label="Cari nama produk" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={selectClass} aria-label="Saring kategori" value={filters.category_id} onChange={(e) => set('kategori', e.target.value)}>
          <option value="">Semua kategori</option>
          {categories.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select className={selectClass} aria-label="Saring golongan" value={filters.golongan} onChange={(e) => set('golongan', e.target.value)}>
          <option value="">Semua golongan</option>
          <option value="bebas">Obat bebas</option>
          <option value="bebas_terbatas">Obat bebas terbatas</option>
          <option value="keras">Obat keras</option>
          <option value="none">Bukan obat</option>
        </select>
        <select className={selectClass} aria-label="Saring status" value={filters.status} onChange={(e) => set('status', e.target.value)}>
          <option value="">Aktif & nonaktif</option>
          <option value="aktif">Aktif</option>
          <option value="nonaktif">Nonaktif</option>
        </select>
        <select className={selectClass} aria-label="Saring stok" value={filters.stok} onChange={(e) => set('stok', e.target.value)}>
          <option value="">Semua stok</option>
          <option value="menipis">Menipis (≤ {threshold})</option>
          <option value="habis">Habis</option>
        </select>
      </div>

      {patch.isError && (
        <div className="mb-4">
          <Alert>{errorMessage(patch.error)}</Alert>
        </div>
      )}
      {products.isError ? (
        <Alert>{errorMessage(products.error)}</Alert>
      ) : (
        <>
          <DataTable
            data={products.data?.data ?? []}
            columns={columns}
            caption="Daftar produk"
            empty={products.isPending ? 'Memuat…' : 'Tidak ada produk yang cocok.'}
            sorting={sorting}
            onSortingChange={onSortingChange}
            getRowId={(p) => String(p.id)}
            busy={products.isFetching}
          />
          {products.data && (
            <Pager page={products.data.meta.current_page} lastPage={products.data.meta.last_page} total={products.data.meta.total} onPage={(p) => set('page', p)} />
          )}
        </>
      )}
    </AppShell>
  )
}

function StockInput({ product, low, onSave }: { product: AdminProduct; low: boolean; onSave: (stock: number) => void }) {
  const [value, setValue] = useState(String(product.stock))
  useEffect(() => setValue(String(product.stock)), [product.stock])
  const commit = () => {
    const n = Number(value)
    if (Number.isInteger(n) && n >= 0 && n !== product.stock) onSave(n)
    else setValue(String(product.stock))
  }
  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      value={value}
      aria-label={`Stok ${product.name}`}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      className={`h-9 w-20 rounded-lg border px-2 text-right tabular-nums outline-none focus:border-primary ${
        low ? 'border-accent-700/40 bg-accent-50 font-semibold text-accent-700' : 'border-line bg-white'
      }`}
    />
  )
}
