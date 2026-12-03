import { Link } from 'react-router'
import { ConsultDisclaimer } from '../components/consult/ConsultDisclaimer'
import { IconArrow, IconChat } from '../components/Icons'

const POINTS = [
  { title: 'Penggunaan, dosis, efek samping, interaksi', body: 'Pilih topik, lalu ceritakan pertanyaan Anda. Obat yang sedang diminum dan alergi membantu apoteker menjawab tepat.' },
  { title: 'Boleh melampirkan foto', body: 'Foto kemasan obat atau resep membantu apoteker memahami pertanyaan Anda.' },
  { title: 'Dijawab apoteker Apotek Reza', body: 'Percakapan hanya bisa dibaca Anda dan apoteker yang menjawab, dan tersimpan di akun Anda.' },
]

export function Consultation() {
  return (
    <section id="konsultasi" aria-labelledby="konsultasi-title" className="relative flex min-h-[150vh] items-center py-[18vh]">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="max-w-[34rem]">
          <header data-reveal>
            <p className="eyebrow">05 · Konsultasi</p>
            <h2 id="konsultasi-title" className="mt-3 text-[clamp(2rem,3.8vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.03em]">
              Ragu soal obat? <em className="font-serif font-normal tracking-[-0.01em] text-primary">Tanya apoteker.</em>
            </h2>
          </header>

          <ul className="panel mt-9 divide-y divide-line rounded-[2rem] px-6 sm:px-8" data-reveal>
            {POINTS.map((p) => (
              <li key={p.title} className="py-5">
                <h3 className="text-[1.05rem] font-semibold tracking-[-0.01em]">{p.title}</h3>
                <p className="mt-1.5 text-[0.95rem] leading-relaxed text-ink-soft">{p.body}</p>
              </li>
            ))}
          </ul>

          <div className="mt-6 flex flex-wrap gap-2.5" data-reveal>
            <Link to="/konsultasi" className="btn btn-primary">
              <IconChat className="size-4" />
              Tanya apoteker
              <IconArrow className="size-4" />
            </Link>
          </div>

          <div className="mt-6" data-reveal>
            <ConsultDisclaimer compact />
          </div>
        </div>
      </div>
    </section>
  )
}
