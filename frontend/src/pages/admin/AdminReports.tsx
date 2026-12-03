import { useMemo, useState } from 'react'
import { columnHelper, DataTable, inputClass } from '../../components/admin/DataTable'
import { AppShell, PageHeader } from '../../components/AppShell'
import { Alert } from '../../components/ui/Alert'
import { errorMessage } from '../../lib/api'
import { useSalesReport, type SalesReport } from '../../lib/admin'
import { formatRupiah } from '../../lib/format'
import { ADMIN_NAV } from './nav'

/** yyyy-mm-dd in the browser's local time (not UTC). */
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function presets() {
  const today = new Date()
  const y = today.getFullYear()
  const m = today.getMonth()
  const days = (n: number) => new Date(y, m, today.getDate() - n)
  return [
    { label: 'Hari ini', from: iso(today), to: iso(today) },
    { label: '7 hari', from: iso(days(6)), to: iso(today) },
    { label: '30 hari', from: iso(days(29)), to: iso(today) },
    { label: 'Bulan ini', from: iso(new Date(y, m, 1)), to: iso(today) },
    { label: 'Bulan lalu', from: iso(new Date(y, m - 1, 1)), to: iso(new Date(y, m, 0)) },
  ]
}

type Day = SalesReport['days'][number]
type ProductRow = SalesReport['products'][number]
const dayCol = columnHelper<Day>()
const productCol = columnHelper<ProductRow>()

const formatDay = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

export default function AdminReports() {
  const options = useMemo(presets, [])
  const [from, setFrom] = useState(options[3].from)
  const [to, setTo] = useState(options[3].to)
  const report = useSalesReport(from, to)
  const invalid = from > to

  const dayColumns = useMemo(
    () => [
      dayCol.accessor('date', { header: 'Tanggal', sortFn: 'text', cell: (c) => <span className="whitespace-nowrap">{formatDay(c.getValue())}</span> }),
      dayCol.accessor('orders', { header: 'Pesanan', meta: { align: 'right' } }),
      dayCol.accessor('subtotal', { header: 'Penjualan barang', meta: { align: 'right' }, cell: (c) => formatRupiah(c.getValue()) }),
      dayCol.accessor('shipping', { header: 'Ongkir', meta: { align: 'right' }, cell: (c) => formatRupiah(c.getValue()) }),
      dayCol.accessor('total', { header: 'Total', meta: { align: 'right' }, cell: (c) => <span className="font-semibold">{formatRupiah(c.getValue())}</span> }),
    ],
    [],
  )
  const productColumns = useMemo(
    () => [
      productCol.accessor('product_name', { header: 'Produk', cell: ({ row: { original: p } }) => <span>{p.product_name} <span className="text-ink-mute">· {p.unit}</span></span> }),
      productCol.accessor('quantity', { header: 'Terjual', meta: { align: 'right' } }),
      productCol.accessor('revenue', { header: 'Penjualan', meta: { align: 'right' }, cell: (c) => formatRupiah(c.getValue()) }),
    ],
    [],
  )

  const t = report.data?.totals
  const csvUrl = `/api/admin/reports/sales.csv?from=${from}&to=${to}`

  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader
        title="Laporan penjualan"
        description="Dihitung dari pesanan lunas dan tidak dibatalkan, menurut tanggal pembayaran diterima. COD dan bayar di apotek tercatat saat barang diserahkan."
      />

      <div className="mb-6 flex flex-wrap items-end gap-3 rounded-3xl bg-white p-4 ring-1 ring-line sm:p-5">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Periode cepat">
          {options.map((p) => (
            <button
              key={p.label}
              type="button"
              aria-pressed={from === p.from && to === p.to}
              onClick={() => {
                setFrom(p.from)
                setTo(p.to)
              }}
              className={`rounded-full px-3.5 py-1.5 text-[0.88rem] font-semibold transition-colors ${
                from === p.from && to === p.to ? 'bg-primary text-white' : 'bg-surface-2 text-ink-soft hover:text-ink'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <label className="text-[0.88rem] font-medium">
          Dari
          <input type="date" className={`${inputClass} mt-1 block`} value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        </label>
        <label className="text-[0.88rem] font-medium">
          Sampai
          <input type="date" className={`${inputClass} mt-1 block`} value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />
        </label>
        <a href={invalid ? undefined : csvUrl} download aria-disabled={invalid} className={`btn btn-ghost ml-auto ${invalid ? 'pointer-events-none opacity-50' : ''}`}>
          Unduh CSV
        </a>
      </div>

      {invalid ? (
        <Alert>Tanggal akhir harus sama atau setelah tanggal awal.</Alert>
      ) : report.isError ? (
        <Alert>{errorMessage(report.error)}</Alert>
      ) : (
        <div className={`space-y-6 transition-opacity ${report.isFetching ? 'opacity-60' : ''}`}>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Total penjualan', t ? formatRupiah(t.total) : '…'],
              ['Pesanan lunas', t ? String(t.orders) : '…'],
              ['Rata-rata per pesanan', t ? formatRupiah(t.average) : '…'],
              ['Ongkir terkumpul', t ? formatRupiah(t.shipping) : '…'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-3xl bg-white p-5 ring-1 ring-line">
                <dt className="text-[0.88rem] text-ink-soft">{label}</dt>
                <dd className="mt-2 font-display text-[1.6rem] leading-none font-semibold tracking-[-0.02em] tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="harian">
            <h2 id="harian" className="mb-3 text-lg font-semibold">
              Per hari
            </h2>
            <DataTable
              data={report.data?.days ?? []}
              columns={dayColumns}
              caption="Penjualan per hari"
              empty={report.isPending ? 'Memuat…' : 'Tidak ada data.'}
              getRowId={(d) => d.date}
              footer={
                t && (
                  <tr>
                    <td className="px-4 py-3">Total</td>
                    <td className="px-4 py-3 text-right tabular-nums">{t.orders}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(t.subtotal)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(t.shipping)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(t.total)}</td>
                  </tr>
                )
              }
            />
          </section>

          <section aria-labelledby="terlaris">
            <h2 id="terlaris" className="mb-3 text-lg font-semibold">
              Produk terlaris
            </h2>
            <DataTable
              data={report.data?.products ?? []}
              columns={productColumns}
              caption="Produk terlaris pada periode ini"
              empty={report.isPending ? 'Memuat…' : 'Belum ada penjualan pada periode ini.'}
              getRowId={(p) => `${p.product_name}|${p.unit}`}
            />
          </section>
        </div>
      )}
    </AppShell>
  )
}
