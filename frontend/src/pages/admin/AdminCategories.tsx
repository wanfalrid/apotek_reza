import { useMemo, useState } from 'react'
import { columnHelper, DataTable, inputClass, selectClass } from '../../components/admin/DataTable'
import { AppShell, PageHeader } from '../../components/AppShell'
import { CategoryIcon } from '../../components/shop/CategoryIcon'
import { Alert } from '../../components/ui/Alert'
import { errorMessage } from '../../lib/api'
import { CATEGORY_ICONS, useAdminCategories, useDeleteCategory, useSaveCategory, type AdminCategory } from '../../lib/admin'
import { ADMIN_NAV } from './nav'

const col = columnHelper<AdminCategory>()
type Draft = { id?: number; name: string; description: string; icon: string; sort_order: string; is_active: boolean }
const EMPTY: Draft = { name: '', description: '', icon: 'tablet', sort_order: '0', is_active: true }

export default function AdminCategories() {
  const categories = useAdminCategories()
  const save = useSaveCategory()
  const remove = useDeleteCategory()
  const [draft, setDraft] = useState<Draft | null>(null)

  const columns = useMemo(
    () => [
      col.accessor('sort_order', { header: 'Urutan', meta: { align: 'right' } }),
      col.accessor('name', {
        header: 'Kategori',
        cell: ({ row: { original: c } }) => (
          <div className="flex min-w-[14rem] items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary">
              <CategoryIcon icon={c.icon} className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="font-medium">{c.name}</p>
              <p className="text-[0.82rem] text-ink-mute">/produk?kategori={c.slug}</p>
            </div>
          </div>
        ),
      }),
      col.accessor('products_count', { header: 'Produk', meta: { align: 'right' } }),
      col.accessor('is_active', {
        header: 'Status',
        cell: (c) => <span className={c.getValue() ? 'text-ink' : 'text-ink-mute'}>{c.getValue() ? 'Aktif' : 'Nonaktif'}</span>,
      }),
      col.display({
        id: 'aksi',
        header: () => <span className="sr-only">Aksi</span>,
        cell: ({ row: { original: c } }) => (
          <div className="flex justify-end gap-1">
            <button
              type="button"
              className="rounded-full px-3 py-1.5 text-[0.88rem] font-semibold text-primary hover:bg-primary-50"
              onClick={() =>
                setDraft({ id: c.id, name: c.name, description: c.description ?? '', icon: c.icon ?? 'tablet', sort_order: String(c.sort_order), is_active: c.is_active })
              }
            >
              Ubah
            </button>
            {c.products_count === 0 && (
              <button
                type="button"
                className="rounded-full px-3 py-1.5 text-[0.88rem] font-semibold text-accent-700 hover:bg-accent-50"
                onClick={() => window.confirm(`Hapus kategori "${c.name}"?`) && remove.mutate(c.id)}
              >
                Hapus
              </button>
            )}
          </div>
        ),
      }),
    ],
    [remove],
  )

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!draft) return
    save.mutate(
      { id: draft.id, name: draft.name.trim(), description: draft.description.trim() || null, icon: draft.icon, sort_order: Number(draft.sort_order) || 0, is_active: draft.is_active },
      { onSuccess: () => setDraft(null) },
    )
  }

  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader
        title="Kategori"
        description="Kategori nonaktif beserta produknya disembunyikan dari toko. Kategori yang masih berisi produk tidak bisa dihapus."
        actions={
          !draft && (
            <button type="button" className="btn btn-primary" onClick={() => setDraft(EMPTY)}>
              + Tambah kategori
            </button>
          )
        }
      />

      {draft && (
        <form onSubmit={submit} className="mb-6 rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6" aria-label={draft.id ? 'Ubah kategori' : 'Tambah kategori'}>
          <h2 className="text-lg font-semibold">{draft.id ? 'Ubah kategori' : 'Kategori baru'}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-[2fr_1fr_6rem]">
            <label className="block text-[0.9rem] font-medium">
              Nama
              <input required maxLength={80} className={`${inputClass} mt-1.5 w-full`} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
            <label className="block text-[0.9rem] font-medium">
              Ikon
              <select className={`${selectClass} mt-1.5 w-full`} value={draft.icon} onChange={(e) => setDraft({ ...draft, icon: e.target.value })}>
                {CATEGORY_ICONS.map((i) => (
                  <option key={i.value} value={i.value}>
                    {i.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[0.9rem] font-medium">
              Urutan
              <input type="number" min={0} className={`${inputClass} mt-1.5 w-full`} value={draft.sort_order} onChange={(e) => setDraft({ ...draft, sort_order: e.target.value })} />
            </label>
            <label className="block text-[0.9rem] font-medium sm:col-span-3">
              Deskripsi singkat
              <input maxLength={300} className={`${inputClass} mt-1.5 w-full`} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
            </label>
            <label className="flex items-center gap-2 text-[0.92rem]">
              <input type="checkbox" className="size-4 accent-primary" checked={draft.is_active} onChange={(e) => setDraft({ ...draft, is_active: e.target.checked })} />
              Aktif di toko
            </label>
          </div>
          {save.isError && (
            <div className="mt-4">
              <Alert>{errorMessage(save.error)}</Alert>
            </div>
          )}
          <div className="mt-5 flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={save.isPending}>
              Simpan
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setDraft(null)}>
              Batal
            </button>
          </div>
        </form>
      )}

      {remove.isError && (
        <div className="mb-4">
          <Alert>{errorMessage(remove.error)}</Alert>
        </div>
      )}
      {categories.isError ? (
        <Alert>{errorMessage(categories.error)}</Alert>
      ) : (
        <DataTable data={categories.data ?? []} columns={columns} caption="Daftar kategori" empty={categories.isPending ? 'Memuat…' : 'Belum ada kategori.'} getRowId={(c) => String(c.id)} />
      )}
    </AppShell>
  )
}
