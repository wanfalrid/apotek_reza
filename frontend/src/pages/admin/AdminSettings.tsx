import { lazy, Suspense, useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { FormSection } from '../../components/admin/FormBits'
import { AppShell, PageHeader } from '../../components/AppShell'
import { Alert } from '../../components/ui/Alert'
import { Field } from '../../components/ui/Field'
import { FullPageLoader, Spinner } from '../../components/ui/Spinner'
import { applyServerErrors, errorMessage } from '../../lib/api'
import { useSaveStoreSettings, useStoreSettings, type OpeningHours } from '../../lib/admin'
import { formatRupiah } from '../../lib/format'
import { ADMIN_NAV } from './nav'

const MapPicker = lazy(() => import('../../components/shop/MapPicker').then((m) => ({ default: m.MapPicker })))

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const WEEK = [1, 2, 3, 4, 5, 6, 0]

const num = (msg: string) => z.coerce.number<string>({ error: msg })
const schema = z.object({
  address: z.string().trim().min(5, 'Isi alamat lengkap apotek.').max(300),
  maps_url: z.union([z.literal(''), z.url({ protocol: /^https$/, error: 'Tautan harus diawali https://.' })]),
  latitude: num('Isi lintang.').min(-11.5, 'Titik harus di Indonesia.').max(6.5, 'Titik harus di Indonesia.'),
  longitude: num('Isi bujur.').min(94.5, 'Titik harus di Indonesia.').max(141.5, 'Titik harus di Indonesia.'),
  delivery_radius_km: num('Isi radius.').min(1, 'Minimal 1 km.').max(30, 'Maksimal 30 km.'),
  shipping_flat: num('Isi ongkir dasar.').int().min(0),
  shipping_per_km: num('Isi ongkir per km.').int().min(0),
  whatsapp: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s\-().+]/g, ''))
    .refine((v) => v === '' || /^(62|0)8[0-9]{7,12}$/.test(v), 'Gunakan nomor WhatsApp seluler Indonesia.'),
  sia_number: z.string().max(100),
  sipa_number: z.string().max(100),
  pharmacist_name: z.string().trim().min(3, 'Isi nama apoteker penanggung jawab.').max(120),
  low_stock_threshold: num('Isi batas stok.').int().min(0),
})
type Input = z.input<typeof schema>
type Values = z.output<typeof schema>
const FIELDS = Object.keys(schema.shape) as (keyof Input)[]

export default function AdminSettings() {
  const settings = useStoreSettings()
  const save = useSaveStoreSettings()
  const [hours, setHours] = useState<OpeningHours>([null, null, null, null, null, null, null])
  const [hoursError, setHoursError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const { register, handleSubmit, reset, watch, setValue, setError, formState } = useForm<Input, unknown, Values>({ resolver: zodResolver(schema) })

  useEffect(() => {
    const s = settings.data
    if (!s) return
    reset({
      address: s.address ?? '',
      maps_url: s.maps_url ?? '',
      latitude: String(s.latitude),
      longitude: String(s.longitude),
      delivery_radius_km: String(s.delivery_radius_km),
      shipping_flat: String(s.shipping_flat),
      shipping_per_km: String(s.shipping_per_km),
      whatsapp: s.whatsapp ?? '',
      sia_number: s.sia_number ?? '',
      sipa_number: s.sipa_number ?? '',
      pharmacist_name: s.pharmacist_name ?? '',
      low_stock_threshold: String(s.low_stock_threshold ?? 10),
    })
    setHours(s.opening_hours)
  }, [settings.data, reset])

  if (settings.isPending) return <AppShell area="Admin" nav={ADMIN_NAV}><FullPageLoader /></AppShell>
  if (settings.isError) return <AppShell area="Admin" nav={ADMIN_NAV}><Alert>{errorMessage(settings.error)}</Alert></AppShell>

  const lat = Number(watch('latitude'))
  const lng = Number(watch('longitude'))
  const radius = Number(watch('delivery_radius_km')) || 0
  const flat = Number(watch('shipping_flat')) || 0
  const perKm = Number(watch('shipping_per_km')) || 0
  const point = Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 ? { lat, lng } : null

  const submit = handleSubmit((v) => {
    setSaved(false)
    const bad = hours.findIndex((h) => h && h.close <= h.open)
    if (bad >= 0) {
      setHoursError(`${DAYS[bad]}: jam tutup harus setelah jam buka.`)
      return
    }
    setHoursError(null)
    save.mutate(
      { ...v, maps_url: v.maps_url || null, whatsapp: v.whatsapp || null, sia_number: v.sia_number || null, sipa_number: v.sipa_number || null, opening_hours: hours },
      { onSuccess: () => setSaved(true), onError: (e) => applyServerErrors(e, setError, FIELDS) },
    )
  })

  const s = settings.data
  return (
    <AppShell area="Admin" nav={ADMIN_NAV}>
      <PageHeader title="Pengaturan toko" description="Dipakai di halaman depan, perhitungan ongkir, dan pengecekan radius antar. Perubahan berlaku langsung." />

      {(!s.coordinates_confirmed || !s.opening_hours_confirmed) && (
        <div className="mb-6">
          <Alert>
            {!s.coordinates_confirmed && 'Titik lokasi apotek masih perkiraan. Geser pin merah ke lokasi apotek yang sebenarnya, karena radius antar dihitung dari titik ini. '}
            {!s.opening_hours_confirmed && 'Jam buka masih contoh dan belum ditampilkan di situs sampai Anda menyimpannya.'}
          </Alert>
        </div>
      )}

      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(18rem,2fr)]">
        <div className="space-y-6">
          <FormSection title="Lokasi & pengantaran" description="Klik peta atau geser pin merah ke lokasi apotek.">
            <Field label="Alamat lengkap" error={formState.errors.address} {...register('address')} />
            <Suspense fallback={<div className="h-80 rounded-2xl bg-surface-2" />}>
              {point && (
                <MapPicker
                  store={point}
                  value={point}
                  editStore
                  radiusKm={radius}
                  className="h-80"
                  onChange={(p) => {
                    setValue('latitude', p.lat.toFixed(7), { shouldDirty: true })
                    setValue('longitude', p.lng.toFixed(7), { shouldDirty: true })
                  }}
                />
              )}
            </Suspense>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Lintang (latitude)" inputMode="decimal" error={formState.errors.latitude} {...register('latitude')} />
              <Field label="Bujur (longitude)" inputMode="decimal" error={formState.errors.longitude} {...register('longitude')} />
            </div>
            <Field
              label="Tautan Google Maps"
              placeholder="https://maps.app.goo.gl/…"
              hint="Untuk tombol “Petunjuk arah”. Kosongkan untuk memakai pencarian nama apotek."
              error={formState.errors.maps_url}
              {...register('maps_url')}
            />
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Radius antar (km)" inputMode="decimal" error={formState.errors.delivery_radius_km} {...register('delivery_radius_km')} />
              <Field label="Ongkir dasar (Rp)" inputMode="numeric" error={formState.errors.shipping_flat} {...register('shipping_flat')} />
              <Field label="Ongkir per km (Rp)" inputMode="numeric" error={formState.errors.shipping_per_km} {...register('shipping_per_km')} />
            </div>
            <p className="rounded-xl bg-surface-2 px-4 py-3 text-[0.9rem] text-ink-soft">
              Contoh: alamat 3,2 km dibulatkan ke 4 km, jadi ongkirnya {formatRupiah(flat)} + 4 × {formatRupiah(perKm)} ={' '}
              <span className="font-semibold text-ink">{formatRupiah(flat + 4 * perKm)}</span>.
            </p>
          </FormSection>

          <FormSection title="Jam operasional" description="Dipakai juga untuk balasan otomatis konsultasi di luar jam kerja.">
            <ul className="divide-y divide-line">
              {WEEK.map((d) => {
                const h = hours[d]
                return (
                  <li key={d} className="flex flex-wrap items-center gap-3 py-2.5">
                    <span className="w-20 font-medium">{DAYS[d]}</span>
                    <label className="flex items-center gap-2 text-[0.9rem]">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={!!h}
                        onChange={(e) => setHours((all) => all.map((x, i) => (i === d ? (e.target.checked ? { open: '08:00', close: '21:00' } : null) : x)))}
                      />
                      Buka
                    </label>
                    {h ? (
                      <span className="flex items-center gap-2">
                        <input
                          type="time"
                          aria-label={`${DAYS[d]} buka`}
                          value={h.open}
                          onChange={(e) => setHours((all) => all.map((x, i) => (i === d && x ? { ...x, open: e.target.value } : x)))}
                          className="h-10 rounded-xl border border-line bg-white px-2 tabular-nums"
                        />
                        <span aria-hidden="true">–</span>
                        <input
                          type="time"
                          aria-label={`${DAYS[d]} tutup`}
                          value={h.close}
                          onChange={(e) => setHours((all) => all.map((x, i) => (i === d && x ? { ...x, close: e.target.value } : x)))}
                          className="h-10 rounded-xl border border-line bg-white px-2 tabular-nums"
                        />
                      </span>
                    ) : (
                      <span className="text-ink-mute">Tutup</span>
                    )}
                  </li>
                )
              })}
            </ul>
            {hoursError && <Alert>{hoursError}</Alert>}
          </FormSection>
        </div>

        <div className="space-y-6">
          <FormSection title="Kontak & izin">
            <Field label="Nomor WhatsApp apotek" placeholder="0812…" inputMode="tel" hint="Dipakai semua tombol WhatsApp di situs." error={formState.errors.whatsapp} {...register('whatsapp')} />
            <Field label="Apoteker penanggung jawab" error={formState.errors.pharmacist_name} {...register('pharmacist_name')} />
            <Field label="Nomor SIA" hint="Surat Izin Apotek, tampil di footer." error={formState.errors.sia_number} {...register('sia_number')} />
            <Field label="Nomor SIPA" hint="Surat Izin Praktik Apoteker." error={formState.errors.sipa_number} {...register('sipa_number')} />
          </FormSection>

          <FormSection title="Stok">
            <Field label="Batas stok menipis" inputMode="numeric" hint="Produk dengan stok sama atau di bawah angka ini ditandai di dasbor." error={formState.errors.low_stock_threshold} {...register('low_stock_threshold')} />
          </FormSection>

          {save.isError && !Object.keys(formState.errors).length && <Alert>{errorMessage(save.error)}</Alert>}
          {saved && <Alert tone="success">Pengaturan tersimpan dan langsung dipakai situs.</Alert>}
          <button type="submit" className="btn btn-primary w-full" disabled={save.isPending}>
            {save.isPending && <Spinner className="size-4" />}
            Simpan pengaturan
          </button>
        </div>
      </form>
    </AppShell>
  )
}
