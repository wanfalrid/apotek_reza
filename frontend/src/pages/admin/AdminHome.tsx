import { Link } from 'react-router'
import { AppShell, PageHeader } from '../../components/AppShell'
import { OrderStatusBadge } from '../../components/shop/OrderStatusBadge'
import { Alert } from '../../components/ui/Alert'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/api'
import { useAdminDashboard } from '../../lib/admin'
import { formatRupiah } from '../../lib/format'
import { ADMIN_NAV } from './nav'

export default function AdminHome() {
  const { data, isPending, isError, error } = useAdminDashboard()

  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader title="Dasbor" description="Dihitung langsung dari data toko. Omzet hanya dari pesanan yang sudah lunas dan tidak dibatalkan." />

      {isPending ? (
        <p className="flex items-center gap-2 text-ink-soft">
          <Spinner className="size-4 text-primary" /> Memuat ringkasan…
        </p>
      ) : isError ? (
        <Alert>{errorMessage(error)}</Alert>
      ) : (
        <div className="space-y-8">
          {data.refunds_needed > 0 && (
            <Alert>
              {data.refunds_needed} pembayaran online masuk untuk pesanan yang sudah dibatalkan. Kembalikan dananya lewat dashboard Midtrans, lalu
              hubungi pembeli.
            </Alert>
          )}

          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Omzet hari ini" value={formatRupiah(data.revenue_today)} />
            <Stat label="Omzet bulan ini" value={formatRupiah(data.revenue_month)} />
            <Stat label="Resep menunggu verifikasi" value={String(data.prescriptions_waiting)} to="/admin/pesanan?tab=resep" accent={data.prescriptions_waiting > 0} />
            <Stat
              label="Konsultasi menunggu"
              value={String(data.consultations_waiting ?? 0)}
              to="/admin/konsultasi"
              accent={(data.consultations_waiting ?? 0) > 0}
            />
          </dl>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl bg-white p-6 ring-1 ring-line" aria-labelledby="per-status">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="per-status" className="text-lg font-semibold">
                  Pesanan per status
                </h2>
                <p className="text-[0.88rem] text-ink-mute">{data.orders_today} pesanan baru hari ini</p>
              </div>
              <ul className="mt-4 divide-y divide-line">
                {data.orders_by_status.map((s) => (
                  <li key={s.status} className="flex items-center justify-between py-2.5">
                    <OrderStatusBadge status={s.status} label={s.label} />
                    <span className="font-semibold tabular-nums">{s.count}</span>
                  </li>
                ))}
              </ul>
              <Link to="/admin/pesanan" className="mt-4 inline-flex font-semibold text-primary">
                Kelola pesanan
              </Link>
            </section>

            <section className="rounded-3xl bg-white p-6 ring-1 ring-line" aria-labelledby="stok-menipis">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="stok-menipis" className="text-lg font-semibold">
                  Stok menipis
                </h2>
                <p className="text-[0.88rem] text-ink-mute">stok ≤ {data.low_stock_threshold}</p>
              </div>
              {data.low_stock.length === 0 ? (
                <p className="mt-4 text-ink-soft">Semua produk aktif stoknya di atas batas.</p>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {data.low_stock.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                      <Link to={`/admin/produk/${p.id}`} className="min-w-0 truncate hover:text-primary">
                        {p.name}
                      </Link>
                      <span className={`shrink-0 font-semibold tabular-nums ${p.stock === 0 ? 'text-accent-700' : ''}`}>
                        {p.stock === 0 ? 'Habis' : `${p.stock} ${p.unit}`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {data.low_stock_count > 0 && (
                <Link to="/admin/produk?stok=menipis" className="mt-4 inline-flex font-semibold text-primary">
                  Lihat semua ({data.low_stock_count})
                </Link>
              )}
            </section>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function Stat({ label, value, hint, to, accent }: { label: string; value: string; hint?: string; to?: string; accent?: boolean }) {
  return (
    <div className="rounded-3xl bg-white p-5 ring-1 ring-line">
      <dt className="text-[0.88rem] text-ink-soft">{label}</dt>
      <dd className={`mt-2 font-display text-[1.8rem] leading-none font-semibold tracking-[-0.02em] tabular-nums ${accent ? 'text-accent-700' : ''}`}>
        {value}
      </dd>
      {hint && <dd className="mt-2 text-[0.83rem] text-ink-mute">{hint}</dd>}
      {to && (
        <dd className="mt-3">
          <Link to={to} className="text-[0.88rem] font-semibold text-primary">
            Periksa
          </Link>
        </dd>
      )}
    </div>
  )
}
