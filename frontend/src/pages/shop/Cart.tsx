import { Link } from 'react-router'
import { EmptyState } from '../../components/AppShell'
import { GolonganMark, PrescriptionBadge } from '../../components/shop/GolonganBadge'
import { ProductImage } from '../../components/shop/ProductImage'
import { QuantityStepper } from '../../components/shop/QuantityStepper'
import { ShopLayout } from '../../components/shop/SiteHeader'
import { Alert } from '../../components/ui/Alert'
import { FullPageLoader } from '../../components/ui/Spinner'
import { errorMessage } from '../../lib/api'
import { formatRupiah } from '../../lib/format'
import { useCart, useRemoveCartItem, useUpdateCartItem } from '../../lib/shop'

export default function Cart() {
  const cart = useCart()
  const update = useUpdateCartItem()
  const remove = useRemoveCartItem()
  const busy = update.isPending || remove.isPending

  if (cart.isPending) return <ShopLayout><FullPageLoader /></ShopLayout>

  return (
    <ShopLayout>
      <h1 className="mb-8 text-[clamp(2rem,4vw,2.8rem)] leading-tight font-semibold tracking-[-0.03em]">Keranjang</h1>
      {cart.isError ? (
        <Alert>{errorMessage(cart.error)}</Alert>
      ) : cart.data.data.length === 0 ? (
        <EmptyState title="Keranjang masih kosong">
          <Link to="/produk" className="font-semibold text-primary underline-offset-4 hover:underline">
            Lihat katalog
          </Link>
        </EmptyState>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)]">
          <div>
            {(update.isError || remove.isError) && (
              <div className="mb-4">
                <Alert>{errorMessage(update.error ?? remove.error)}</Alert>
              </div>
            )}
            <ul className="divide-y divide-line rounded-3xl bg-surface-2 px-4 sm:px-6">
              {cart.data.data.map((item) => (
                <li key={item.id} className="grid grid-cols-[4.5rem_1fr] gap-4 py-5 sm:grid-cols-[5.5rem_1fr_auto]">
                  <Link to={`/produk/${item.product.slug}`}>
                    <ProductImage product={item.product} className="rounded-xl" caption="below" />
                  </Link>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.product.golongan && <GolonganMark golongan={item.product.golongan} className="size-4" />}
                      {item.product.requires_prescription && <PrescriptionBadge />}
                    </div>
                    <Link to={`/produk/${item.product.slug}`} className="mt-1 block font-semibold hover:text-primary">
                      {item.product.name}
                    </Link>
                    <p className="text-[0.85rem] text-ink-mute">
                      {item.product.unit} · {formatRupiah(item.product.price)}
                    </p>
                    <div className="mt-3 flex items-center gap-3 sm:hidden">
                      <QuantityStepper
                        label={`Jumlah ${item.product.name}`}
                        value={item.quantity}
                        max={Math.min(item.product.stock, 99)}
                        disabled={busy}
                        onChange={(quantity) => update.mutate({ id: item.id, quantity })}
                      />
                      <button type="button" className="min-h-11 text-[0.88rem] font-medium text-accent-700" onClick={() => remove.mutate(item.id)} disabled={busy}>
                        Hapus
                      </button>
                    </div>
                  </div>
                  <div className="hidden flex-col items-end gap-2 sm:flex">
                    <p className="font-semibold tabular-nums">{formatRupiah(item.line_total)}</p>
                    <QuantityStepper
                      label={`Jumlah ${item.product.name}`}
                      value={item.quantity}
                      max={Math.min(item.product.stock, 99)}
                      disabled={busy}
                      onChange={(quantity) => update.mutate({ id: item.id, quantity })}
                    />
                    <button type="button" className="min-h-9 text-[0.85rem] font-medium text-accent-700" onClick={() => remove.mutate(item.id)} disabled={busy}>
                      Hapus
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <aside className="h-fit rounded-3xl bg-surface-2 p-6 lg:sticky lg:top-24">
            <h2 className="text-lg font-semibold">Ringkasan</h2>
            <dl className="mt-4 space-y-2 text-[0.95rem]">
              <div className="flex justify-between">
                <dt className="text-ink-soft">{cart.data.meta.items_count} barang</dt>
                <dd className="font-semibold tabular-nums">{formatRupiah(cart.data.meta.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-ink-mute">
                <dt>Ongkos kirim</dt>
                <dd>Dihitung saat checkout</dd>
              </div>
            </dl>
            {cart.data.meta.requires_prescription && (
              <div className="mt-5">
                <Alert tone="info">Keranjang berisi obat resep. Siapkan foto resep untuk diunggah saat checkout.</Alert>
              </div>
            )}
            <Link to="/checkout" className="btn btn-primary mt-6 w-full">
              Lanjut ke checkout
            </Link>
          </aside>
        </div>
      )}
    </ShopLayout>
  )
}
