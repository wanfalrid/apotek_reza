import { Link } from 'react-router'
import { IconChat, IconShield, IconUpload } from '../components/Icons'
import { messages, useSiteInfo } from '../lib/siteInfo'

const STEPS = [
  {
    title: 'Foto resep dengan jelas',
    body: 'Satu foto per lembar, cahaya cukup. Pastikan nama pasien, nama dokter, tanggal, dan aturan pakai terbaca.',
  },
  {
    title: 'Diperiksa sesuai SOP',
    body: 'Apoteker atau tenaga teknis kefarmasian memeriksa keabsahan resep, dosis, dan kemungkinan interaksi obat.',
  },
  {
    title: 'Disetujui, lalu dibayar',
    body: 'Status resep tampil di halaman pesanan. Setelah disetujui, Anda membayar dan obat disiapkan. Bila ada yang perlu ditanyakan, kami hubungi Anda.',
  },
]

export function Prescription() {
  const { waLink } = useSiteInfo()
  return (
    <section
      id="resep"
      aria-labelledby="resep-title"
      className="relative flex min-h-[175vh] items-center py-[20vh]"
    >
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="panel max-w-[38rem] rounded-[2rem] p-6 sm:p-10" data-reveal>
          <p className="eyebrow">02 · Resep diverifikasi</p>
          <h2
            id="resep-title"
            className="mt-3 text-[clamp(1.9rem,3.4vw,2.9rem)] leading-[1.04] font-semibold tracking-[-0.03em]"
          >
            Unggah foto resep. Kami periksa dulu, baru kami siapkan.
          </h2>

          <ol className="mt-8 space-y-6">
            {STEPS.map((step, i) => (
              <li key={step.title} className="grid grid-cols-[2.25rem_1fr] gap-x-3">
                <span className="font-display text-[0.95rem] font-semibold text-primary tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className="text-[1.05rem] font-semibold tracking-[-0.01em]">{step.title}</h3>
                  <p className="mt-1 text-[0.95rem] leading-relaxed text-ink-soft">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-8 flex gap-3 rounded-2xl bg-accent-50 p-4 text-[0.9rem] leading-relaxed text-ink">
            <IconShield className="mt-0.5 size-5 shrink-0 text-accent-700" />
            <p>
              Siapkan resep asli saat obat diambil atau diantar. Obat golongan narkotika dan psikotropika
              tidak kami layani lewat pemesanan online. Untuk obat tersebut, silakan datang langsung ke
              apotek membawa resep asli.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-2.5">
            <Link to="/produk?kategori=obat-resep" className="btn btn-primary">
              <IconUpload className="size-[1.1rem]" />
              Pesan obat resep
            </Link>
            <a href={waLink(messages.prescription)} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
              <IconChat className="size-[1.1rem]" />
              Tanya lewat WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
