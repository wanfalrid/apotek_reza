import { IconArrow, IconRoute, IconStore } from '../components/Icons'
import { messages, useSiteInfo } from '../lib/siteInfo'

export function Services() {
  const { site, waLink } = useSiteInfo()
  return (
    <section id="layanan" aria-labelledby="layanan-title" className="relative flex min-h-[150vh] items-center py-[18vh]">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="max-w-[34rem]">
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
