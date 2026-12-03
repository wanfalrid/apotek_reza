import { useState } from 'react'
import { Link } from 'react-router'
import { IconArrow, IconRoute, IconStore } from '../components/Icons'
import { HudLabel } from '../components/landing/HudLayer'
import { PinControl, PinDragArea } from '../components/landing/PinControl'
import { pinDistanceKm, shippingEstimate } from '../lib/landing/delivery'
import { formatRupiah } from '../lib/format'
import { useStore } from '../lib/shop'
import { interactState } from '../lib/store'
import { MAP_RING, PIN_LIMIT } from '../scene/mapConstants'
import { site as siteConfig } from '../config/site'
import { messages, useSiteInfo } from '../lib/siteInfo'

/** Distance and fee for the schematic home pin, with the store's real settings (fallback: 10 km, Rp5.000 + Rp1.500/km). */
function usePinEstimate() {
  const { data } = useStore()
  const settings = {
    radiusKm: data?.delivery_radius_km ?? siteConfig.deliveryRadiusKm,
    flat: data?.shipping_flat ?? 5000,
    perKm: data?.shipping_per_km ?? 1500,
  }
  const [pin, setPin] = useState(interactState.homePin)
  const km = pinDistanceKm(pin, settings.radiusKm / MAP_RING)
  const est = shippingEstimate(km, settings)
  const kmText = km.toLocaleString('id-ID', { maximumFractionDigits: 1 })
  // Without /api/store the fee comes from fallback settings: say it is only an estimate.
  const feeLabel = data ? 'ongkir' : 'estimasi ongkir'
  const text = est.within ? `± ${kmText} km dari apotek · ${feeLabel} ${formatRupiah(est.fee!)}` : `± ${kmText} km · Di luar jangkauan antar ${settings.radiusKm} km`
  return { text, setPin, est, km: Math.round(km * 10) / 10, maxKm: Math.round(PIN_LIMIT * (settings.radiusKm / MAP_RING) * 10) / 10 }
}

export function Services() {
  const { site, waLink } = useSiteInfo()
  const { text, setPin, est, km, maxKm } = usePinEstimate()
  return (
    <section id="layanan" aria-labelledby="layanan-title" className="relative flex min-h-[150vh] items-center py-[18vh]">
      <HudLabel anchor="map.home" show tone="primary">
        {text}
      </HudLabel>
      <HudLabel anchor="map.store" show tone="accent" side="left">
        Apotek Reza
      </HudLabel>
      <PinDragArea onMove={setPin} />
      {/* Empty parts of the layout let the pointer through to the map; the copy stays clickable. */}
      <div className="pointer-events-none mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="pointer-events-auto max-w-[34rem]">
          <header data-reveal>
            <p className="eyebrow">03 · Ambil atau kirim</p>
            <h2
              id="layanan-title"
              className="mt-3 text-[clamp(2rem,3.8vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.03em]"
            >
              Ambil sendiri, atau kami antar sampai {site.deliveryRadiusKm} km.
            </h2>
          </header>

          <div data-reveal className="mt-8 flex items-end gap-4 max-sm:panel max-sm:rounded-3xl max-sm:p-5">
            <p className="font-display text-[clamp(4.5rem,9vw,7.5rem)] leading-[0.8] font-semibold tracking-[-0.05em] text-primary">
              {site.deliveryRadiusKm}
              <span className="ml-1 text-[0.32em] tracking-[-0.02em]">km</span>
            </p>
            <p className="max-w-[12rem] pb-1 text-[0.9rem] leading-snug text-ink-soft">
              radius antar, dihitung dari apotek di Sindangkasih
            </p>
          </div>

          <ul className="mt-10 grid gap-3 sm:grid-cols-2">
            <li data-reveal className="panel rounded-3xl p-6">
              <IconStore className="size-6 text-primary" />
              <h3 className="mt-4 text-[1.1rem] font-semibold tracking-[-0.01em]">Ambil di apotek</h3>
              <p className="mt-2 text-[0.94rem] leading-relaxed text-ink-soft">
                Pesan dulu, datang setelah kami kabari pesanan siap. Tinggal ambil di kasir, tanpa menunggu obat
                disiapkan.
              </p>
            </li>
            <li data-reveal data-reveal-delay="0.08" className="panel rounded-3xl p-6">
              <IconRoute className="size-6 text-primary" />
              <h3 className="mt-4 text-[1.1rem] font-semibold tracking-[-0.01em]">Diantar ke rumah</h3>
              <p className="mt-2 text-[0.94rem] leading-relaxed text-ink-soft">
                Untuk alamat dalam radius {site.deliveryRadiusKm} km. Ongkos kirim dihitung dari jarak dan
                tampil di checkout, sebelum Anda membayar.
              </p>
            </li>
          </ul>

          <div data-reveal className="panel mt-6 rounded-3xl p-5">
            <p className="text-[0.92rem] font-semibold">Coba geser pin rumah di peta</p>
            <p aria-live="polite" className={`mt-1 text-[1.05rem] font-semibold tabular-nums ${est.within ? 'text-primary' : 'text-accent-700'}`}>
              {text}
            </p>
            <p className="mt-1 text-[0.82rem] text-ink-mute">Ilustrasi. Jarak sebenarnya dihitung dari titik peta saat checkout.</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <PinControl label="Posisi pin rumah di peta" valueText={text} valueNow={km} valueMax={maxKm} onMove={setPin} />
              <Link to="/produk" className="btn btn-primary min-h-10 px-4 text-[0.85rem]">
                Pesan sekarang <IconArrow className="size-4" />
              </Link>
            </div>
          </div>

          <a
            data-reveal
            href={waLink(messages.delivery)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex min-h-11 items-center gap-1.5 text-[0.95rem] font-semibold text-primary"
          >
            Cek apakah alamat Anda terjangkau <IconArrow className="size-4" />
          </a>
        </div>
      </div>
    </section>
  )
}
