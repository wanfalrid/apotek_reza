import { Link } from 'react-router'
import { AppShell, EmptyState, PageHeader } from '../../components/AppShell'
import { OrderStatusBadge } from '../../components/shop/OrderStatusBadge'
import { Spinner } from '../../components/ui/Spinner'
import { useState } from 'react'
import { Alert } from '../../components/ui/Alert'
import { errorMessage } from '../../lib/api'
import { useMe, useUpdateProfile } from '../../lib/auth'
import { formatDate, formatDateTime, formatRupiah } from '../../lib/format'
import { formatKm } from '../../lib/format'
import { useAddresses, useDeleteAddress, useOrders, usePrescriptions } from '../../lib/shop'
import { useMyConsultations } from '../../lib/consult'

export const ACCOUNT_NAV = [
  { to: '/akun', label: 'Ringkasan', end: true },
  { to: '/produk', label: 'Belanja' },
  { to: '/konsultasi', label: 'Konsultasi' },
]

const card = 'rounded-3xl bg-surface-2 p-6 shadow-[0_1px_0_rgb(11_16_51/0.06)]'

export default function AccountHome() {
  const { data: user } = useMe()
  const orders = useOrders()
  const prescriptions = usePrescriptions()
  const consults = useMyConsultations()

  return (
    <AppShell area="Akun saya" nav={ACCOUNT_NAV}>
      <PageHeader title={`Halo, ${user?.name.split(' ')[0] ?? ''}`} description="Pesanan, resep, dan konsultasi Anda." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="pesanan" className="space-y-3">
          <h2 id="pesanan" className="text-lg font-semibold">
            Pesanan
          </h2>
          {orders.isPending ? (
            <p className="flex items-center gap-2 text-ink-soft">
              <Spinner className="size-4 text-primary" /> Memuat…
            </p>
          ) : !orders.data?.data.length ? (
            <EmptyState title="Belum ada pesanan">
              <Link to="/produk" className="font-semibold text-primary">
                Mulai belanja
              </Link>
            </EmptyState>
          ) : (
            <ul className="space-y-3">
              {orders.data.data.map((o) => (
                <li key={o.code}>
                  <Link to={`/pesanan/${o.code}`} className={`${card} flex flex-wrap items-center justify-between gap-3 transition-colors hover:bg-white`}>
                    <div>
                      <p className="font-display font-semibold tabular-nums">{o.code}</p>
                      <p className="text-[0.88rem] text-ink-mute">
                        {formatDateTime(o.created_at)} · {o.items_count} jenis barang · {o.fulfillment_label}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold tabular-nums">{formatRupiah(o.total)}</span>
                      <OrderStatusBadge status={o.status} label={o.status_label} />
                      {o.status === 'sedang_diantar' && <span className="rounded-full bg-primary px-3 py-1 text-[0.8rem] font-semibold text-white">Lacak →</span>}
                      {o.can_be_paid && <span className="rounded-full bg-accent-700 px-3 py-1 text-[0.8rem] font-semibold text-white">Bayar →</span>}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <Profile />
          <Addresses />
          <section aria-labelledby="konsul-saya" className={card}>
            <h2 id="konsul-saya" className="text-lg font-semibold">
              Konsultasi
            </h2>
            {!consults.data?.data.length ? (
              <p className="mt-2 text-[0.93rem] text-ink-soft">
                Belum ada.{' '}
                <Link to="/konsultasi" className="font-semibold text-primary">
                  Tanya apoteker
                </Link>
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {consults.data.data.slice(0, 5).map((c) => (
                  <li key={c.id}>
                    <Link to={`/konsultasi/${c.id}`} className="block rounded-xl px-1 py-1 hover:text-primary">
                      <span className="block truncate font-medium">{c.subject}</span>
                      <span className="text-[0.83rem] text-ink-mute">{c.status_label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="resep-saya" className={card}>
            <h2 id="resep-saya" className="text-lg font-semibold">
              Resep saya
            </h2>
            {!prescriptions.data?.length ? (
              <p className="mt-3 text-[0.93rem] text-ink-soft">Belum ada resep. Resep diunggah saat checkout obat resep.</p>
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {prescriptions.data.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-[0.92rem]">
                    <div className="min-w-0">
                      <a href={p.file_url} target="_blank" rel="noopener" className="block truncate font-medium text-primary">
                        {p.original_name}
                      </a>
                      <span className="text-ink-mute">{formatDate(p.created_at)}</span>
                    </div>
                    <span className={`shrink-0 text-[0.83rem] font-semibold ${p.status === 'ditolak' ? 'text-accent-700' : 'text-primary'}`}>
                      {p.status_label}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  )
}

function Profile() {
  const { data: user } = useMe()
  const update = useUpdateProfile()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const input = 'mt-1 h-11 w-full rounded-xl border border-line bg-white px-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'

  return (
    <section aria-labelledby="profil" className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="profil" className="text-lg font-semibold">
          Profil
        </h2>
        {!editing && (
          <button
            type="button"
            className="text-[0.9rem] font-semibold text-primary"
            onClick={() => {
              setName(user?.name ?? '')
              setPhone(user?.phone ?? '')
              setEditing(true)
            }}
          >
            Ubah
          </button>
        )}
      </div>
      {editing ? (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            update.mutate({ name: name.trim(), phone: phone.trim() }, { onSuccess: () => setEditing(false) })
          }}
        >
          <label className="block text-[0.9rem] font-medium">
            Nama
            <input className={input} required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block text-[0.9rem] font-medium">
            Nomor HP (WhatsApp)
            <input className={input} required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          {update.isError && <Alert>{errorMessage(update.error)}</Alert>}
          <div className="flex gap-2">
            <button type="submit" className="btn btn-primary min-h-10" disabled={update.isPending}>
              Simpan
            </button>
            <button type="button" className="btn btn-ghost min-h-10" onClick={() => setEditing(false)}>
              Batal
            </button>
          </div>
        </form>
      ) : (
        <dl className="mt-4 space-y-3 text-[0.95rem]">
          <div>
            <dt className="text-ink-mute">Nama</dt>
            <dd className="font-medium">{user?.name}</dd>
          </div>
          <div>
            <dt className="text-ink-mute">Email</dt>
            <dd className="font-medium break-all">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-ink-mute">Nomor HP</dt>
            <dd className="font-medium tabular-nums">{user?.phone ?? '–'}</dd>
          </div>
        </dl>
      )}
      <p className="mt-4 text-[0.83rem] text-ink-mute">
        Ganti password lewat{' '}
        <Link to="/lupa-password" className="font-semibold text-primary">
          lupa password
        </Link>
        .
      </p>
    </section>
  )
}

function Addresses() {
  const addresses = useAddresses()
  const remove = useDeleteAddress()
  return (
    <section aria-labelledby="alamat-saya" className={card}>
      <h2 id="alamat-saya" className="text-lg font-semibold">
        Alamat tersimpan
      </h2>
      {!addresses.data?.length ? (
        <p className="mt-2 text-[0.93rem] text-ink-soft">Belum ada. Alamat ditambahkan saat checkout dengan pilihan diantar.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {addresses.data.map((a) => (
            <li key={a.id} className="flex items-start justify-between gap-3 py-3 text-[0.92rem]">
              <div className="min-w-0">
                <p className="font-semibold">{a.label}</p>
                <p className="text-ink-soft">{a.address_line}</p>
                <p className={a.delivery.within_radius ? 'text-ink-mute' : 'font-medium text-accent-700'}>
                  {formatKm(a.delivery.distance_km)} dari apotek{a.delivery.within_radius ? '' : ' · di luar jangkauan antar'}
                </p>
              </div>
              <button
                type="button"
                className="shrink-0 rounded-full px-2 py-1 text-[0.85rem] font-semibold text-accent-700 hover:bg-accent-50"
                disabled={remove.isPending}
                onClick={() => window.confirm(`Hapus alamat "${a.label}"?`) && remove.mutate(a.id)}
              >
                Hapus
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
