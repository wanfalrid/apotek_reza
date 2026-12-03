import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { GolonganMark, PrescriptionBadge } from '../shop/GolonganBadge'
import { Alert } from '../ui/Alert'
import { Spinner } from '../ui/Spinner'
import { ConsultDisclaimer } from './ConsultDisclaimer'
import { ProductPicker } from './ProductPicker'
import { errorMessage, isApiError } from '../../lib/api'
import { useCloseConsultation, useConsultation, useConsultMessages, useSendMessage, type ConsultMessage } from '../../lib/consult'
import { usePrivateChannel, useRealtimeConnected } from '../../lib/echo'
import { formatDateTime, formatRupiah } from '../../lib/format'

const MAX_IMAGE = 8 * 1024 * 1024
const time = (iso: string) => new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })

type Mode = 'customer' | 'apoteker' | 'admin'

/** One consultation: messages, composer and the session controls for whoever is looking. */
export function ChatThread({ id, mode }: { id: string; mode: Mode }) {
  const qc = useQueryClient()
  const live = useRealtimeConnected()
  const poll = live ? false : 10_000
  const consult = useConsultation(id, poll)
  const messages = useConsultMessages(id, consult.data?.status === 'selesai' ? false : poll)
  usePrivateChannel(`consultations.${id}`, {
    message: () => qc.invalidateQueries({ queryKey: ['consultation-messages', id] }),
    'consultation.updated': () => {
      qc.invalidateQueries({ queryKey: ['consultation', id] })
      qc.invalidateQueries({ queryKey: ['consultation-messages', id] })
    },
  })

  const listRef = useRef<HTMLOListElement>(null)
  const count = messages.data?.length ?? 0
  useEffect(() => {
    const el = listRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [count])

  if (consult.isPending) {
    return (
      <p className="flex items-center gap-2 text-ink-soft">
        <Spinner className="size-4 text-primary" /> Memuat konsultasi…
      </p>
    )
  }
  if (consult.isError) {
    return <Alert>{isApiError(consult.error, 403) || isApiError(consult.error, 404) ? 'Konsultasi tidak ditemukan atau bukan milik Anda.' : errorMessage(consult.error)}</Alert>
  }

  const c = consult.data
  return (
    <div className="space-y-4">
      <header className="rounded-3xl bg-white p-5 ring-1 ring-line">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[0.82rem] font-semibold tracking-[0.06em] text-primary uppercase">{c.topic_label}</p>
            <h1 className="mt-1 text-[1.35rem] leading-snug font-semibold tracking-[-0.01em]">{c.subject}</h1>
            <p className="mt-1 text-[0.88rem] text-ink-soft">
              {mode !== 'customer' && c.customer && <>Penanya: {c.customer.name} · </>}
              {c.pharmacist ? `Apoteker: ${c.pharmacist.name}` : 'Menunggu apoteker'} · dibuka {formatDateTime(c.created_at)}
            </p>
          </div>
          <span
            className={`inline-flex shrink-0 rounded-full px-3 py-1 text-[0.8rem] font-semibold whitespace-nowrap ${
              c.status === 'menunggu' ? 'bg-accent-50 text-accent-700' : c.status === 'aktif' ? 'bg-primary-100 text-primary' : 'bg-surface text-ink-soft'
            }`}
          >
            {c.status_label}
          </span>
        </div>
        {c.summary && (
          <div className="mt-4 rounded-2xl bg-primary-50 p-4">
            <p className="text-[0.82rem] font-semibold text-primary">Ringkasan apoteker</p>
            <p className="mt-1 whitespace-pre-line">{c.summary}</p>
          </div>
        )}
      </header>

      {mode === 'customer' && <ConsultDisclaimer compact />}

      <section className="overflow-hidden rounded-3xl bg-surface-2 ring-1 ring-line" aria-label="Percakapan">
        <ol ref={listRef} className="max-h-[min(60svh,36rem)] min-h-64 space-y-3 overflow-y-auto p-4 sm:p-5" aria-live="polite" aria-relevant="additions">
          {messages.isPending && (
            <li className="flex items-center gap-2 text-ink-soft">
              <Spinner className="size-4 text-primary" /> Memuat pesan…
            </li>
          )}
          {messages.data?.map((m) => <Message key={m.id} m={m} viewer={mode} />)}
        </ol>
        {c.can_reply ? (
          <Composer id={id} canAttachProduct={mode === 'apoteker'} />
        ) : (
          <p className="border-t border-line bg-white px-5 py-4 text-[0.92rem] text-ink-soft">
            {mode === 'admin'
              ? 'Admin hanya dapat membaca percakapan.'
              : c.status === 'selesai'
                ? 'Sesi ini sudah selesai. Buka konsultasi baru bila ada pertanyaan lain.'
                : 'Ambil sesi ini untuk membalas.'}
          </p>
        )}
      </section>

      {c.can_close && <CloseControls id={id} mode={mode} />}
    </div>
  )
}

function Message({ m, viewer }: { m: ConsultMessage; viewer: Mode }) {
  if (m.kind === 'system') {
    return (
      <li className="mx-auto max-w-[36rem] rounded-2xl bg-white px-4 py-2.5 text-center text-[0.86rem] leading-relaxed text-ink-soft ring-1 ring-line">
        {m.body}
        <span className="ml-1.5 text-[0.75rem] text-ink-mute">{time(m.created_at)}</span>
      </li>
    )
  }
  // Admins read both sides; "mine" never applies to them, so place the buyer on the left.
  const right = viewer === 'admin' ? m.sender?.role === 'apoteker' : m.mine
  return (
    <li className={`flex ${right ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] sm:max-w-[70%] ${right ? 'items-end' : 'items-start'} flex flex-col`}>
        {!m.mine && m.sender && (
          <p className="mb-1 px-1 text-[0.78rem] text-ink-mute">
            {m.sender.name}
            {m.sender.role === 'apoteker' && ' · Apoteker'}
          </p>
        )}
        <div className={`rounded-2xl px-4 py-2.5 ${right ? 'rounded-br-md bg-primary text-white' : 'rounded-bl-md bg-white text-ink ring-1 ring-line'}`}>
          {m.image_url && (
            <a href={m.image_url} target="_blank" rel="noopener" className="mb-2 block">
              <img src={m.image_url} alt="Foto yang dikirim" className="max-h-64 rounded-xl object-cover" loading="lazy" />
            </a>
          )}
          {m.product && <ProductCard p={m.product} />}
          {m.body && <p className="leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{m.body}</p>}
        </div>
        <p className="mt-1 px-1 text-[0.74rem] text-ink-mute">{time(m.created_at)}</p>
      </div>
    </li>
  )
}

function ProductCard({ p }: { p: NonNullable<ConsultMessage['product']> }) {
  return (
    <Link to={`/produk/${p.slug}`} className="mb-2 flex w-64 max-w-full items-center gap-3 rounded-xl bg-white p-2.5 text-ink ring-1 ring-line hover:ring-primary/40">
      {p.image_url ? (
        <img src={p.image_url} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
      ) : (
        <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary">
          {p.golongan ? <GolonganMark golongan={p.golongan} className="size-5" /> : '+'}
        </span>
      )}
      <span className="min-w-0">
        <span className="block truncate text-[0.9rem] font-semibold">{p.name}</span>
        <span className="block text-[0.82rem] text-ink-soft">
          {formatRupiah(p.price)} · {p.unit}
        </span>
        {p.requires_prescription && <PrescriptionBadge className="mt-1" />}
        {!p.is_active && <span className="mt-1 block text-[0.78rem] text-ink-mute">Sedang tidak dijual</span>}
      </span>
    </Link>
  )
}

function Composer({ id, canAttachProduct }: { id: string; canAttachProduct: boolean }) {
  const send = useSendMessage(id)
  const [text, setText] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    if (!text.trim() && !image) return
    send.mutate(
      { body: text.trim() || undefined, image },
      {
        onSuccess: () => {
          setText('')
          setImage(null)
          if (fileRef.current) fileRef.current.value = ''
        },
      },
    )
  }
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter sends, Shift+Enter adds a line (not on touch keyboards, where Enter is a newline).
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia('(pointer: fine)').matches) {
      e.preventDefault()
      submit()
    }
  }

  return (
    <form onSubmit={submit} className="border-t border-line bg-white p-3 sm:p-4">
      {(send.isError || fileError) && (
        <div className="mb-2">
          <Alert>{fileError ?? errorMessage(send.error)}</Alert>
        </div>
      )}
      {image && (
        <p className="mb-2 flex items-center gap-2 text-[0.88rem] text-ink-soft">
          Lampiran: <span className="truncate font-medium text-ink">{image.name}</span>
          <button
            type="button"
            className="font-semibold text-accent-700"
            onClick={() => {
              setImage(null)
              if (fileRef.current) fileRef.current.value = ''
            }}
          >
            Hapus
          </button>
        </p>
      )}
      <div className="flex items-end gap-2">
        <label className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-ink" title="Lampirkan foto">
          <span className="sr-only">Lampirkan foto</span>
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <circle cx="9" cy="10" r="1.6" />
            <path d="m21 16-5-5-8 8" />
          </svg>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null
              setFileError(f && f.size > MAX_IMAGE ? 'Ukuran foto maksimal 8 MB.' : null)
              setImage(f && f.size <= MAX_IMAGE ? f : null)
            }}
          />
        </label>
        {canAttachProduct && <ProductPicker onPick={(productId) => send.mutate({ product_id: productId, body: text.trim() || undefined }, { onSuccess: () => setText('') })} />}
        <label htmlFor={`pesan-${id}`} className="sr-only">
          Tulis pesan
        </label>
        <textarea
          id={`pesan-${id}`}
          rows={1}
          maxLength={4000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
          placeholder="Tulis pesan…"
          className="max-h-40 min-h-11 flex-1 resize-y rounded-2xl border border-line bg-surface-2 px-4 py-2.5 text-base outline-none focus:border-primary"
        />
        <button type="submit" className="btn btn-primary min-h-11 shrink-0 px-5" disabled={send.isPending || (!text.trim() && !image)}>
          {send.isPending ? <Spinner className="size-4" /> : 'Kirim'}
        </button>
      </div>
    </form>
  )
}

function CloseControls({ id, mode }: { id: string; mode: Mode }) {
  const close = useCloseConsultation(id)
  const [open, setOpen] = useState(false)
  const [summary, setSummary] = useState('')

  if (mode === 'customer') {
    return (
      <div className="text-right">
        {close.isError && <Alert>{errorMessage(close.error)}</Alert>}
        <button
          type="button"
          className="rounded-full px-3 py-2 text-[0.9rem] font-semibold text-accent-700 hover:bg-accent-50"
          disabled={close.isPending}
          onClick={() => window.confirm('Batalkan pertanyaan ini?') && close.mutate(undefined)}
        >
          Batalkan pertanyaan
        </button>
      </div>
    )
  }

  if (!open) {
    return (
      <button type="button" className="btn btn-ghost" onClick={() => setOpen(true)}>
        Tutup sesi dengan ringkasan
      </button>
    )
  }

  return (
    <form
      className="rounded-3xl bg-white p-5 ring-1 ring-line"
      onSubmit={(e) => {
        e.preventDefault()
        close.mutate(summary.trim())
      }}
    >
      <label htmlFor={`ringkasan-${id}`} className="block font-semibold">
        Ringkasan untuk pembeli
      </label>
      <p className="mt-1 text-[0.88rem] text-ink-soft">Tampil di atas percakapan dan dikirim lewat email. Tulis saran utama, dosis, dan kapan perlu ke dokter.</p>
      <textarea
        id={`ringkasan-${id}`}
        rows={4}
        maxLength={2000}
        required
        value={summary}
        onChange={(e) => setSummary(e.target.value)}
        className="mt-3 w-full rounded-2xl border border-line bg-surface-2 px-4 py-3 outline-none focus:border-primary"
      />
      {close.isError && (
        <div className="mt-2">
          <Alert>{errorMessage(close.error)}</Alert>
        </div>
      )}
      <div className="mt-3 flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={close.isPending || summary.trim().length < 5}>
          Tutup sesi
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>
          Batal
        </button>
      </div>
    </form>
  )
}
