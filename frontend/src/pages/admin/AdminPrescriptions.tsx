import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { columnHelper, DataTable, Pager, selectClass } from '../../components/admin/DataTable'
import { AppShell, PageHeader } from '../../components/AppShell'
import { Alert } from '../../components/ui/Alert'
import { errorMessage } from '../../lib/api'
import { useAdminPrescriptions, type AdminPrescription } from '../../lib/admin'
import { formatDateTime } from '../../lib/format'
import type { PrescriptionStatus } from '../../lib/shop'
import { ADMIN_NAV } from './nav'

const col = columnHelper<AdminPrescription>()
const TONE: Record<PrescriptionStatus, string> = {
  menunggu: 'bg-accent-50 text-accent-700',
  disetujui: 'bg-[#e3f4e8] text-[#0b6b2f]',
  ditolak: 'bg-surface text-ink-soft',
}

export default function AdminPrescriptions() {
  const [status, setStatus] = useState<PrescriptionStatus | ''>('')
  const [page, setPage] = useState(1)
  const list = useAdminPrescriptions(status, page)

  const columns = useMemo(
    () => [
      col.accessor('created_at', { header: 'Diunggah', cell: (c) => <span className="whitespace-nowrap">{formatDateTime(c.getValue())}</span> }),
      col.accessor('customer', { header: 'Pembeli' }),
      col.accessor('status', {
        header: 'Status',
        cell: ({ row: { original: p } }) => <span className={`inline-flex rounded-full px-3 py-1 text-[0.8rem] font-semibold ${TONE[p.status]}`}>{p.status_label}</span>,
      }),
      col.accessor('orders', {
        header: 'Pesanan',
        enableSorting: false,
        cell: (c) => (
          <div className="flex flex-col">
            {c.getValue().map((code) => (
              <Link key={code} to={`/pesanan/${code}`} className="font-medium tabular-nums text-primary">
                {code}
              </Link>
            ))}
          </div>
        ),
      }),
      col.accessor('review_note', {
        header: 'Pemeriksaan',
        enableSorting: false,
        cell: ({ row: { original: p } }) =>
          p.reviewer ? (
            <div className="max-w-[18rem] text-[0.88rem]">
              <p>
                {p.reviewer}
                {p.reviewed_at && <span className="text-ink-mute"> · {formatDateTime(p.reviewed_at)}</span>}
              </p>
              {p.review_note && <p className="text-ink-soft">{p.review_note}</p>}
            </div>
          ) : (
            <span className="text-ink-mute">—</span>
          ),
      }),
      col.display({
        id: 'file',
        header: () => <span className="sr-only">File</span>,
        cell: ({ row: { original: p } }) => (
          <a href={p.file_url} target="_blank" rel="noopener" className="font-semibold whitespace-nowrap text-primary">
            Buka file
          </a>
        ),
      }),
    ],
    [],
  )

  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader title="Resep" description="Arsip semua resep yang diunggah pembeli. Verifikasi dilakukan apoteker di halaman pesanan." />
      <div className="mb-4">
        <select
          className={selectClass}
          aria-label="Saring status resep"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as PrescriptionStatus | '')
            setPage(1)
          }}
        >
          <option value="">Semua status</option>
          <option value="menunggu">Menunggu verifikasi</option>
          <option value="disetujui">Disetujui</option>
          <option value="ditolak">Ditolak</option>
        </select>
      </div>
      {list.isError ? (
        <Alert>{errorMessage(list.error)}</Alert>
      ) : (
        <>
          <DataTable data={list.data?.data ?? []} columns={columns} caption="Daftar resep" empty={list.isPending ? 'Memuat…' : 'Belum ada resep.'} getRowId={(p) => String(p.id)} busy={list.isFetching} />
          {list.data && <Pager page={list.data.meta.current_page} lastPage={list.data.meta.last_page} total={list.data.meta.total} onPage={setPage} />}
        </>
      )}
    </AppShell>
  )
}
