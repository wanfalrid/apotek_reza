import { Link } from 'react-router'
import { AppShell, EmptyState, PageHeader } from '../../components/AppShell'
import { OrderStatusBadge } from '../../components/shop/OrderStatusBadge'
import { Alert } from '../../components/ui/Alert'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/api'
import { useMe } from '../../lib/auth'
import { formatKm, formatRupiah } from '../../lib/format'
import { useCourierOrders } from '../../lib/kurir'
import { KURIR_NAV } from './nav'

export default function KurirHome() {
  const { data: user } = useMe()
  const orders = useCourierOrders()

  return (
    <AppShell area="Kurir" nav={KURIR_NAV}>
      <PageHeader title={`Halo, ${user?.name.split(' ')[0] ?? ''}`} description="Pesanan yang ditugaskan kepada Anda. Yang sedang diantar tampil paling atas." />
      {orders.isPending ? (
        <p className="flex items-center gap-2 text-ink-soft">
          <Spinner className="size-4 text-primary" /> Memuat tugas…
        </p>
      ) : orders.isError ? (
        <Alert>{errorMessage(orders.error)}</Alert>
      ) : orders.data.length === 0 ? (
        <EmptyState title="Belum ada tugas antar">Pesanan yang ditugaskan admin akan muncul di sini.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {orders.data.map((o) => {
            const cash = o.payment_method !== 'midtrans' && o.payment_status !== 'paid'
            return (
              <li key={o.code}>
                <Link to={`/kurir/pesanan/${o.code}`} className="block rounded-3xl bg-white p-5 ring-1 ring-line transition-colors hover:ring-primary/40">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-lg font-semibold tabular-nums">{o.code}</p>
                      <p className="truncate text-[0.95rem]">{o.recipient_name}</p>
                    </div>
                    <OrderStatusBadge status={o.status} label={o.status_label} />
                  </div>
                  <p className="mt-2 line-clamp-2 text-[0.92rem] text-ink-soft">{o.address_line}</p>
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.88rem]">
                    {o.distance_km !== null && <span>{formatKm(o.distance_km)} dari apotek</span>}
                    <span className={cash ? 'font-semibold text-accent-700' : 'text-ink-soft'}>
                      {cash ? `Tagih tunai ${formatRupiah(o.total)}` : 'Sudah lunas'}
                    </span>
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </AppShell>
  )
}
