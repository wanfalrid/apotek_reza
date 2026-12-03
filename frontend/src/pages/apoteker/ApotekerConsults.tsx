import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { AppShell, EmptyState, PageHeader } from '../../components/AppShell'
import { Alert } from '../../components/ui/Alert'
import { Spinner } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/api'
import { useClaimConsultation, useConsultQueue, type QueueScope } from '../../lib/consult'
import { usePrivateChannel, useRealtimeConnected } from '../../lib/echo'
import { formatDateTime } from '../../lib/format'
import { APOTEKER_NAV } from './nav'

const TABS: { key: QueueScope; label: string }[] = [
  { key: 'menunggu', label: 'Menunggu' },
  { key: 'saya', label: 'Sedang saya tangani' },
  { key: 'selesai', label: 'Selesai' },
]

export default function ApotekerConsults() {
  const [scope, setScope] = useState<QueueScope>('menunggu')
  const live = useRealtimeConnected()
  const qc = useQueryClient()
  const queue = useConsultQueue(scope, live ? false : 10_000)
  const claim = useClaimConsultation()
  const navigate = useNavigate()
  usePrivateChannel('consultations.queue', { 'consultation.updated': () => qc.invalidateQueries({ queryKey: ['consultations', 'queue'] }) })

  return (
    <AppShell area="Apoteker" nav={APOTEKER_NAV}>
      <PageHeader title="Konsultasi" description="Ambil pertanyaan dari antrean. Isi percakapan baru terlihat setelah Anda mengambil sesinya." />
      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Antrean konsultasi">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={scope === t.key}
            onClick={() => setScope(t.key)}
            className={`rounded-full px-3.5 py-1.5 text-[0.88rem] font-semibold ${scope === t.key ? 'bg-primary text-white' : 'bg-white text-ink-soft ring-1 ring-line hover:text-ink'}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {claim.isError && (
        <div className="mb-4">
          <Alert>{errorMessage(claim.error)}</Alert>
        </div>
      )}
      {queue.isPending ? (
        <p className="flex items-center gap-2 text-ink-soft">
          <Spinner className="size-4 text-primary" /> Memuat…
        </p>
      ) : queue.isError ? (
        <Alert>{errorMessage(queue.error)}</Alert>
      ) : queue.data.data.length === 0 ? (
        <EmptyState title={scope === 'menunggu' ? 'Tidak ada pertanyaan menunggu' : 'Belum ada konsultasi di sini'} />
      ) : (
        <ul className="space-y-3">
          {queue.data.data.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white p-5 ring-1 ring-line">
              <div className="min-w-0">
                <p className="text-[0.8rem] font-semibold tracking-[0.06em] text-primary uppercase">{c.topic_label}</p>
                <p className="mt-0.5 font-semibold">{c.subject}</p>
                <p className="text-[0.86rem] text-ink-soft">
                  {c.customer?.name} · {formatDateTime(c.last_message_at ?? c.created_at)}
                </p>
              </div>
              {c.can_claim ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={claim.isPending}
                  onClick={() => claim.mutate(c.id, { onSuccess: () => navigate(`/apoteker/konsultasi/${c.id}`) })}
                >
                  Ambil & balas
                </button>
              ) : (
                <Link to={`/apoteker/konsultasi/${c.id}`} className="btn btn-ghost">
                  Buka
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </AppShell>
  )
}
