import { useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { Alert } from '../ui/Alert'
import { Spinner } from '../ui/Spinner'
import { errorMessage } from '../../lib/api'
import { formatDateTime, formatRupiah } from '../../lib/format'
import { loadSnap } from '../../lib/midtrans'
import { usePayOrder, useSimulatePayment, type OpenPayment, type Order, type PaymentMethod } from '../../lib/shop'

const METHOD_HINT: Record<PaymentMethod, string> = {
  midtrans: 'Transfer bank (virtual account), QRIS, atau e-wallet. Pesanan diproses begitu pembayaran masuk.',
  cod: 'Bayar tunai ke kurir saat obat diterima. Siapkan uang pas bila bisa.',
  bayar_di_apotek: 'Bayar di kasir saat mengambil pesanan. Kami mulai menyiapkannya sekarang.',
}

/** Checking for a payment the gateway has not reported yet (Snap closes before the notification lands). */
function useConfirmationPolling(order: Order, active: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!active || order.payment_status === 'paid') return
    let tries = 0
    const id = window.setInterval(() => {
      tries += 1
      qc.invalidateQueries({ queryKey: ['order', order.code] })
      if (tries >= 40) window.clearInterval(id)
    }, 3000)
    return () => window.clearInterval(id)
  }, [active, order.code, order.payment_status, qc])
}

export function PaymentPanel({ order }: { order: Order }) {
  const [params, setParams] = useSearchParams()
  const pay = usePayOrder(order.code)
  const methods = order.payment_methods ?? []
  const [method, setMethod] = useState<PaymentMethod | null>(null)
  const chosen = method ?? (order.open_payment ? 'midtrans' : (methods[0]?.value ?? null))
  const [simulation, setSimulation] = useState<OpenPayment | null>(null)
  const [notice, setNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null)
  // Snap's redirect flow (mobile banking apps) returns here with ?transaction_status=…
  const [waiting, setWaiting] = useState(() => params.has('transaction_status'))
  useConfirmationPolling(order, waiting)

  useEffect(() => {
    if (order.payment_status === 'paid' && params.has('transaction_status')) {
      setParams({}, { replace: true })
    }
  }, [order.payment_status, params, setParams])

  if (order.status === 'dibatalkan') return null

  if (order.payment_status === 'paid') {
    return (
      <Panel title="Pembayaran">
        <p className="font-semibold text-[#0b6b2f]">Lunas</p>
        <p className="mt-1 text-[0.92rem] text-ink-soft">
          {order.payment_method_label}
          {order.paid_at && <> · {formatDateTime(order.paid_at)}</>}
        </p>
      </Panel>
    )
  }

  if (order.payment_method && order.payment_method !== 'midtrans' && order.payment_status === 'pending') {
    return (
      <Panel title="Pembayaran">
        <p className="font-semibold">{order.payment_method_label}</p>
        <p className="mt-1 text-[0.92rem] text-ink-soft">
          Siapkan <span className="font-semibold text-ink tabular-nums">{formatRupiah(order.total)}</span>{' '}
          {order.payment_method === 'cod' ? 'untuk dibayar ke kurir saat obat diterima.' : 'untuk dibayar di kasir saat mengambil pesanan.'}
        </p>
      </Panel>
    )
  }

  if (order.status === 'menunggu_verifikasi_resep') {
    return (
      <Panel title="Pembayaran">
        <p className="text-[0.95rem] text-ink-soft">Cara bayar bisa dipilih setelah apoteker menyetujui resep Anda.</p>
      </Panel>
    )
  }

  if (!order.can_be_paid) return null

  const openSnap = async (token: string, src?: string, clientKey?: string) => {
    if (!src || !clientKey) return
    try {
      const snap = await loadSnap(src, clientKey)
      snap.pay(token, {
        onSuccess: () => {
          setNotice({ tone: 'info', text: 'Pembayaran diterima. Menunggu konfirmasi dari Midtrans…' })
          setWaiting(true)
        },
        onPending: () => {
          setNotice({ tone: 'info', text: 'Selesaikan pembayaran sesuai instruksi (misalnya transfer ke nomor virtual account). Halaman ini diperbarui otomatis.' })
          setWaiting(true)
        },
        onError: () => setNotice({ tone: 'error', text: 'Pembayaran gagal. Coba lagi atau pilih cara bayar lain.' }),
        onClose: () => setNotice({ tone: 'info', text: 'Pembayaran belum selesai. Anda bisa melanjutkannya kapan saja sebelum batas waktu.' }),
      })
    } catch {
      setNotice({ tone: 'error', text: 'Halaman pembayaran Midtrans tidak bisa dimuat. Periksa koneksi internet, lalu coba lagi.' })
    }
  }

  const submit = () => {
    if (!chosen) return
    setNotice(null)
    // Resume an open online payment without asking the server for a new one.
    if (chosen === 'midtrans' && order.open_payment) {
      const open = order.open_payment
      if (open.mode === 'simulation') setSimulation(open)
      else void openSnap(open.snap_token, open.snap_js, open.client_key)
      return
    }
    pay.mutate(chosen, {
      onSuccess: (r) => {
        if (r.mode === 'simulation' && r.snap_token) {
          setSimulation({ id: r.payment_id, mode: 'simulation', snap_token: r.snap_token, redirect_url: null, expires_at: null })
        } else if (r.mode === 'snap' && r.snap_token) {
          void openSnap(r.snap_token, r.snap_js, r.client_key)
        }
      },
    })
  }

  return (
    <Panel title="Pilih cara bayar">
      {order.payment_due_at && (
        <p className="-mt-1 mb-4 text-[0.9rem] text-ink-soft">
          Bayar sebelum <span className="font-semibold text-ink">{formatDateTime(order.payment_due_at)}</span>. Lewat dari itu pesanan dibatalkan otomatis.
        </p>
      )}

      {methods.length === 0 ? (
        <Alert>Belum ada cara bayar yang tersedia untuk pesanan ini. Hubungi apotek.</Alert>
      ) : (
        <div className="space-y-3" role="radiogroup" aria-label="Cara bayar">
          {methods.map((m) => (
            <label
              key={m.value}
              className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition-colors ${
                chosen === m.value ? 'border-primary bg-primary-50' : 'border-line bg-white hover:border-primary/40'
              }`}
            >
              <input
                type="radio"
                name="payment_method"
                className="mt-1 size-4 accent-primary"
                checked={chosen === m.value}
                onChange={() => {
                  setMethod(m.value)
                  setSimulation(null)
                }}
              />
              <span>
                <span className="block font-semibold">{m.label}</span>
                <span className="text-[0.88rem] text-ink-soft">{METHOD_HINT[m.value]}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      {pay.isError && (
        <div className="mt-4">
          <Alert>{errorMessage(pay.error)}</Alert>
        </div>
      )}
      {notice && (
        <div className="mt-4">
          <Alert tone={notice.tone}>{notice.text}</Alert>
        </div>
      )}

      {methods.length === 0 ? null : simulation ? (
        <SimulationBox
          paymentId={simulation.id}
          total={order.total}
          onFailed={() => {
            setSimulation(null)
            setNotice({ tone: 'error', text: 'Pembayaran gagal (simulasi). Coba lagi atau pilih cara bayar lain.' })
          }}
        />
      ) : (
        <button type="button" className="btn btn-primary mt-5 w-full" disabled={!chosen || pay.isPending} onClick={submit}>
          {pay.isPending && <Spinner className="size-4" />}
          {chosen === 'midtrans'
            ? order.open_payment
              ? 'Lanjutkan pembayaran'
              : `Bayar ${formatRupiah(order.total)}`
            : 'Konfirmasi cara bayar'}
        </button>
      )}
    </Panel>
  )
}

/** Local development without Midtrans keys: stands in for the Snap popup. */
function SimulationBox({ paymentId, total, onFailed }: { paymentId: number; total: number; onFailed: () => void }) {
  const simulate = useSimulatePayment()
  return (
    <div className="mt-5 rounded-2xl border border-dashed border-primary-200 bg-white p-4">
      <p className="text-[0.8rem] font-semibold tracking-[0.08em] text-ink-mute uppercase">Mode simulasi</p>
      <p className="mt-1 text-[0.9rem] text-ink-soft">
        Kunci Midtrans belum diisi, jadi pembayaran {formatRupiah(total)} disimulasikan. Hasilnya diproses lewat jalur yang sama dengan notifikasi
        Midtrans sungguhan.
      </p>
      {simulate.isError && (
        <div className="mt-3">
          <Alert>{errorMessage(simulate.error)}</Alert>
        </div>
      )}
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={simulate.isPending}
          onClick={() => simulate.mutate({ paymentId, result: 'success' })}
        >
          Bayar berhasil
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={simulate.isPending}
          onClick={() => simulate.mutate({ paymentId, result: 'failure' }, { onSuccess: onFailed })}
        >
          Bayar gagal
        </button>
      </div>
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface-2 p-6" aria-labelledby="pembayaran">
      <h2 id="pembayaran" className="mb-4 text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  )
}
