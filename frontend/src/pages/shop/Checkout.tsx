import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { EmptyState } from '../../components/AppShell'
import { AddressForm } from '../../components/shop/AddressForm'
import { PrescriptionPicker } from '../../components/shop/PrescriptionPicker'
import { ShopLayout } from '../../components/shop/SiteHeader'
import { Alert } from '../../components/ui/Alert'
import { FullPageLoader, Spinner } from '../../components/ui/Spinner'
import { errorMessage, isApiError } from '../../lib/api'
import { formatKm, formatRupiah } from '../../lib/format'
import { useAddresses, useCart, useCheckoutPreview, usePlaceOrder, useStore } from '../../lib/shop'

type Fulfillment = 'ambil' | 'antar'

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface-2 p-5 sm:p-7" aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="flex items-center gap-3 text-lg font-semibold">
        <span className="grid size-8 place-items-center rounded-full bg-primary text-[0.9rem] text-white tabular-nums">{n}</span>
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  )
}

export default function Checkout() {
  const navigate = useNavigate()
  const cart = useCart()
  const store = useStore()
  const addresses = useAddresses()
  const place = usePlaceOrder()

  const [fulfillment, setFulfillment] = useState<Fulfillment>('ambil')
  const [addressId, setAddressId] = useState<number | null>(null)
  const [addingAddress, setAddingAddress] = useState(false)
  const [prescriptionId, setPrescriptionId] = useState<number | null>(null)
  const [notes, setNotes] = useState('')

  // Preselect the default address when the list arrives.
  useEffect(() => {
    if (addressId === null && addresses.data?.length) {
      setAddressId((addresses.data.find((a) => a.is_default) ?? addresses.data[0]).id)
    }
  }, [addresses.data, addressId])

  const hasItems = (cart.data?.data.length ?? 0) > 0
  const preview = useCheckoutPreview({ fulfillment, address_id: fulfillment === 'antar' ? addressId : null }, hasItems)

  if (cart.isPending) return <ShopLayout><FullPageLoader /></ShopLayout>
  if (!hasItems) {
    return (
      <ShopLayout>
        <EmptyState title="Keranjang kosong">
          <Link to="/produk" className="font-semibold text-primary">
            Pilih produk dulu
          </Link>
        </EmptyState>
      </ShopLayout>
    )
  }

  const needsRx = cart.data!.meta.requires_prescription
  const p = preview.data
  const blockers = [
    fulfillment === 'antar' && !addressId ? 'Pilih atau tambahkan alamat pengantaran.' : null,
    needsRx && !prescriptionId ? 'Unggah atau pilih foto resep.' : null,
  ].filter(Boolean) as string[]
  const canPlace = !!p && p.issues.length === 0 && blockers.length === 0 && !place.isPending

  const submit = () =>
    place.mutate(
      { fulfillment, address_id: fulfillment === 'antar' ? addressId : null, prescription_id: needsRx ? prescriptionId : null, notes: notes.trim() || undefined },
      { onSuccess: (order) => navigate(`/pesanan/${order.code}`, { replace: true }) },
    )

  const serverFieldError = isApiError(place.error, 422) ? place.error.response?.data?.errors : undefined

  return (
    <ShopLayout>
      <h1 className="mb-8 text-[clamp(2rem,4vw,2.8rem)] leading-tight font-semibold tracking-[-0.03em]">Checkout</h1>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(19rem,1fr)] lg:gap-8">
        <div className="space-y-6">
          <Section n={1} title="Cara menerima pesanan">
            <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Cara menerima pesanan">
              {(
                [
                  ['ambil', 'Ambil di apotek', 'Kami kabari saat pesanan siap. Tanpa ongkir.'],
                  ['antar', 'Diantar staf apotek', `Dalam radius ${store.data?.delivery_radius_km ?? 10} km dari apotek.`],
                ] as const
              ).map(([value, title, body]) => (
                <label
                  key={value}
                  className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition-colors ${
                    fulfillment === value ? 'border-primary bg-primary-50' : 'border-line bg-white hover:border-primary/40'
                  }`}
                >
                  <input type="radio" name="fulfillment" className="mt-1 size-4 accent-primary" checked={fulfillment === value} onChange={() => setFulfillment(value)} />
                  <span>
                    <span className="block font-semibold">{title}</span>
                    <span className="text-[0.88rem] text-ink-soft">{body}</span>
                  </span>
                </label>
              ))}
            </div>

            {fulfillment === 'antar' && (
              <div className="mt-6">
                {addresses.isPending ? (
                  <p className="flex items-center gap-2 text-ink-soft">
                    <Spinner className="size-4 text-primary" /> Memuat alamat…
                  </p>
                ) : addingAddress || !addresses.data?.length ? (
                  <AddressForm
                    onSaved={(a) => {
                      setAddressId(a.id)
                      setAddingAddress(false)
                    }}
                    onCancel={addresses.data?.length ? () => setAddingAddress(false) : undefined}
                  />
                ) : (
                  <fieldset>
                    <legend className="text-[0.9rem] font-medium">Alamat pengantaran</legend>
                    <ul className="mt-2 space-y-2">
                      {addresses.data.map((a) => (
                        <li key={a.id}>
                          <label
                            className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition-colors ${
                              addressId === a.id ? 'border-primary bg-primary-50' : 'border-line bg-white hover:border-primary/40'
                            }`}
                          >
                            <input type="radio" name="address" className="mt-1 size-4 accent-primary" checked={addressId === a.id} onChange={() => setAddressId(a.id)} />
                            <span className="min-w-0">
                              <span className="block font-semibold">
                                {a.label} · {a.recipient_name}
                              </span>
                              <span className="block text-[0.9rem] text-ink-soft">{a.address_line}</span>
                              <span className={`mt-1 block text-[0.85rem] ${a.delivery.within_radius ? 'text-ink-mute' : 'font-medium text-accent-700'}`}>
                                {formatKm(a.delivery.distance_km)} dari apotek
                                {a.delivery.within_radius ? ` · ongkir ${formatRupiah(a.delivery.fee ?? 0)}` : ' · di luar jangkauan antar'}
                              </span>
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    <button type="button" className="btn btn-ghost mt-3" onClick={() => setAddingAddress(true)}>
                      + Alamat baru
                    </button>
                  </fieldset>
                )}
              </div>
            )}
          </Section>

          {needsRx && (
            <Section n={2} title="Resep dokter">
              <p className="mb-4 leading-relaxed text-ink-soft">
                Keranjang berisi obat resep. Apoteker memeriksa resep sesuai SOP sebelum obat disiapkan. Pembayaran dibuka setelah resep
                disetujui.
              </p>
              <PrescriptionPicker value={prescriptionId} onChange={setPrescriptionId} />
              {serverFieldError?.prescription_id && <p className="mt-3 text-[0.9rem] font-medium text-accent-700">{serverFieldError.prescription_id[0]}</p>}
            </Section>
          )}

          <Section n={needsRx ? 3 : 2} title="Catatan (opsional)">
            <label htmlFor="notes" className="sr-only">
              Catatan untuk apotek
            </label>
            <textarea
              id="notes"
              rows={3}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Misalnya: titip di pos satpam, atau pertanyaan untuk apoteker"
              className="block w-full rounded-xl border border-line bg-white px-3.5 py-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </Section>
        </div>

        <aside className="h-fit space-y-4 rounded-3xl bg-surface-2 p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-semibold">Ringkasan pesanan</h2>
          <ul className="space-y-2 text-[0.92rem]">
            {cart.data!.data.map((i) => (
              <li key={i.id} className="flex justify-between gap-3">
                <span className="min-w-0 text-ink-soft">
                  {i.quantity}× {i.product.name}
                </span>
                <span className="shrink-0 tabular-nums">{formatRupiah(i.line_total)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-line pt-4 text-[0.95rem]">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd className="tabular-nums">{p ? formatRupiah(p.subtotal) : '…'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">Ongkos kirim</dt>
              <dd className="tabular-nums">
                {fulfillment === 'ambil' ? 'Gratis' : p?.delivery?.within_radius ? formatRupiah(p.shipping_fee) : '–'}
              </dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold">
              <dt>Total</dt>
              <dd className="tabular-nums">{p ? formatRupiah(p.total) : '…'}</dd>
            </div>
          </dl>

          {p && p.issues.length > 0 && (
            <Alert>
              <ul className="list-disc space-y-1 pl-4">
                {p.issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            </Alert>
          )}
          {place.isError && <Alert>{errorMessage(place.error)}</Alert>}

          <button type="button" className="btn btn-primary w-full disabled:opacity-60" disabled={!canPlace} onClick={submit}>
            {place.isPending && <Spinner className="size-4" />}
            Buat pesanan
          </button>
          {blockers.length > 0 && <p className="text-[0.85rem] text-ink-soft">{blockers.join(' ')}</p>}
          <p className="text-[0.83rem] leading-relaxed text-ink-mute">
            {needsRx
              ? 'Pesanan ditahan sampai apoteker menyetujui resep. Setelah itu Anda memilih cara bayar.'
              : 'Setelah pesanan dibuat, Anda memilih cara bayar di halaman pesanan.'}
          </p>
        </aside>
      </div>
    </ShopLayout>
  )
}
