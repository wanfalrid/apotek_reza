import { Link } from 'react-router'
import { IconChat, IconClock, IconPin, Logo } from '../components/Icons'
import { openStatus } from '../lib/landing/hours'
import { useStore } from '../lib/shop'
import { messages, useSiteInfo } from '../lib/siteInfo'

/** "Buka sekarang · sampai 21.00" / "Tutup · buka besok pukul 08.00"; nothing until the hours are confirmed. */
function OpenNow() {
  const { data } = useStore()
  if (!data?.opening_hours_confirmed) return null
  const st = openStatus(data.opening_hours, true, new Date())
  if (st.state === 'unknown') return null
  const open = st.state === 'open'
  return (
    <p data-open-status className="mt-3 inline-flex items-center gap-2 text-[0.95rem] font-medium">
      <span aria-hidden className={`size-2 rounded-full ${open ? 'bg-emerald-600' : 'bg-ink-mute'}`} />
      {open ? `Buka sekarang · sampai pukul ${st.closesAt}` : `Tutup${st.nextOpening ? ` · buka ${st.nextOpening}` : ''}`}
    </p>
  )
}

export function Visit() {
  const { site, waLink, mapsLink } = useSiteInfo()
  const address = site.address

  return (
    <section id="kunjungi" aria-labelledby="kunjungi-title" className="relative flex min-h-[115vh] items-center pt-[18vh] pb-[14vh]">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-[52rem] text-center">
          <p className="eyebrow" data-reveal>
            06 · Kunjungi
          </p>
          <h2
            id="kunjungi-title"
            data-reveal
            className="mt-4 text-[clamp(2.3rem,5.4vw,4.6rem)] leading-[0.98] font-semibold tracking-[-0.04em]"
          >
            Mampir ke apotek, atau{' '}
            <em className="font-serif font-normal tracking-[-0.01em] text-primary">pesan dari rumah.</em>
          </h2>
          <div data-reveal className="mt-9 flex flex-wrap justify-center gap-2.5">
            <a href={waLink(messages.general)} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
              <IconChat className="size-[1.1rem]" />
              Pesan via WhatsApp
            </a>
            <a href={mapsLink()} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
              <IconPin className="size-[1.1rem]" />
              Buka di Google Maps
            </a>
          </div>
        </div>

        <dl
          data-reveal
          className="panel mx-auto mt-14 grid max-w-[52rem] gap-6 rounded-[2rem] p-6 text-left sm:grid-cols-2 sm:p-8"
        >
          <div className="flex gap-3">
            <IconPin className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <dt className="text-[0.8rem] font-semibold tracking-[0.08em] text-ink-mute uppercase">Alamat</dt>
              <dd className="mt-1 leading-relaxed">
                {site.name}
                <br />
                {address}
              </dd>
            </div>
          </div>
          <div className="flex gap-3">
            <IconClock className="mt-0.5 size-5 shrink-0 text-primary" />
            <div>
              <dt className="text-[0.8rem] font-semibold tracking-[0.08em] text-ink-mute uppercase">
                {site.openingHours.length ? 'Jam buka' : 'Apoteker'}
              </dt>
              {site.openingHours.length ? (
                <>
                  {site.openingHours.map((h) => (
                    <dd key={h.days} className="mt-1 leading-relaxed">
                      {h.days}: <span className="tabular-nums">{h.hours}</span>
                    </dd>
                  ))}
                  <dd>
                    <OpenNow />
                  </dd>
                </>
              ) : (
                <dd className="mt-1 leading-relaxed">
                  {site.pharmacist.name}
                  <br />
                  <span className="text-ink-soft">{site.pharmacist.role}</span>
                </dd>
              )}
            </div>
          </div>
        </dl>
      </div>
    </section>
  )
}

export function Footer() {
  const { site, waLink, mapsLink } = useSiteInfo()
  const year = new Date().getFullYear()
  const { sia, sipa } = site.licenses

  return (
    <footer className="relative bg-ink-deep text-on-dark">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <Logo className="text-white" />
          <p className="mt-4 max-w-[24rem] text-[0.92rem] leading-relaxed text-on-dark">
            Apotek di {site.area}. Pesanan online disiapkan dari stok apotek yang sama, oleh tim yang sama.
          </p>
        </div>

        <div className="text-[0.92rem] leading-relaxed">
          <p className="font-semibold text-white">Apoteker penanggung jawab</p>
          <p className="mt-2 text-on-dark">{site.pharmacist.name}</p>
          {(sia || sipa) && (
            <dl className="mt-4 space-y-1 text-[0.85rem] text-on-dark">
              {sipa && (
                <div>
                  <dt className="inline">SIPA: </dt>
                  <dd className="inline tabular-nums">{sipa}</dd>
                </div>
              )}
              {sia && (
                <div>
                  <dt className="inline">SIA: </dt>
                  <dd className="inline tabular-nums">{sia}</dd>
                </div>
              )}
            </dl>
          )}
        </div>

        <div className="text-[0.92rem] leading-relaxed">
          <p className="font-semibold text-white">Kontak</p>
          <ul className="mt-2 space-y-1">
            <li>
              <a className="text-on-dark underline-offset-4 hover:text-white hover:underline" href={waLink(messages.general)} target="_blank" rel="noopener noreferrer">
                WhatsApp{site.whatsapp ? ` +${site.whatsapp}` : ''}
              </a>
            </li>
            <li>
              <a className="text-on-dark underline-offset-4 hover:text-white hover:underline" href={mapsLink()} target="_blank" rel="noopener noreferrer">
                Petunjuk arah
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-5 py-6 text-[0.8rem] text-on-dark-mute sm:flex-row sm:justify-between sm:px-8">
          <p>
            © {year} {site.name}. Semua hak dilindungi. ·{' '}
            <Link to="/kebijakan-privasi" className="underline-offset-4 hover:text-white hover:underline">
              Kebijakan Privasi
            </Link>{' '}
            ·{' '}
            <Link to="/syarat-layanan" className="underline-offset-4 hover:text-white hover:underline">
              Syarat Layanan
            </Link>
          </p>
          <p>Informasi di situs ini tidak menggantikan konsultasi dengan dokter atau apoteker.</p>
        </div>
      </div>
    </footer>
  )
}
