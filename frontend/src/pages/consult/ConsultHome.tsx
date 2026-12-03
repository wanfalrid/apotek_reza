import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ConsultDisclaimer } from '../../components/consult/ConsultDisclaimer'
import { ShopLayout } from '../../components/shop/SiteHeader'
import { Alert } from '../../components/ui/Alert'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage, isApiError } from '../../lib/api'
import { useMe } from '../../lib/auth'
import { TOPICS, useConsultAvailability, useMyConsultations, useOpenConsultation, type ConsultTopic } from '../../lib/consult'
import { formatDateTime } from '../../lib/format'

const MAX_IMAGE = 8 * 1024 * 1024

export default function ConsultHome() {
  const { data: user, isPending } = useMe()
  const isCustomer = user?.role === 'customer'

  return (
    <ShopLayout>
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow">Konsultasi</p>
        <h1 className="mt-2 text-[clamp(2rem,4vw,2.8rem)] leading-tight font-semibold tracking-[-0.03em]">Tanya apoteker</h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-ink-soft">
          Pertanyaan seputar cara pakai, dosis, efek samping, atau interaksi obat dijawab langsung oleh apoteker Apotek Reza lewat chat. Anda bisa
          melampirkan foto kemasan obat atau resep.
        </p>
        <div className="mt-6">
          <ConsultDisclaimer />
        </div>

        <div className="mt-8">
          {isPending ? (
            <p className="flex items-center gap-2 text-ink-soft">
              <Spinner className="size-4 text-primary" /> Memuat…
            </p>
          ) : !user ? (
            <div className="rounded-3xl bg-surface-2 p-6">
              <p className="font-semibold">Masuk untuk mulai bertanya</p>
              <p className="mt-1 text-ink-soft">Percakapan tersimpan di akun Anda. Yang bisa membacanya hanya Anda, apoteker, dan pengelola apotek.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/masuk?next=%2Fkonsultasi" className="btn btn-primary">
                  Masuk
                </Link>
                <Link to="/daftar" className="btn btn-ghost">
                  Daftar akun
                </Link>
              </div>
            </div>
          ) : !isCustomer ? (
            <Alert tone="info">
              Konsultasi dibuka oleh pembeli. Anda masuk sebagai {user.role_label.toLowerCase()};{' '}
              <Link to={user.role === 'apoteker' ? '/apoteker/konsultasi' : user.home_path} className="font-semibold underline">
                buka panel Anda
              </Link>
              .
            </Alert>
          ) : (
            <CustomerArea />
          )}
        </div>
      </div>
    </ShopLayout>
  )
}

function CustomerArea() {
  const mine = useMyConsultations()
  const availability = useConsultAvailability()

  return (
    <div className="space-y-8">
      {availability.data && !availability.data.open && (
        <Alert tone="info">
          Apotek sedang tutup. Anda tetap bisa mengirim pertanyaan; apoteker akan menjawab {availability.data.next_opening ?? 'pada jam kerja berikutnya'}.
        </Alert>
      )}
      <NewConsultation />

      <section aria-labelledby="riwayat-konsul">
        <h2 id="riwayat-konsul" className="text-lg font-semibold">
          Konsultasi saya
        </h2>
        {mine.isPending ? (
          <p className="mt-3 flex items-center gap-2 text-ink-soft">
            <Spinner className="size-4 text-primary" /> Memuat…
          </p>
        ) : !mine.data?.data.length ? (
          <p className="mt-2 text-ink-soft">Belum ada konsultasi.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {mine.data.data.map((c) => (
              <li key={c.id}>
                <Link to={`/konsultasi/${c.id}`} className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-line hover:ring-primary/40">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{c.subject}</span>
                    <span className="text-[0.85rem] text-ink-soft">
                      {c.topic_label} · {c.last_message_at ? formatDateTime(c.last_message_at) : formatDateTime(c.created_at)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[0.85rem] font-semibold text-primary">{c.status_label}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function NewConsultation() {
  const open = useOpenConsultation()
  const navigate = useNavigate()
  const [topic, setTopic] = useState<ConsultTopic>('penggunaan_obat')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const errors = isApiError(open.error, 422) ? open.error.response?.data?.errors : undefined

  return (
    <form
      className="rounded-3xl bg-white p-5 ring-1 ring-line sm:p-7"
      onSubmit={(e) => {
        e.preventDefault()
        open.mutate({ topic, subject: subject.trim(), body: body.trim(), image }, { onSuccess: (c) => navigate(`/konsultasi/${c.id}`) })
      }}
    >
      <h2 className="text-lg font-semibold">Pertanyaan baru</h2>
      <fieldset className="mt-4">
        <legend className="text-[0.9rem] font-medium">Topik</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {TOPICS.map((t) => (
            <label
              key={t.value}
              className={`flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition-colors ${
                topic === t.value ? 'border-primary bg-primary-50' : 'border-line hover:border-primary/40'
              }`}
            >
              <input type="radio" name="topik" className="mt-1 size-4 accent-primary" checked={topic === t.value} onChange={() => setTopic(t.value)} />
              <span>
                <span className="block font-semibold">{t.label}</span>
                <span className="text-[0.85rem] text-ink-soft">{t.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <label htmlFor="judul" className="mt-5 block text-[0.9rem] font-medium">
        Judul singkat
      </label>
      <input
        id="judul"
        required
        minLength={3}
        maxLength={150}
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        placeholder="Misalnya: dosis paracetamol untuk anak 3 tahun"
        className="mt-1.5 h-12 w-full rounded-xl border border-line bg-white px-3.5 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
      {errors?.subject && <p className="mt-1.5 text-[0.83rem] font-medium text-accent-700">{errors.subject[0]}</p>}

      <label htmlFor="isi" className="mt-5 block text-[0.9rem] font-medium">
        Pertanyaan
      </label>
      <textarea
        id="isi"
        rows={5}
        maxLength={4000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Ceritakan keluhan, usia dan berat badan (untuk anak), obat yang sedang diminum, dan alergi bila ada."
        className="mt-1.5 w-full rounded-xl border border-line bg-white px-3.5 py-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
      {errors?.body && <p className="mt-1.5 text-[0.83rem] font-medium text-accent-700">{errors.body[0]}</p>}

      <label htmlFor="foto-konsul" className="mt-5 block text-[0.9rem] font-medium">
        Foto <span className="font-normal text-ink-mute">(opsional, maks. 8 MB)</span>
      </label>
      <input
        id="foto-konsul"
        type="file"
        accept="image/*"
        className="mt-1.5 block w-full text-[0.9rem] file:mr-3 file:rounded-full file:border-0 file:bg-primary-50 file:px-4 file:py-2 file:font-semibold file:text-primary"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null
          setFileError(f && f.size > MAX_IMAGE ? 'Ukuran foto maksimal 8 MB.' : null)
          setImage(f && f.size <= MAX_IMAGE ? f : null)
        }}
      />
      {fileError && <p className="mt-1.5 text-[0.83rem] font-medium text-accent-700">{fileError}</p>}

      {open.isError && !errors && (
        <div className="mt-4">
          <Alert>{errorMessage(open.error)}</Alert>
        </div>
      )}
      <button type="submit" className="btn btn-primary mt-6 w-full sm:w-auto" disabled={open.isPending || subject.trim().length < 3 || (!body.trim() && !image)}>
        {open.isPending && <Spinner className="size-4" />}
        Kirim ke apoteker
      </button>
    </form>
  )
}
