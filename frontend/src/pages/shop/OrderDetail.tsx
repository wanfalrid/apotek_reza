import { Link, useParams } from 'react-router'
import { GolonganMark } from '../../components/shop/GolonganBadge'
import { OrderStatusBadge } from '../../components/shop/OrderStatusBadge'
import { ShopLayout } from '../../components/shop/SiteHeader'
import { Alert } from '../../components/ui/Alert'
import { FullPageLoader } from '../../components/ui/Spinner'
import { errorMessage, isApiError } from '../../lib/api'
import { formatDateTime, formatKm, formatRupiah } from '../../lib/format'
import { useState } from 'react'
import { useMe } from '../../lib/auth'
import { PaymentPanel } from '../../components/shop/PaymentPanel'
import { useQueryClient } from '@tanstack/react-query'
import { DeliveryTracking } from '../../components/shop/DeliveryTracking'
import { usePrivateChannel, useRealtimeConnected } from '../../lib/echo'
import { useCancelOrder, useOrder, type CourierPosition, type Order, type Tracking } from '../../lib/shop'

const NEXT_STEP: Partial<Record<string, string>> = {
  menunggu_verifikasi_resep:
    'Apoteker sedang memeriksa resep Anda. Kami kabari setelah resep disetujui, lalu Anda bisa memilih cara bayar.',
  menunggu_pembayaran: 'Pilih cara bayar untuk melanjutkan pesanan.',
  diproses: 'Pesanan sedang disiapkan di apotek.',
  siap_diambil: 'Pesanan siap. Silakan ambil di apotek dan tunjukkan kode pesanan.',
  siap_diantar: 'Pesanan siap dan menunggu kurir.',
  sedang_diantar: 'Kurir Apotek Reza sedang menuju alamat Anda. Posisinya tampil di peta di bawah.',
}

export default function OrderDetail() {
  const { code } = useParams()
  const live = useRealtimeConnected()
  const qc = useQueryClient()
  // Realtime first; when the socket is down the order is re-checked every 10 s.
  const { data: order, isPending, isError, error } = useOrder(code, live ? undefined : 10_000)
  usePrivateChannel(code ? `orders.${code}` : null, {
    'order.status': () => {
      qc.invalidateQueries({ queryKey: ['order', code] })
      qc.invalidateQueries({ queryKey: ['tracking', code] })
    },
    'courier.location': (position: CourierPosition) =>
      qc.setQueryData<Tracking>(['tracking', code], (t) => (t ? { ...t, location: position } : t)),
  })
  const { data: me } = useMe()
  // Staff can open any order page, but paying and cancelling are the buyer's actions.
  const isBuyer = me?.role === 'customer'

  if (isPending) return <ShopLayout><FullPageLoader /></ShopLayout>
  if (isError) {
    return (
      <ShopLayout>
        <Alert>
          {isApiError(error, 403) || isApiError(error, 404) ? 'Pesanan tidak ditemukan di akun Anda.' : errorMessage(error)}
        </Alert>
      </ShopLayout>
    )
  }

  const history = [...(order.history ?? [])].reverse()

  return (
    <ShopLayout>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">Pesanan</p>
          <h1 className="mt-2 font-display text-[clamp(1.8rem,3.6vw,2.6rem)] leading-tight font-semibold tracking-[-0.02em] tabular-nums">{order.code}</h1>
          <p className="mt-1 text-ink-soft">Dibuat {formatDateTime(order.created_at)}</p>
        </div>
        <OrderStatusBadge status={order.status} label={order.status_label} />
      </div>

      {NEXT_STEP[order.status] && (
        <div className="mb-8">
          <Alert tone="info">{NEXT_STEP[order.status]}</Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)] lg:gap-8">
        <div className="space-y-6">
          <DeliveryTracking order={order} live={live} />

          <section className="rounded-3xl bg-surface-2 p-5 sm:p-7" aria-labelledby="isi">
            <h2 id="isi" className="text-lg font-semibold">
              Isi pesanan
            </h2>
            <ul className="mt-4 divide-y divide-line">
              {order.items?.map((i, idx) => (
                <li key={idx} className="flex items-start justify-between gap-4 py-3">
                  <div className="flex min-w-0 gap-2.5">
                    {i.golongan && <GolonganMark golongan={i.golongan} className="mt-0.5 size-4 shrink-0" />}
                    <div className="min-w-0">
                      <p className="font-medium">{i.product_name}</p>
                      <p className="text-[0.85rem] text-ink-mute">
                        {i.quantity} × {formatRupiah(i.price)} · {i.unit}
                      </p>
                    </div>
                  </div>
                  <p className="shrink-0 font-semibold tabular-nums">{formatRupiah(i.line_total)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-2 border-t border-line pt-4 text-[0.95rem]">
              <div className="flex justify-between">
                <dt className="text-ink-soft">Subtotal</dt>
                <dd className="tabular-nums">{formatRupiah(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">Ongkos kirim</dt>
                <dd className="tabular-nums">{order.fulfillment === 'ambil' ? 'Gratis' : formatRupiah(order.shipping_fee)}</dd>
              </div>
              <div className="flex justify-between text-lg font-semibold">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatRupiah(order.total)}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-3xl bg-surface-2 p-5 sm:p-7" aria-labelledby="riwayat">
            <h2 id="riwayat" className="text-lg font-semibold">
              Riwayat status
            </h2>
            <ol className="mt-5 space-y-5 border-l-2 border-primary-100 pl-5">
              {history.map((h, idx) => (
                <li key={idx} className="relative">
                  <span
                    className={`absolute top-1.5 -left-[1.62rem] size-3 rounded-full ring-4 ring-surface-2 ${idx === 0 ? 'bg-primary' : 'bg-primary-200'}`}
                    aria-hidden="true"
                  />
                  <p className="font-semibold">{h.status_label}</p>
                  <p className="text-[0.85rem] text-ink-mute">{formatDateTime(h.at)}</p>
                  {h.note && <p className="mt-1 text-[0.92rem] text-ink-soft">{h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className={`space-y-6 ${isBuyer && order.can_be_paid ? 'max-lg:order-first' : ''}`}>
          {isBuyer ? (
            <PaymentPanel order={order} />
          ) : (
            <section className="rounded-3xl bg-surface-2 p-6">
              <h2 className="text-lg font-semibold">Pembayaran</h2>
              <p className="mt-2 text-[0.95rem]">
                {order.payment_method_label ?? 'Belum dipilih'} · <span className="font-semibold">{order.payment_status_label}</span>
              </p>
            </section>
          )}

          <section className="rounded-3xl bg-surface-2 p-6" aria-labelledby="penerimaan">
            <h2 id="penerimaan" className="text-lg font-semibold">
              {order.fulfillment_label}
            </h2>
            {order.fulfillment === 'antar' ? (
              <div className="mt-3 space-y-1 text-[0.95rem]">
                <p className="font-medium">
                  {order.recipient_name} · <span className="tabular-nums">{order.recipient_phone}</span>
                </p>
                <p className="text-ink-soft">{order.address_line}</p>
                {order.address_notes && <p className="text-ink-soft">Patokan: {order.address_notes}</p>}
                {order.distance_km !== null && <p className="text-ink-mute">{formatKm(order.distance_km)} dari apotek</p>}
              </div>
            ) : (
              <p className="mt-3 text-[0.95rem] text-ink-soft">Tunjukkan kode pesanan saat mengambil di apotek.</p>
            )}
          </section>

          {order.prescription && (
            <section className="rounded-3xl bg-surface-2 p-6" aria-labelledby="resep">
              <h2 id="resep" className="text-lg font-semibold">
                Resep
              </h2>
              <p className="mt-3 text-[0.95rem]">
                Status: <span className="font-semibold">{order.prescription.status_label}</span>
              </p>
              {order.prescription.review_note && <p className="mt-1 text-[0.92rem] text-ink-soft">Catatan apoteker: {order.prescription.review_note}</p>}
              <a href={order.prescription.file_url} target="_blank" rel="noopener" className="mt-3 inline-flex font-semibold text-primary">
                Lihat file resep
              </a>
            </section>
          )}

          {order.notes && (
            <section className="rounded-3xl bg-surface-2 p-6">
              <h2 className="text-lg font-semibold">Catatan Anda</h2>
              <p className="mt-2 text-[0.95rem] whitespace-pre-line text-ink-soft">{order.notes}</p>
            </section>
          )}

          {isBuyer && order.can_cancel && <CancelOrder order={order} />}

          {isBuyer && (
            <Link to="/akun" className="btn btn-ghost w-full">
              Semua pesanan saya
            </Link>
          )}
        </aside>
      </div>
    </ShopLayout>
  )
}

function CancelOrder({ order }: { order: Order }) {
  const cancel = useCancelOrder(order.code)
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')

  if (!confirming) {
    return (
      <button type="button" className="w-full rounded-full py-2 text-[0.92rem] font-semibold text-accent-700 hover:bg-accent-50" onClick={() => setConfirming(true)}>
        Batalkan pesanan
      </button>
    )
  }

  return (
    <section className="rounded-3xl border border-accent-50 bg-white p-5" aria-labelledby="batal">
      <h2 id="batal" className="font-semibold">
        Batalkan pesanan ini?
      </h2>
      <p className="mt-1 text-[0.9rem] text-ink-soft">Stok dikembalikan dan pesanan tidak bisa dilanjutkan lagi.</p>
      <label className="mt-3 block text-[0.88rem] font-medium" htmlFor="alasan-batal">
        Alasan (opsional)
      </label>
      <input
        id="alasan-batal"
        className="mt-1 w-full rounded-xl border border-line bg-surface-2 px-3 py-2 text-[0.95rem] outline-none focus:border-primary"
        value={reason}
        maxLength={300}
        onChange={(e) => setReason(e.target.value)}
      />
      {cancel.isError && (
        <div className="mt-3">
          <Alert>{errorMessage(cancel.error)}</Alert>
        </div>
      )}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          className="btn flex-1 bg-accent-700 text-white hover:bg-[#a30000]"
          disabled={cancel.isPending}
          onClick={() => cancel.mutate(reason.trim() || undefined)}
        >
          Ya, batalkan
        </button>
        <button type="button" className="btn btn-ghost flex-1" onClick={() => setConfirming(false)}>
          Tidak jadi
        </button>
      </div>
    </section>
  )
}
