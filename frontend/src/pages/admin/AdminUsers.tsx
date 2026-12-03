import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AppShell, EmptyState, PageHeader } from '../../components/AppShell'
import { Alert } from '../../components/ui/Alert'
import { Field } from '../../components/ui/Field'
import { Spinner } from '../../components/ui/Spinner'
import { api, applyServerErrors, errorMessage } from '../../lib/api'
import { useMe, type Role, type User } from '../../lib/auth'
import { email, newPassword } from '../auth/schemas'
import { ADMIN_NAV } from './nav'

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'customer', label: 'Pelanggan' },
  { value: 'apoteker', label: 'Apoteker' },
  { value: 'kurir', label: 'Kurir' },
  { value: 'admin', label: 'Admin' },
]

type Page = { data: User[]; meta: { total: number; current_page: number; last_page: number } }

const staffSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter.'),
  email,
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s\-().]/g, ''))
    .refine((v) => v === '' || /^(\+?62|0)8[0-9]{7,12}$/.test(v), 'Gunakan nomor seluler Indonesia.'),
  password: newPassword,
  role: z.enum(['customer', 'apoteker', 'kurir', 'admin']),
})

const selectClass =
  'h-11 rounded-xl border border-line bg-white px-3 text-[0.93rem] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'

export default function AdminUsers() {
  const { data: me } = useMe()
  const qc = useQueryClient()
  const [role, setRole] = useState<Role | ''>('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [showForm, setShowForm] = useState(false)

  const users = useQuery({
    queryKey: ['admin', 'users', { role, q, page }],
    queryFn: async () =>
      (await api.get<Page>('/admin/users', { params: { role: role || undefined, q: q || undefined, page } })).data,
    placeholderData: keepPreviousData,
  })

  const update = useMutation({
    mutationFn: async ({ id, ...body }: { id: number; role?: Role; is_active?: boolean }) =>
      (await api.patch<{ data: User }>(`/admin/users/${id}`, body)).data.data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
  })

  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader
        title="Pengguna & staf"
        description="Akun staf hanya dibuat di sini. Pelanggan mendaftar sendiri."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setShowForm((v) => !v)} aria-expanded={showForm}>
            {showForm ? 'Tutup formulir' : 'Tambah staf'}
          </button>
        }
      />

      {showForm && <CreateStaffForm onCreated={() => setShowForm(false)} />}

      <div className="mb-4 flex flex-wrap gap-3">
        <label className="sr-only" htmlFor="filter-role">
          Filter role
        </label>
        <select
          id="filter-role"
          className={selectClass}
          value={role}
          onChange={(e) => {
            setRole(e.target.value as Role | '')
            setPage(1)
          }}
        >
          <option value="">Semua role</option>
          {ROLE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="filter-q">
          Cari nama, email, atau nomor HP
        </label>
        <input
          id="filter-q"
          type="search"
          placeholder="Cari nama, email, atau nomor HP"
          className={`${selectClass} min-w-[16rem] flex-1 sm:flex-none`}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
        />
      </div>

      {update.isError && (
        <div className="mb-4">
          <Alert>{errorMessage(update.error)}</Alert>
        </div>
      )}

      {users.isPending ? (
        <div className="flex items-center gap-2 py-10 text-ink-soft">
          <Spinner className="size-5 text-primary" /> Memuat pengguna…
        </div>
      ) : users.isError ? (
        <Alert>{errorMessage(users.error)}</Alert>
      ) : users.data.data.length === 0 ? (
        <EmptyState title="Tidak ada pengguna yang cocok" />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-surface-2">
          <table className="w-full min-w-[44rem] text-left text-[0.93rem]">
            <thead className="border-b border-line text-[0.8rem] tracking-[0.06em] text-ink-mute uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Nama</th>
                <th className="px-4 py-3 font-semibold">Kontak</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.data.data.map((u) => {
                const self = u.id === me?.id
                return (
                  <tr key={u.id} className={u.is_active ? '' : 'text-ink-mute'}>
                    <td className="px-4 py-3 font-medium">
                      {u.name}
                      {self && <span className="ml-2 text-[0.8rem] font-normal text-ink-mute">(Anda)</span>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="break-all">{u.email}</div>
                      <div className="text-ink-mute tabular-nums">{u.phone ?? '–'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role ${u.name}`}
                        className={selectClass}
                        value={u.role}
                        disabled={self || update.isPending}
                        onChange={(e) => update.mutate({ id: u.id, role: e.target.value as Role })}
                      >
                        {ROLE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={self || update.isPending}
                        onClick={() => update.mutate({ id: u.id, is_active: !u.is_active })}
                        className={`inline-flex min-h-10 items-center rounded-full px-3.5 text-[0.85rem] font-semibold disabled:opacity-60 ${
                          u.is_active ? 'bg-primary-50 text-primary' : 'bg-accent-50 text-accent-700'
                        }`}
                        title={self ? 'Anda tidak dapat menonaktifkan akun sendiri' : undefined}
                      >
                        {u.is_active ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {users.data.meta.last_page > 1 && (
            <div className="flex items-center justify-between border-t border-line px-4 py-3 text-[0.9rem] text-ink-soft">
              <span>
                Halaman {users.data.meta.current_page} dari {users.data.meta.last_page} ({users.data.meta.total} pengguna)
              </span>
              <div className="flex gap-2">
                <button type="button" className="btn btn-ghost min-h-10" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Sebelumnya
                </button>
                <button
                  type="button"
                  className="btn btn-ghost min-h-10"
                  disabled={page >= users.data.meta.last_page}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  )
}

function CreateStaffForm({ onCreated }: { onCreated: () => void }) {
  const qc = useQueryClient()
  type In = z.input<typeof staffSchema>
  type Out = z.output<typeof staffSchema>
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<In, unknown, Out>({ resolver: zodResolver(staffSchema), defaultValues: { role: 'kurir', phone: '' } })

  const onSubmit = handleSubmit(async (values) => {
    try {
      await api.post('/admin/users', { ...values, phone: values.phone || null })
      await qc.invalidateQueries({ queryKey: ['admin', 'users'] })
      reset()
      onCreated()
    } catch (e) {
      applyServerErrors(e, setError, ['name', 'email', 'phone', 'password', 'role'])
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="mb-8 rounded-3xl bg-surface-2 p-6 shadow-[0_1px_0_rgb(11_16_51/0.06)]">
      <h2 className="text-lg font-semibold">Akun staf baru</h2>
      <p className="mt-1 text-[0.93rem] text-ink-soft">Berikan password awal ini kepada staf secara langsung.</p>
      {errors.root?.server && (
        <div className="mt-4">
          <Alert>{errors.root.server.message}</Alert>
        </div>
      )}
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        <Field label="Nama" error={errors.name} {...register('name')} />
        <Field label="Email" type="email" error={errors.email} {...register('email')} />
        <Field label="Nomor HP (opsional)" type="tel" error={errors.phone} {...register('phone')} />
        <Field label="Password awal" type="text" autoComplete="off" error={errors.password} {...register('password')} />
        <div>
          <label htmlFor="new-role" className="block text-[0.9rem] font-medium">
            Role
          </label>
          <select id="new-role" className={`${selectClass} mt-1.5 h-12 w-full`} {...register('role')}>
            {ROLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <button type="submit" disabled={isSubmitting} className="btn btn-primary mt-6 disabled:opacity-70">
        {isSubmitting && <Spinner className="size-4" />}
        Buat akun
      </button>
    </form>
  )
}
