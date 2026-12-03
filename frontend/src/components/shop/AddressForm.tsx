import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { applyServerErrors, errorMessage } from '../../lib/api'
import { useMe } from '../../lib/auth'
import { formatKm, formatRupiah } from '../../lib/format'
import { quoteDelivery, useCreateAddress, useStore, type Address, type DeliveryQuote } from '../../lib/shop'
import { phone } from '../../pages/auth/schemas'
import { Alert } from '../ui/Alert'
import { Field } from '../ui/Field'
import { Spinner } from '../ui/Spinner'
import { MapPicker, type LatLng } from './MapPicker'

const schema = z.object({
  label: z.string().trim().min(1, 'Beri nama alamat, misalnya Rumah.').max(50),
  recipient_name: z.string().trim().min(2, 'Nama penerima wajib diisi.').max(100),
  phone,
  address_line: z.string().trim().min(10, 'Tulis alamat lengkap: jalan, nomor, RT/RW, kelurahan.').max(500),
  notes: z.string().trim().max(255).optional(),
})

type In = z.input<typeof schema>
type Out = z.output<typeof schema>

export function AddressForm({ onSaved, onCancel }: { onSaved: (a: Address) => void; onCancel?: () => void }) {
  const { data: user } = useMe()
  const store = useStore()
  const create = useCreateAddress()
  const [point, setPoint] = useState<LatLng | null>(null)
  const [pointError, setPointError] = useState<string | null>(null)
  const [quote, setQuote] = useState<DeliveryQuote | null>(null)
  const [quoting, setQuoting] = useState(false)
  const [locating, setLocating] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<In, unknown, Out>({
    resolver: zodResolver(schema),
    defaultValues: { label: 'Rumah', recipient_name: user?.name ?? '', phone: user?.phone ?? '' },
  })

  useEffect(() => {
    if (!point) return
    let stale = false
    setQuoting(true)
    quoteDelivery(point.lat, point.lng)
      .then((q) => !stale && setQuote(q))
      .catch(() => !stale && setQuote(null))
      .finally(() => !stale && setQuoting(false))
    return () => {
      stale = true
    }
  }, [point])

  const locate = () => {
    if (!navigator.geolocation) return setPointError('Browser ini tidak bisa membaca lokasi. Ketuk peta untuk menandai alamat.')
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPoint({ lat: pos.coords.latitude, lng: pos.coords.longitude })
        setPointError(null)
        setLocating(false)
      },
      () => {
        setPointError('Lokasi tidak bisa dibaca. Ketuk peta untuk menandai alamat.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const onSubmit = handleSubmit(async (values) => {
    if (!point) {
      setPointError('Tandai lokasi alamat di peta.')
      return
    }
    try {
      const address = await create.mutateAsync({ ...values, notes: values.notes || null, latitude: point.lat, longitude: point.lng })
      onSaved(address)
    } catch (e) {
      applyServerErrors(e, setError, ['label', 'recipient_name', 'phone', 'address_line', 'notes'])
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      {errors.root?.server && <Alert>{errors.root.server.message}</Alert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Nama alamat" placeholder="Rumah, Kantor" error={errors.label} {...register('label')} />
        <Field label="Nama penerima" autoComplete="name" error={errors.recipient_name} {...register('recipient_name')} />
        <Field label="Nomor HP penerima" type="tel" inputMode="tel" autoComplete="tel" error={errors.phone} {...register('phone')} />
        <Field label="Patokan (opsional)" placeholder="Pagar hijau, dekat masjid" error={errors.notes} {...register('notes')} />
      </div>
      <Field
        label="Alamat lengkap"
        autoComplete="street-address"
        placeholder="Jl. …, No. …, RT/RW, Kelurahan, Kecamatan"
        error={errors.address_line}
        {...register('address_line')}
      />

      <div>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[0.9rem] font-medium">Titik lokasi</p>
            <p className="text-[0.83rem] text-ink-mute">Ketuk peta atau geser pin biru. Garis putus-putus menandai batas antar.</p>
          </div>
          <button type="button" onClick={locate} disabled={locating} className="btn btn-ghost min-h-10 px-4 text-[0.88rem]">
            {locating && <Spinner className="size-4" />}
            Gunakan lokasi saya
          </button>
        </div>
        {store.data ? (
          <MapPicker
            className="mt-3 h-72"
            store={{ lat: store.data.latitude, lng: store.data.longitude }}
            radiusKm={store.data.delivery_radius_km}
            value={point}
            onChange={(p) => {
              setPoint(p)
              setPointError(null)
            }}
          />
        ) : (
          <div className="mt-3 grid h-72 place-items-center rounded-2xl bg-surface-2 text-ink-soft">
            {store.isError ? errorMessage(store.error) : <Spinner className="size-5 text-primary" />}
          </div>
        )}
        <div className="mt-3 min-h-6 text-[0.9rem]" aria-live="polite">
          {pointError ? (
            <p className="font-medium text-accent-700">{pointError}</p>
          ) : quoting ? (
            <p className="text-ink-soft">Menghitung jarak…</p>
          ) : quote ? (
            quote.within_radius ? (
              <p className="text-ink-soft">
                {formatKm(quote.distance_km)} dari apotek · ongkir <span className="font-semibold text-ink">{formatRupiah(quote.fee ?? 0)}</span>
              </p>
            ) : (
              <p className="font-medium text-accent-700">
                {formatKm(quote.distance_km)} dari apotek, di luar jangkauan antar {quote.radius_km} km. Alamat tetap bisa disimpan, tetapi
                pesanan ke alamat ini harus diambil di apotek.
              </p>
            )
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button type="submit" disabled={isSubmitting} className="btn btn-primary disabled:opacity-70">
          {isSubmitting && <Spinner className="size-4" />}
          Simpan alamat
        </button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Batal
          </button>
        )}
      </div>
    </form>
  )
}
