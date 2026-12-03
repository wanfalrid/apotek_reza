import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { EmptyState } from '../AppShell'
import { GolonganMark, PrescriptionBadge } from '../shop/GolonganBadge'
import { OrderStatusBadge } from '../shop/OrderStatusBadge'
import { Alert } from '../ui/Alert'
import { Spinner } from '../ui/Spinner'
import { errorMessage } from '../../lib/api'
import { useAssignCourier, useCouriers } from '../../lib/admin'
import { formatDateTime, formatKm, formatRupiah } from '../../lib/format'
import {
  useAdvanceOrder,
  useReviewPrescription,
  useStaffCancelOrder,
  useStaffOrders,
  type Order,
  type OrderStatus,
  type StaffOrderFilters,
} from '../../lib/shop'

type Tab = { key: string; label: string; filters: Omit<StaffOrderFilters, 'q' | 'page'> }

const TABS: Tab[] = [
  { key: 'resep', label: 'Verifikasi resep', filters: { status: 'menunggu_verifikasi_resep' } },
  { key: 'proses', label: 'Perlu disiapkan', filters: { status: 'diproses' } },
  { key: 'ambil', label: 'Siap diambil', filters: { status: 'siap_diambil' } },
  { key: 'antar', label: 'Siap diantar', filters: { status: 'siap_diantar' } },
  { key: 'bayar', label: 'Menunggu bayar', filters: { status: 'menunggu_pembayaran' } },
  { key: 'aktif', label: 'Semua aktif', filters: { aktif: true } },
  { key: 'semua', label: 'Semua', filters: {} },
]

const ADVANCE_LABEL: Partial<Record<OrderStatus, string>> = {
  siap_diambil: 'Tandai siap diambil',
  siap_diantar: 'Tandai siap diantar',
  sedang_diantar: 'Mulai antar',
  selesai: 'Tandai selesai',
}

/** Orders for pharmacists and admins: prescription review and preparing orders. */
export function OrderBoard({ canRecordDelivery = false, initialTab = 'resep' }: { canRecordDelivery?: boolean; initialTab?: string }) {
  const [tab, setTab] = useState(initialTab)
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => {
    const id = window.setTimeout(() => setTerm(q.trim()), 300)
    return () => window.clearTimeout(id)
  }, [q])

  const active = TABS.find((t) => t.key === tab) ?? TABS[0]
  const orders = useStaffOrders({ ...active.filters, q: term, page })

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Saring pesanan">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => {
                setTab(t.key)
                setPage(1)
              }}
              className={`rounded-full px-3.5 py-1.5 text-[0.88rem] font-semibold transition-colors ${
                tab === t.key ? 'bg-primary text-white' : 'bg-white text-ink-soft ring-1 ring-line hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
          placeholder="Cari kode atau nama pembeli"
          aria-label="Cari kode pesanan atau nama pembeli"
          className="h-10 min-w-0 flex-1 rounded-full border border-line bg-white px-4 text-[0.92rem] outline-none focus:border-primary sm:max-w-72"
        />
      </div>

      <div className="mt-6 space-y-4">
        {orders.isPending ? (
          <p className="flex items-center gap-2 text-ink-soft">
            <Spinner className="size-4 text-primary" /> Memuat pesanan…
          </p>
        ) : orders.isError ? (
          <Alert>{errorMessage(orders.error)}</Alert>
        ) : orders.data.data.length === 0 ? (
          <EmptyState title="Tidak ada pesanan di sini" />
        ) : (
          orders.data.data.map((o) => <OrderCard key={o.code} order={o} canRecordDelivery={canRecordDelivery} />)
        )}
      </div>

      {orders.data && orders.data.meta.last_page > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3">
          <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Sebelumnya
          </button>
          <span className="text-[0.9rem] text-ink-soft tabular-nums">
            {orders.data.meta.current_page} / {orders.data.meta.last_page}
          </span>
          <button type="button" className="btn btn-ghost" disabled={page >= orders.data.meta.last_page} onClick={() => setPage((p) => p + 1)}>
            Berikutnya
          </button>
        </div>
      )}
    </div>
  )
}

function OrderCard({ order, canRecordDelivery }: { order: Order; canRecordDelivery: boolean }) {
  const advance = useAdvanceOrder(order.code)
  const cashDue = order.payment_method !== 'midtrans' && order.payment_status === 'pending'
  const steps = (order.next_statuses ?? []).filter((s) => canRecordDelivery || !(s.value === 'sedang_diantar' || order.status === 'sedang_diantar'))

  return (
    <article className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to={`/pesanan/${order.code}`} className="font-display text-lg font-semibold tabular-nums hover:text-primary">
            {order.code}
          </Link>
          <p className="text-[0.88rem] text-ink-soft">
            {order.customer?.name}
            {order.customer?.phone && <> · <span className="tabular-nums">{order.customer.phone}</span></>} · {formatDateTime(order.created_at)}
          </p>
        </div>
        <OrderStatusBadge status={order.status} label={order.status_label} />
      </header>

      <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <ul className="space-y-1.5 text-[0.93rem]">
          {order.items?.map((i, idx) => (
            <li key={idx} className="flex items-start justify-between gap-3">
              <span className="flex min-w-0 items-start gap-2">
                {i.golongan && <GolonganMark golongan={i.golongan} className="mt-0.5 size-4 shrink-0" />}
                <span className="min-w-0">
                  {i.product_name} <span className="text-ink-mute">× {i.quantity}</span>
                </span>
              </span>
              <span className="shrink-0 tabular-nums">{formatRupiah(i.line_total)}</span>
            </li>
          ))}
          <li className="flex justify-between border-t border-line pt-1.5 font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatRupiah(order.total)}</span>
          </li>
        </ul>
        <dl className="space-y-1.5 text-[0.9rem]">
          <div>
            <dt className="text-ink-mute">Penerimaan</dt>
            <dd>
              {order.fulfillment_label}
              {order.distance_km !== null && <> · {formatKm(order.distance_km)}</>}
            </dd>
          </div>
          {order.fulfillment === 'antar' && (
            <div>
              <dt className="text-ink-mute">Kurir</dt>
              <dd>
                {canRecordDelivery && ['diproses', 'siap_diantar'].includes(order.status) ? (
                  <CourierPicker order={order} />
                ) : (
                  (order.courier?.name ?? 'Belum ditugaskan')
                )}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-ink-mute">Pembayaran</dt>
            <dd>
              {order.payment_method_label ?? 'Belum dipilih'} · {order.payment_status_label}
              {order.payments?.some((p) => p.needs_refund) && <span className="ml-1 font-semibold text-accent-700">· Perlu refund</span>}
            </dd>
          </div>
          {order.notes && (
            <div>
              <dt className="text-ink-mute">Catatan pembeli</dt>
              <dd className="whitespace-pre-line">{order.notes}</dd>
            </div>
          )}
        </dl>
      </div>

      {order.prescription && <PrescriptionReview order={order} />}

      {advance.isError && (
        <div className="mt-4">
          <Alert>{errorMessage(advance.error)}</Alert>
        </div>
      )}

      {(steps.length > 0 || !['selesai', 'dibatalkan'].includes(order.status)) && (
        <footer className="mt-5 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          {steps.map((s) => (
            <button
              key={s.value}
              type="button"
              className="btn btn-primary"
              disabled={advance.isPending}
              onClick={() => advance.mutate({ status: s.value })}
            >
              {advance.isPending && <Spinner className="size-4" />}
              {s.value === 'selesai' && cashDue ? `Serahkan & terima ${formatRupiah(order.total)}` : (ADVANCE_LABEL[s.value] ?? s.label)}
            </button>
          ))}
          {!['selesai', 'dibatalkan', 'sedang_diantar'].includes(order.status) && <StaffCancel code={order.code} />}
        </footer>
      )}
    </article>
  )
}

function CourierPicker({ order }: { order: Order }) {
  const couriers = useCouriers()
  const assign = useAssignCourier(order.code)
  const id = `kurir-${order.code}`
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        Kurir untuk {order.code}
      </label>
      <select
        id={id}
        className="mt-0.5 h-9 w-full max-w-60 rounded-lg border border-line bg-white px-2 text-[0.9rem] outline-none focus:border-primary"
        value={order.courier_id ?? ''}
        disabled={assign.isPending}
        onChange={(e) => e.target.value && assign.mutate(Number(e.target.value))}
      >
        <option value="">Pilih kurir…</option>
        {couriers.data?.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name} ({c.active_deliveries} aktif)
          </option>
        ))}
      </select>
      {assign.isError && <p className="mt-1 text-[0.83rem] font-medium text-accent-700">{errorMessage(assign.error)}</p>}
    </div>
  )
}

function PrescriptionReview({ order }: { order: Order }) {
  const review = useReviewPrescription(order.code)
  const [note, setNote] = useState('')
  const rx = order.prescription!
  const pending = order.status === 'menunggu_verifikasi_resep'
  const noteId = `catatan-${order.code}`

  return (
    <section className="mt-5 rounded-2xl bg-surface-2 p-4" aria-label={`Resep pesanan ${order.code}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <PrescriptionBadge />
          <span className="text-[0.92rem]">
            Resep: <span className="font-semibold">{rx.status_label}</span>
          </span>
        </div>
        <a href={rx.file_url} target="_blank" rel="noopener" className="text-[0.92rem] font-semibold text-primary">
          Buka file resep ({rx.original_name})
        </a>
      </div>
      {rx.patient_note && <p className="mt-2 text-[0.9rem] text-ink-soft">Catatan pembeli: {rx.patient_note}</p>}
      {rx.review_note && !pending && <p className="mt-2 text-[0.9rem] text-ink-soft">Catatan apoteker: {rx.review_note}</p>}

      {pending && (
        <div className="mt-4">
          <label htmlFor={noteId} className="block text-[0.88rem] font-medium">
            Catatan untuk pembeli <span className="font-normal text-ink-mute">(wajib bila menolak)</span>
          </label>
          <textarea
            id={noteId}
            rows={2}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-[0.93rem] outline-none focus:border-primary"
            placeholder="Misalnya: resep sesuai, dosis sudah dicek."
          />
          {review.isError && (
            <div className="mt-2">
              <Alert>{errorMessage(review.error)}</Alert>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary"
              disabled={review.isPending}
              onClick={() => review.mutate({ decision: 'approve', note: note.trim() || undefined })}
            >
              Setujui resep
            </button>
            <button
              type="button"
              className="btn btn-ghost text-accent-700"
              disabled={review.isPending}
              onClick={() => review.mutate({ decision: 'reject', note: note.trim() || undefined })}
            >
              Tolak resep
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function StaffCancel({ code }: { code: string }) {
  const cancel = useStaffCancelOrder(code)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const id = `batal-${code}`

  if (!open) {
    return (
      <button type="button" className="ml-auto rounded-full px-3 py-2 text-[0.88rem] font-semibold text-accent-700 hover:bg-accent-50" onClick={() => setOpen(true)}>
        Batalkan
      </button>
    )
  }

  return (
    <div className="mt-2 w-full rounded-2xl bg-accent-50 p-4">
      <label htmlFor={id} className="block text-[0.88rem] font-medium text-ink">
        Alasan pembatalan (dikirim ke pembeli)
      </label>
      <input
        id={id}
        value={note}
        maxLength={500}
        onChange={(e) => setNote(e.target.value)}
        className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-[0.93rem] outline-none focus:border-primary"
      />
      {cancel.isError && (
        <div className="mt-2">
          <Alert>{errorMessage(cancel.error)}</Alert>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          className="btn bg-accent-700 text-white hover:bg-[#a30000]"
          disabled={cancel.isPending || note.trim().length === 0}
          onClick={() => cancel.mutate(note.trim())}
        >
          Batalkan pesanan
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
          Tidak jadi
        </button>
      </div>
    </div>
  )
}
