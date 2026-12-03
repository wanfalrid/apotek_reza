import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { IconArrow } from '../components/Icons'
import { HudLabel } from '../components/landing/HudLayer'
import { CategoryIcon } from '../components/shop/CategoryIcon'
import { isPrescriptionCategory, orbitLayout, orbitSlugFor, type Orbit } from '../lib/landing/orbits'
import { interactState } from '../lib/store'
import { useCategories } from '../lib/shop'
import { keepAlive } from '../scene/frameloop'
import { setOrbits } from '../scene/orbitStore'

type Category = {
  title: string
  body: string
  /** Icon key of CategoryIcon. */
  icon: string
  /** Category slug in the shop (/produk?kategori=…). */
  slug: string
  prescription?: boolean
}

/** Fallback cards while categories load or if the API is unreachable. */
const CATEGORIES: Category[] = [
  {
    title: 'Obat bebas & obat bebas terbatas',
    slug: 'obat-bebas',
    body: 'Obat berlogo lingkaran hijau dan biru untuk keluhan ringan: demam, batuk, pilek, maag, nyeri.',
    icon: 'tablet',
  },
  {
    title: 'Obat resep',
    slug: 'obat-resep',
    body: 'Obat keras hanya diserahkan dengan resep dokter. Unggah foto resep, kami verifikasi lebih dulu.',
    icon: 'prescription',
    prescription: true,
  },
  {
    title: 'Vitamin & suplemen',
    slug: 'vitamin-suplemen',
    body: 'Multivitamin, vitamin C dan D, zat besi, serta suplemen harian untuk seisi rumah.',
    icon: 'vitamin',
  },
  {
    title: 'Alat kesehatan',
    slug: 'alat-kesehatan',
    body: 'Termometer, tensimeter, alat cek gula darah, masker, kasa, plester, dan isi kotak P3K.',
    icon: 'device',
  },
  {
    title: 'Personal care',
    slug: 'personal-care',
    body: 'Perawatan kulit, tabir surya, sabun, sampo, dan perawatan gigi serta mulut.',
    icon: 'care',
  },
  {
    title: 'Kebutuhan ibu & anak',
    slug: 'ibu-anak',
    body: 'Susu, popok, minyak telon, vitamin anak, dan perlengkapan merawat bayi.',
    icon: 'baby',
  },
]

/** Card copy for the known slugs when the admin left the description empty (and while loading). */
const FALLBACK = new Map(CATEGORIES.map((c) => [c.slug, c]))

type Card = { slug: string; title: string; body: string; icon: string | null; prescription: boolean; count: number | null; href: string }

function useCards(): { cards: Card[]; orbits: Orbit[] } {
  const { data } = useCategories()
  const orbits = useMemo(
    () => (data?.length ? orbitLayout(data.map((c) => ({ slug: c.slug, name: c.name, icon: c.icon, products_count: c.products_count }))) : []),
    [data],
  )
  const cards: Card[] = data?.length
    ? data.map((c) => ({
        slug: c.slug,
        title: c.name,
        body: c.description || FALLBACK.get(c.slug)?.body || '',
        icon: c.icon,
        prescription: isPrescriptionCategory(c),
        count: c.products_count ?? null,
        href: `/produk?kategori=${c.slug}`,
      }))
    : // Static cards while loading or when the API fails; with no active categories at all they
      // link to the whole catalogue instead of to empty categories.
      CATEGORIES.map((c) => ({
        slug: c.slug, title: c.title, body: c.body, icon: c.icon, prescription: !!c.prescription, count: null,
        href: data ? '/produk' : `/produk?kategori=${c.slug}`,
      }))

  // Share the layout with the 3D orbits (only once real categories arrived).
  useEffect(() => {
    if (orbits.length) setOrbits(orbits)
  }, [orbits])
  return { cards, orbits }
}

export function Catalog() {
  const { cards, orbits } = useCards()
  const [hot, setHot] = useState<string | null>(null)
  const point = (slug: string | null) => {
    interactState.hoverCategory = orbitSlugFor(slug, orbits)
    setHot(slug)
    keepAlive()
  }

  return (
    <section id="katalog" aria-labelledby="katalog-title" className="relative py-[22vh]">
      {orbits.map((o) => (
        <HudLabel key={o.slug} anchor={`orbit.${o.slug}`} show={hot === o.slug} tone={o.prescription ? 'accent' : 'primary'}>
          {o.prescription ? `${o.name} · Hanya dengan resep dokter` : o.count ? `${o.name} · ${o.count} produk` : o.name}
        </HudLabel>
      ))}
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="lg:max-w-[min(58%,46rem)]">
          <header data-reveal className="max-w-[34rem]">
            <p className="eyebrow">01 · Katalog</p>
            <h2
              id="katalog-title"
              className="mt-3 text-[clamp(2rem,3.8vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.03em]"
            >
              Isi rak apotek, sekarang bisa dipesan dari mana saja.
            </h2>
            <p className="mt-4 leading-relaxed text-ink-soft">
              Kategori yang biasa Anda cari di apotek. Harga dan stok di katalog mengikuti apotek, jadi yang Anda pesan
              memang tersedia. Arahkan kursor ke kategori untuk melihat orbitnya.
            </p>
          </header>

          <ul className="mt-10 grid gap-3 sm:grid-cols-2" onPointerLeave={() => point(null)}>
            {cards.map(({ title, body, icon, slug, prescription, href }, i) => (
              <li
                key={slug}
                data-reveal
                data-reveal-delay={(i % 2) * 0.08}
                onPointerEnter={() => point(slug)}
                onFocus={() => point(slug)}
                onBlur={() => point(null)}
                className={`panel group flex flex-col rounded-3xl p-5 transition-shadow sm:p-6 ${hot === slug ? 'ring-2 ring-primary/40' : ''}`}
              >
                <span className="grid size-11 place-items-center rounded-2xl bg-primary-100 text-primary">
                  <CategoryIcon icon={icon} className="size-6" />
                </span>
                <h3 className="mt-5 text-[1.15rem] leading-snug font-semibold tracking-[-0.015em]">{title}</h3>
                <p className="mt-2 flex-1 text-[0.94rem] leading-relaxed text-ink-soft">{body}</p>
                <Link
                  to={href}
                  className="mt-5 inline-flex min-h-11 items-center gap-1.5 self-start text-[0.9rem] font-semibold text-primary"
                >
                  {prescription ? 'Lihat obat resep' : 'Lihat produk'} <IconArrow className="size-4" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
