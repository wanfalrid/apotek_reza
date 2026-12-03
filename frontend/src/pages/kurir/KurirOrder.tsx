import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AppShell } from '../../components/AppShell'
import { IconChat, IconPhone, IconPin } from '../../components/Icons'
import { OrderStatusBadge } from '../../components/shop/OrderStatusBadge'
import { Alert } from '../../components/ui/Alert'
import { FullPageLoader, Spinner } from '../../components/ui/Spinner'
import { errorMessage, isApiError } from '../../lib/api'
import { GPS_INTERVAL_MS, useCourierGps, type GpsState } from '../../lib/courierGps'
import { formatKm, formatRupiah } from '../../lib/format'
import { useCompleteDelivery, useCourierOrder, useStartDelivery } from '../../lib/kurir'
import { useStore } from '../../lib/shop'
import { KURIR_NAV } from './nav'

const TrackingMap = lazy(() => import('../../components/shop/TrackingMap'))

const waNumber = (phone: string) => phone.replace(/\D/g, '').replace(/^0/, '62')

export default function KurirOrder() {
  const { code = '' } = useParams()
  const order = useCourierOrder(code)
  const store = useStore()
  const start = useStartDelivery(code)
  const onTheWay = order.data?.status === 'sedang_diantar'
  const gps = useCourierGps(code, onTheWay)

  if (order.isPending) return <AppShell area="Kurir" nav={KURIR_NAV}><FullPageLoader /></AppShell>
  if (order.isError) {
    return (
      <AppShell area="Kurir" nav={KURIR_NAV}>
        <Alert>{isApiError(order.error, 403) ? 'Pesanan ini tidak ditugaskan kepada Anda.' : errorMessage(order.error)}</Alert>
      </AppShell>
    )
  }

  const o = order.data
  const phone = o.recipient_phone ?? o.customer?.phone ?? null
  const cashDue = o.payment_method !== 'midtrans' && o.payment_status !== 'paid'
  const mapsUrl = o.latitude !== null ? `https://www.google.com/maps/dir/?api=1&destination=${o.latitude},${o.longitude}&travelmode=driving` : null

  return (
    <AppShell area="Kurir" nav={KURIR_NAV}>
      <Link to="/kurir" className="text-[0.92rem] font-semibold text-primary">
        ← Semua tugas
      </Link>
      <div className="mt-3 mb-5 flex items-start justify-between gap-3">
        <h1 className="font-display text-[1.7rem] leading-tight font-semibold tabular-nums">{o.code}</h1>
        <OrderStatusBadge status={o.status} label={o.status_label} />
      </div>

      <div className="space-y-4 pb-28">
        {onTheWay && <GpsStatus gps={gps} />}

        <section className="rounded-3xl bg-white p-5 ring-1 ring-line" aria-labelledby="penerima">
          <h2 id="penerima" className="text-[0.8rem] font-semibold tracking-[0.08em] text-ink-mute uppercase">
            Penerima
          </h2>
          <p className="mt-2 text-lg font-semibold">{o.recipient_name}</p>
          <p className="mt-1 text-ink-soft">{o.address_line}</p>
          {o.address_notes && <p className="mt-1 text-ink-soft">Patokan: {o.address_notes}</p>}
          {o.distance_km !== null && <p className="mt-1 text-[0.9rem] text-ink-mute">{formatKm(o.distance_km)} dari apotek</p>}
          <div className="mt-4 grid grid-cols-3 gap-2">
            {phone && (
              <>
                <a href={`tel:${phone}`} className="btn btn-ghost flex-col gap-1 py-3 text-[0.85rem]">
                  <IconPhone className="size-5" /> Telepon
                </a>
                <a href={`https://wa.me/${waNumber(phone)}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost flex-col gap-1 py-3 text-[0.85rem]">
                  <IconChat className="size-5" /> WhatsApp
                </a>
              </>
            )}
            {mapsUrl && (
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost flex-col gap-1 py-3 text-[0.85rem]">
                <IconPin className="size-5" /> Rute
              </a>
            )}
          </div>
        </section>

        {store.data && o.latitude !== null && o.longitude !== null && (
          <Suspense fallback={<div className="h-64 rounded-2xl bg-surface-2" />}>
            <TrackingMap
              className="h-64"
              store={{ latitude: store.data.latitude, longitude: store.data.longitude }}
              destination={{ latitude: o.latitude, longitude: o.longitude }}
              courier={null}
            />
          </Suspense>
        )}

        <section className="rounded-3xl bg-white p-5 ring-1 ring-line" aria-labelledby="barang">
          <h2 id="barang" className="text-[0.8rem] font-semibold tracking-[0.08em] text-ink-mute uppercase">
            Barang
          </h2>
          <ul className="mt-2 divide-y divide-line">
            {o.items?.map((i, idx) => (
              <li key={idx} className="flex justify-between gap-3 py-2 text-[0.95rem]">
                <span>{i.product_name}</span>
                <span className="shrink-0 font-semibold tabular-nums">× {i.quantity}</span>
              </li>
            ))}
          </ul>
          <p className={`mt-3 rounded-2xl px-4 py-3 font-semibold ${cashDue ? 'bg-accent-50 text-accent-700' : 'bg-[#e3f4e8] text-[#0b6b2f]'}`}>
            {cashDue ? `Tagih tunai ${formatRupiah(o.total)}` : 'Sudah dibayar online. Tidak perlu menagih.'}
          </p>
          {o.notes && <p className="mt-3 text-[0.92rem] text-ink-soft">Catatan pembeli: {o.notes}</p>}
        </section>

        {o.status === 'selesai' && <Alert tone="success">Pengantaran selesai. Terima kasih!</Alert>}
        {o.status === 'diproses' && <Alert tone="info">Pesanan masih disiapkan apotek. Tombol mulai antar aktif setelah pesanan siap.</Alert>}
      </div>

      {/* Primary action pinned to the bottom, within thumb reach. */}
      {(o.status === 'siap_diantar' || onTheWay) && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface-2/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
          <div className="mx-auto max-w-3xl">
            {o.status === 'siap_diantar' ? (
              <>
                {start.isError && (
                  <div className="mb-2">
                    <Alert>{errorMessage(start.error)}</Alert>
                  </div>
                )}
                <button type="button" className="btn btn-primary min-h-13 w-full text-base" disabled={start.isPending} onClick={() => start.mutate()}>
                  {start.isPending && <Spinner className="size-4" />}
                  Mulai antar
                </button>
                <p className="mt-2 text-center text-[0.8rem] text-ink-mute">Lokasi Anda dibagikan ke pembeli hanya selama pengantaran.</p>
              </>
            ) : (
              <CompleteDelivery code={o.code} cashDue={cashDue} total={o.total} />
            )}
          </div>
        </div>
      )}
    </AppShell>
  )
}

function GpsStatus({ gps }: { gps: GpsState }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 3000)
    return () => window.clearInterval(id)
  }, [])
  const stale = gps.lastSentAt !== null && now - gps.lastSentAt > GPS_INTERVAL_MS * 3

  const view = {
    idle: ['bg-surface-2 text-ink-soft', 'Lokasi tidak dibagikan.'],
    waiting: ['bg-primary-50 text-ink', 'Mencari sinyal GPS…'],
    sharing: stale
      ? ['bg-accent-50 text-accent-700', 'Lokasi terakhir terkirim lebih dari 30 detik lalu. Periksa sinyal.']
      : ['bg-[#e3f4e8] text-[#0b6b2f]', `Lokasi dibagikan ke pembeli${gps.accuracy ? ` (akurasi ± ${gps.accuracy} m)` : ''}. Biarkan halaman ini terbuka.`],
    denied: ['bg-accent-50 text-accent-700', 'Izin lokasi ditolak. Aktifkan izin lokasi untuk situs ini di pengaturan browser, lalu muat ulang halaman.'],
    unsupported: ['bg-accent-50 text-accent-700', 'Browser ini tidak mendukung GPS.'],
    error: ['bg-accent-50 text-accent-700', 'Lokasi gagal dikirim. Mencoba lagi…'],
  }[gps.status]

  return (
    <p role="status" className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-[0.92rem] font-medium ${view[0]}`}>
      {gps.status === 'sharing' && !stale && <span className="size-2.5 shrink-0 animate-pulse rounded-full bg-[#0b6b2f]" aria-hidden="true" />}
      {view[1]}
    </p>
  )
}

function CompleteDelivery({ code, cashDue, total }: { code: string; cashDue: boolean; total: number }) {
  const complete = useCompleteDelivery(code)
  const [open, setOpen] = useState(false)
  const [photo, setPhoto] = useState<File | null>(null)
  const [cash, setCash] = useState(false)

  if (!open) {
    return (
      <button type="button" className="btn btn-primary min-h-13 w-full text-base" onClick={() => setOpen(true)}>
        Selesai, sudah diterima
      </button>
    )
  }

  return (
    <div className="space-y-3">
      <label className="block text-[0.92rem] font-medium">
        Foto serah terima <span className="font-normal text-ink-mute">(opsional)</span>
        <input
          type="file"
          accept="image/*"
          capture="environment"
          className="mt-1.5 block w-full text-[0.9rem] file:mr-3 file:rounded-full file:border-0 file:bg-primary-50 file:px-4 file:py-2 file:font-semibold file:text-primary"
          onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
        />
      </label>
      {cashDue && (
        <label className="flex items-start gap-3 rounded-2xl bg-accent-50 p-3">
          <input type="checkbox" className="mt-0.5 size-5 accent-primary" checked={cash} onChange={(e) => setCash(e.target.checked)} />
          <span className="text-[0.95rem] font-semibold text-accent-700">Uang tunai {formatRupiah(total)} sudah saya terima</span>
        </label>
      )}
      {complete.isError && <Alert>{errorMessage(complete.error)}</Alert>}
      <div className="flex gap-2">
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
          Batal
        </button>
        <button
          type="button"
          className="btn btn-primary min-h-12 flex-1"
          disabled={complete.isPending || (cashDue && !cash)}
          onClick={() => complete.mutate({ photo, cashCollected: cash })}
        >
          {complete.isPending && <Spinner className="size-4" />}
          Konfirmasi selesai
        </button>
      </div>
    </div>
  )
}
