import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { HudLabel } from '../components/landing/HudLayer'
import { interactState } from '../lib/store'
import { keepAlive } from '../scene/frameloop'
import { RX_CHECKS, RX_STAMP_AT, SCAN_MS, rxScanProgress } from '../scene/rxScan'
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

/** Mirrors the 3D scan in text: how many checks are done (0..5) and whether the stamp is down. */
function useScanSteps() {
  const [done, setDone] = useState(0)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    let raf = 0
    let visible = false
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(tick)
    })
    const tick = () => {
      raf = 0
      const p = rxScanProgress()
      const n = RX_CHECKS.filter((c) => p >= c.at).length + (p >= RX_STAMP_AT ? 1 : 0)
      setDone((d) => (d === n ? d : n))
      if (visible) raf = requestAnimationFrame(tick)
    }
    if (ref.current) io.observe(ref.current)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [])
  return { done, ref }
}

export function Prescription() {
  const { waLink } = useSiteInfo()
  const { done, ref } = useScanSteps()
  // The scan also runs by itself when scrolled to; screen readers hear it only after "Pindai resep".
  const [announce, setAnnounce] = useState(false)
  const scan = () => {
    setAnnounce(true)
    interactState.scanAt = performance.now()
    keepAlive(SCAN_MS + 600)
  }
  return (
    <section
      ref={ref}
      id="resep"
      aria-labelledby="resep-title"
      className="relative flex min-h-[175vh] items-center py-[20vh]"
    >
      {RX_CHECKS.map((c, i) => (
        <HudLabel key={c.anchor} anchor={c.anchor} show={done > i} side={c.side}>
          ✓ {c.label}
        </HudLabel>
      ))}
      <HudLabel anchor="rx.stamp" show={done > RX_CHECKS.length} tone="accent" side="left">
        Disetujui apoteker
      </HudLabel>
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

          <div className="mt-8 rounded-2xl bg-surface-2 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[0.92rem] font-semibold">Yang diperiksa apoteker pada resep Anda</p>
              <button type="button" onClick={scan} className="btn btn-ghost min-h-9 px-4 text-[0.85rem]">
                Pindai resep
              </button>
            </div>
            <ul className="mt-3 grid gap-1.5 text-[0.9rem] sm:grid-cols-2">
              {RX_CHECKS.map((c, i) => (
                <li key={c.anchor} className={`flex items-center gap-2 transition-colors ${done > i ? 'text-ink' : 'text-ink-mute'}`}>
                  <span
                    aria-hidden="true"
                    className={`grid size-4 shrink-0 place-items-center rounded-full text-[0.6rem] text-white ${done > i ? 'bg-primary' : 'bg-line'}`}
                  >
                    ✓
                  </span>
                  {c.label}
                </li>
              ))}
            </ul>
            <p data-scan-status aria-live={announce ? 'polite' : 'off'} className="mt-3 text-[0.88rem] font-semibold text-accent-700">
              {done > RX_CHECKS.length ? 'Disetujui apoteker. Pesanan bisa dibayar.' : done > 0 ? `Memeriksa: ${RX_CHECKS[done - 1].label}` : ''}
            </p>
          </div>

          <div className="mt-6 flex gap-3 rounded-2xl bg-accent-50 p-4 text-[0.9rem] leading-relaxed text-ink">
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
