import { lazy, Suspense, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { AddToCartButton } from '../../components/shop/AddToCartButton'
import { GolonganBadge, PrescriptionBadge } from '../../components/shop/GolonganBadge'
import { PackageArt } from '../../components/shop/PackageArt'
import { ViewerBoundary } from '../../components/shop/ViewerBoundary'
import { PackageIllustration, ProductImage } from '../../components/shop/ProductImage'
import { packagingSpec } from '../../lib/packaging'
import { hasWebGL, isWeakDevice } from '../../lib/weakDevice'

// The 3D viewer (and the WebGL bundle) loads only here, after the page has rendered.
const PackageViewer = lazy(() => import('../../components/shop/PackageViewer'))
import { QuantityStepper } from '../../components/shop/QuantityStepper'
import { ShopLayout } from '../../components/shop/SiteHeader'
import { Alert } from '../../components/ui/Alert'
import { FullPageLoader } from '../../components/ui/Spinner'
import { errorMessage, isApiError } from '../../lib/api'
import { useMe } from '../../lib/auth'
import { formatRupiah } from '../../lib/format'
import { useProduct } from '../../lib/shop'

export default function ProductDetail() {
  const { slug } = useParams()
  const { data: product, isPending, isError, error } = useProduct(slug)
  // Same object while the product is unchanged, so the 3D model is not rebuilt on every render.
  const { slug: pSlug, name: pName, unit: pUnit, golongan: pGol, requires_prescription: pRx } = product ?? {}
  const spec = useMemo(
    () => (pSlug && pName !== undefined && pUnit !== undefined ? packagingSpec({ slug: pSlug, name: pName, unit: pUnit, golongan: pGol ?? null, requires_prescription: !!pRx }) : null),
    [pSlug, pName, pUnit, pGol, pRx],
  )
  const show3d = useMemo(() => !isWeakDevice() && hasWebGL(), [])
  const { data: user } = useMe()
  const [qty, setQty] = useState(1)

  if (isPending) return <ShopLayout><FullPageLoader /></ShopLayout>
  if (isError) {
    return (
      <ShopLayout>
        <Alert>{isApiError(error, 404) ? 'Produk tidak ditemukan atau sedang tidak dijual.' : errorMessage(error)}</Alert>
        <Link to="/produk" className="btn btn-ghost mt-6">
          Kembali ke katalog
        </Link>
      </ShopLayout>
    )
  }

  const sections = [
    { title: 'Kegunaan', body: product.description },
    { title: 'Aturan pakai', body: product.dosage },
    { title: 'Peringatan', body: product.warnings },
  ].filter((s) => s.body)

  return (
    <ShopLayout>
      <nav aria-label="Jejak" className="mb-6 text-[0.9rem] text-ink-mute">
        <Link to="/produk" className="hover:text-primary">
          Produk
        </Link>
        {product.category && (
          <>
            {' / '}
            <Link to={`/produk?kategori=${product.category.slug}`} className="hover:text-primary">
              {product.category.name}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
        <div className="lg:sticky lg:top-24 lg:self-start">
          {product.image_url ? (
            <ProductImage product={product} className="rounded-3xl" />
          ) : (
            <PackageIllustration product={product} className="rounded-3xl">
              {show3d && spec ? (
                <ViewerBoundary key={product.slug} fallback={<PackageArt spec={spec} name={product.name} className="size-full" decorative />}>
                  <Suspense fallback={<PackageArt spec={spec} name={product.name} className="size-full" decorative />}>
                    <PackageViewer spec={spec} name={product.name} />
                  </Suspense>
                </ViewerBoundary>
              ) : undefined}
            </PackageIllustration>
          )}
        </div>

        <div>
          <div className="flex flex-wrap items-center gap-3">
            {product.golongan && <GolonganBadge golongan={product.golongan} />}
            {product.requires_prescription && <PrescriptionBadge />}
          </div>
          <h1 className="mt-3 text-[clamp(1.8rem,3.4vw,2.6rem)] leading-[1.05] font-semibold tracking-[-0.03em]">{product.name}</h1>
          <p className="mt-2 text-ink-mute">{product.unit}</p>
          <p className="mt-5 font-display text-[2rem] font-semibold tracking-[-0.02em] tabular-nums">{formatRupiah(product.price)}</p>
          <p className="mt-1 text-[0.9rem] text-ink-soft">
            {product.in_stock ? `Stok tersedia: ${product.stock}` : 'Stok sedang habis. Tanyakan ke apotek untuk ketersediaan.'}
          </p>

          {product.requires_prescription && (
            <div className="mt-6">
              <Alert tone="info">
                Obat ini hanya diserahkan dengan resep dokter. Anda bisa memasukkannya ke keranjang, lalu unggah foto resep saat
                checkout. Pembayaran dibuka setelah apoteker menyetujui resep.
              </Alert>
            </div>
          )}

          {product.in_stock && (!user || user.role === 'customer') && (
            <div className="mt-7 flex flex-wrap items-start gap-3">
              {user && <QuantityStepper label="Jumlah" value={qty} max={Math.min(product.stock, 99)} onChange={setQty} />}
              <AddToCartButton product={product} quantity={qty} className="min-w-48 flex-1 sm:flex-none" />
            </div>
          )}

          {sections.length > 0 && (
            <dl className="mt-10 divide-y divide-line border-t border-line">
              {sections.map((s) => (
                <div key={s.title} className="py-5">
                  <dt className="font-semibold">{s.title}</dt>
                  <dd className="mt-1.5 leading-relaxed whitespace-pre-line text-ink-soft">{s.body}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-6 text-[0.85rem] leading-relaxed text-ink-mute">
            Informasi ini bukan pengganti nasihat dokter atau apoteker. Bila ragu, konsultasikan sebelum menggunakan obat.
          </p>
        </div>
      </div>
    </ShopLayout>
  )
}
