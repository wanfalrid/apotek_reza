import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ShopLayout } from '../../components/shop/SiteHeader'

export const EFFECTIVE_DATE = '3 Desember 2026'

/** Long-form legal text: readable measure, numbered sections, links between the two documents. */
export function LegalLayout({ title, intro, children }: { title: string; intro: ReactNode; children: ReactNode }) {
  return (
    <ShopLayout>
      <article className="mx-auto max-w-3xl pb-10">
        <p className="eyebrow">Apotek Reza</p>
        <h1 className="mt-2 text-[clamp(2rem,4vw,2.6rem)] leading-tight font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="mt-2 text-[0.92rem] text-ink-mute">Berlaku sejak {EFFECTIVE_DATE}</p>
        <div className="mt-6 text-[1.02rem] leading-relaxed text-ink-soft">{intro}</div>
        <div className="legal mt-10 space-y-9">{children}</div>
        <p className="mt-12 border-t border-line pt-6 text-[0.92rem] text-ink-mute">
          Lihat juga:{' '}
          <Link to="/syarat-layanan" className="font-semibold text-primary">
            Syarat Layanan
          </Link>{' '}
          ·{' '}
          <Link to="/kebijakan-privasi" className="font-semibold text-primary">
            Kebijakan Privasi
          </Link>
        </p>
      </article>
    </ShopLayout>
  )
}

export function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`pasal-${n}`}>
      <h2 id={`pasal-${n}`} className="text-[1.2rem] font-semibold text-ink">
        {n}. {title}
      </h2>
      <div className="mt-3 space-y-3 leading-relaxed text-ink-soft [&_li]:ml-5 [&_li]:list-disc [&_li]:pl-1 [&_strong]:text-ink [&_ul]:space-y-1.5">{children}</div>
    </section>
  )
}
