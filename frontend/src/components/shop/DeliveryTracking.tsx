import { lazy, Suspense, useEffect, useState } from 'react'
import { formatDateTime, formatKm } from '../../lib/format'
import { useTracking, type Order } from '../../lib/shop'

const TrackingMap = lazy(() => import('./TrackingMap'))

function ago(iso: string, now: number) {
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000))
  if (s < 10) return 'baru saja'
  if (s < 60) return `${s} detik lalu`
  const m = Math.round(s / 60)
  return m < 60 ? `${m} menit lalu` : formatDateTime(iso)
}

/** Live map for delivery orders. Position updates come over the socket, or every 10 s when it is down. */
export function DeliveryTracking({ order, live }: { order: Order; live: boolean }) {
  const onTheWay = order.status === 'sedang_diantar'
  const relevant = order.fulfillment === 'antar' && ['siap_diantar', 'sedang_diantar', 'selesai'].includes(order.status)
  const tracking = useTracking(order.code, relevant, onTheWay ? (live ? 60_000 : 10_000) : false)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!onTheWay) return
    const id = window.setInterval(() => setNow(Date.now()), 5000)
    return () => window.clearInterval(id)
  }, [onTheWay])

  if (!relevant) return null
  const t = tracking.data
  const position = t?.location ?? null

  return (
    <section className="rounded-3xl bg-surface-2 p-5 sm:p-7" aria-labelledby="lacak">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="lacak" className="text-lg font-semibold">
          Lacak pengantaran
        </h2>
        {onTheWay && (
          <p className="text-[0.85rem] text-ink-mute" aria-live="polite">
            {live ? 'Pembaruan langsung' : 'Diperbarui tiap 10 detik'}
          </p>
        )}
      </div>

      {order.status === 'siap_diantar' && (
        <p className="mt-2 text-ink-soft">
          {t?.courier ? `${t.courier.name} akan berangkat sebentar lagi.` : 'Pesanan siap dan menunggu kurir.'} Posisi kurir tampil di sini begitu
          pengantaran dimulai.
        </p>
      )}
      {order.status === 'selesai' && (
        <p className="mt-2 text-ink-soft">
          Diterima {order.delivered_at ? formatDateTime(order.delivered_at) : ''}
          {t?.courier && <> · diantar {t.courier.name}</>}. Posisi kurir tidak lagi dibagikan.
          {order.proof_url && (
            <>
              {' '}
              <a href={order.proof_url} target="_blank" rel="noopener" className="font-semibold text-primary">
                Lihat foto serah terima
              </a>
            </>
          )}
        </p>
      )}

      {onTheWay && (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-[0.95rem]">
            <div className="rounded-2xl bg-white p-4">
              <dt className="text-[0.82rem] text-ink-mute">Jarak ke alamat Anda</dt>
              <dd className="mt-1 font-display text-[1.5rem] leading-none font-semibold tabular-nums">
                {position?.distance_remaining_km != null ? `± ${formatKm(position.distance_remaining_km)}` : '—'}
              </dd>
            </div>
            <div className="rounded-2xl bg-white p-4">
              <dt className="text-[0.82rem] text-ink-mute">Kurir</dt>
              <dd className="mt-1 font-semibold">{t?.courier?.name ?? '—'}</dd>
              <dd className="text-[0.82rem] text-ink-mute">{position ? `Posisi ${ago(position.recorded_at, now)}` : 'Menunggu sinyal GPS…'}</dd>
            </div>
          </dl>
          <p className="mt-2 text-[0.8rem] text-ink-mute">Jarak garis lurus, bukan jarak jalan.</p>
        </>
      )}

      {t && order.status !== 'selesai' && (
        <div className="mt-4">
          <Suspense fallback={<div className="h-80 rounded-2xl bg-white" />}>
            <TrackingMap store={t.store} destination={t.destination} courier={position} />
          </Suspense>
        </div>
      )}
    </section>
  )
}
