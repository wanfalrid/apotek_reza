import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { columnHelper, DataTable, Pager, selectClass } from '../../components/admin/DataTable'
import { AppShell, PageHeader } from '../../components/AppShell'
import { ChatThread } from '../../components/consult/ChatThread'
import { Alert } from '../../components/ui/Alert'
import { errorMessage } from '../../lib/api'
import { useAllConsultations, type Consultation, type ConsultStatus } from '../../lib/consult'
import { formatDateTime } from '../../lib/format'
import { ADMIN_NAV } from './nav'

const col = columnHelper<Consultation>()

export default function AdminConsults() {
  const { id } = useParams()
  return id ? <AdminConsultView id={id} /> : <AdminConsultList />
}

function AdminConsultList() {
  const [status, setStatus] = useState<ConsultStatus | ''>('')
  const [page, setPage] = useState(1)
  const list = useAllConsultations(status, page)
  const columns = useMemo(
    () => [
      col.accessor('last_message_at', { header: 'Terakhir', cell: (c) => <span className="whitespace-nowrap">{c.getValue() ? formatDateTime(c.getValue()!) : '—'}</span> }),
      col.accessor('subject', {
        header: 'Pertanyaan',
        cell: ({ row: { original: c } }) => (
          <Link to={`/admin/konsultasi/${c.id}`} className="font-medium hover:text-primary">
            {c.subject}
            <span className="block text-[0.82rem] font-normal text-ink-mute">{c.topic_label}</span>
          </Link>
        ),
      }),
      col.display({ id: 'penanya', header: 'Penanya', cell: ({ row: { original: c } }) => c.customer?.name }),
      col.display({ id: 'apoteker', header: 'Apoteker', cell: ({ row: { original: c } }) => c.pharmacist?.name ?? '—' }),
      col.accessor('status_label', { header: 'Status' }),
    ],
    [],
  )
  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader title="Konsultasi" description="Arsip semua sesi konsultasi, hanya untuk dibaca. Isi percakapan bersifat rahasia; buka hanya bila perlu." />
      <div className="mb-4">
        <select
          className={selectClass}
          aria-label="Saring status konsultasi"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as ConsultStatus | '')
            setPage(1)
          }}
        >
          <option value="">Semua status</option>
          <option value="menunggu">Menunggu apoteker</option>
          <option value="aktif">Sedang berlangsung</option>
          <option value="selesai">Selesai</option>
        </select>
      </div>
      {list.isError ? (
        <Alert>{errorMessage(list.error)}</Alert>
      ) : (
        <>
          <DataTable data={list.data?.data ?? []} columns={columns} caption="Daftar konsultasi" empty={list.isPending ? 'Memuat…' : 'Belum ada konsultasi.'} getRowId={(c) => c.id} busy={list.isFetching} />
          {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onPage={setPage} />}
        </>
      )}
    </AppShell>
  )
}

function AdminConsultView({ id }: { id: string }) {
  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <div className="mx-auto max-w-3xl">
        <Link to="/admin/konsultasi" className="text-[0.92rem] font-semibold text-primary">
          ← Semua konsultasi
        </Link>
        <div className="mt-4">
          <ChatThread id={id} mode="admin" />
        </div>
      </div>
    </AppShell>
  )
}
