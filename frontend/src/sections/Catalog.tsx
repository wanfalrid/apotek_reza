import type { ComponentType, SVGProps } from 'react'
import { Link } from 'react-router'
import { IconArrow, IconCare, IconBaby, IconDevice, IconPrescription, IconTablet, IconVitamin } from '../components/Icons'

type Category = {
  title: string
  body: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  /** Category slug in the shop (/produk?kategori=…). */
  slug: string
  prescription?: boolean
}

const CATEGORIES: Category[] = [
  {
    title: 'Obat bebas & obat bebas terbatas',
    slug: 'obat-bebas',
    body: 'Obat berlogo lingkaran hijau dan biru untuk keluhan ringan: demam, batuk, pilek, maag, nyeri.',
    Icon: IconTablet,
  },
  {
    title: 'Obat resep',
    slug: 'obat-resep',
    body: 'Obat keras hanya diserahkan dengan resep dokter. Unggah foto resep, kami verifikasi lebih dulu.',
    Icon: IconPrescription,
    prescription: true,
  },
  {
    title: 'Vitamin & suplemen',
    slug: 'vitamin-suplemen',
    body: 'Multivitamin, vitamin C dan D, zat besi, serta suplemen harian untuk seisi rumah.',
    Icon: IconVitamin,
  },
  {
    title: 'Alat kesehatan',
    slug: 'alat-kesehatan',
    body: 'Termometer, tensimeter, alat cek gula darah, masker, kasa, plester, dan isi kotak P3K.',
    Icon: IconDevice,
  },
  {
    title: 'Personal care',
    slug: 'personal-care',
    body: 'Perawatan kulit, tabir surya, sabun, sampo, dan perawatan gigi serta mulut.',
    Icon: IconCare,
  },
  {
    title: 'Kebutuhan ibu & anak',
    slug: 'ibu-anak',
    body: 'Susu, popok, minyak telon, vitamin anak, dan perlengkapan merawat bayi.',
    Icon: IconBaby,
  },
]

export function Catalog() {
  return (
    <section id="katalog" aria-labelledby="katalog-title" className="relative py-[22vh]">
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
              Enam kategori yang biasa Anda cari di apotek. Harga dan stok di katalog mengikuti apotek, jadi
              yang Anda pesan memang tersedia.
            </p>
          </header>

          <ul className="mt-10 grid gap-3 sm:grid-cols-2">
            {CATEGORIES.map(({ title, body, Icon, slug, prescription }, i) => (
              <li
                key={title}
                data-reveal
                data-reveal-delay={(i % 2) * 0.08}
                className="panel group flex flex-col rounded-3xl p-5 sm:p-6"
              >
                <span className="grid size-11 place-items-center rounded-2xl bg-primary-100 text-primary">
                  <Icon className="size-6" />
                </span>
                <h3 className="mt-5 text-[1.15rem] leading-snug font-semibold tracking-[-0.015em]">{title}</h3>
                <p className="mt-2 flex-1 text-[0.94rem] leading-relaxed text-ink-soft">{body}</p>
                <Link
                  to={`/produk?kategori=${slug}`}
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
