import { useEffect, useRef, useState } from 'react'
import { HudLabel } from '../components/landing/HudLayer'
import { interactState, scrollState } from '../lib/store'
import { keepAlive } from '../scene/frameloop'
import { readStation } from '../scene/stations'

const SHORT = ['Pilih produk', 'Checkout', 'Resep diperiksa, bayar', 'Ambil atau diantar']

const STEPS = [
  {
    title: 'Pilih produk, atau siapkan resep',
    body: 'Cari di katalog dan masukkan ke keranjang. Untuk obat resep, siapkan foto resep dokter.',
  },
  {
    title: 'Checkout: ambil atau antar',
    body: 'Pilih ambil di apotek, atau diantar staf kami ke alamat dalam radius 10 km. Ongkir langsung terlihat.',
  },
  {
    title: 'Resep diperiksa, lalu bayar',
    body: 'Bila ada obat resep, apoteker memeriksanya dulu. Setelah disetujui, Anda memilih cara bayar.',
  },
  {
    title: 'Ambil atau terima di rumah',
    body: 'Pesanan dikemas di apotek. Ambil dengan menunjukkan kode pesanan, atau ikuti status pengantarannya.',
  },
]

/** Which step is current (0..3), following the capsule; choosing a step overrides the scroll until it moves on. */
function useActiveStep() {
  const [step, setStep] = useState(0)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    let raf = 0
    let visible = false
    let chosenAt = 0
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !raf) raf = requestAnimationFrame(tick)
    })
    const tick = () => {
      raf = 0
      // Scrolling again hands control back to the scroll position.
      if (interactState.activeStation !== null && Math.abs(scrollState.target - chosenAt) > 0.12) interactState.activeStation = null
      const n = Math.round(readStation())
      setStep((s) => (s === n ? s : n))
      if (visible) raf = requestAnimationFrame(tick)
    }
    const choose = (e: Event) => (chosenAt = (e as CustomEvent<number>).detail)
    window.addEventListener('station-chosen', choose)
    if (ref.current) io.observe(ref.current)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
      window.removeEventListener('station-chosen', choose)
    }
  }, [])
  const choose = (i: number) => {
    interactState.activeStation = i
    window.dispatchEvent(new CustomEvent('station-chosen', { detail: scrollState.target }))
    keepAlive(1500)
  }
  return { step, choose, ref }
}

export function HowToOrder() {
  const { step, choose, ref } = useActiveStep()
  return (
    <section ref={ref} id="cara-pesan" aria-labelledby="cara-pesan-title" className="relative min-h-[200vh]">
      {SHORT.map((label, i) => (
        <HudLabel key={label} anchor={`station.${i}`} show={step === i} side={i === 3 ? 'left' : 'right'}>
          {i + 1}. {label}
        </HudLabel>
      ))}
      {/* Held on screen while the capsule travels the four stations. */}
      <div className="sticky top-0 flex min-h-[100svh] items-center py-24">
      <div className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="ml-auto max-w-[36rem]">
          <header data-reveal>
            <p className="eyebrow">04 · Cara pesan</p>
            <h2
              id="cara-pesan-title"
              className="mt-3 text-[clamp(2rem,3.8vw,3.25rem)] leading-[1.02] font-semibold tracking-[-0.03em]"
            >
              Empat langkah, dari katalog sampai ke tangan Anda.
            </h2>
          </header>

          <ol className="panel mt-9 divide-y divide-line rounded-[2rem] px-4 sm:px-6" data-reveal>
            {STEPS.map((s, i) => (
              <li key={s.title} data-step={i + 1} aria-current={step === i ? 'step' : undefined}>
                <button
                  type="button"
                  onClick={() => choose(i)}
                  className={`grid w-full grid-cols-[3rem_1fr] gap-x-2 rounded-2xl px-2 py-5 text-left transition-colors ${step === i ? 'bg-primary-50' : 'hover:bg-surface-2'}`}
                >
                  <span className={`font-display text-[1.6rem] leading-none font-semibold tracking-[-0.03em] tabular-nums ${step === i ? 'text-primary' : 'text-ink-mute'}`}>
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-[1.08rem] font-semibold tracking-[-0.01em] text-ink">{s.title}</span>
                    <span className="mt-1.5 block text-[0.95rem] leading-relaxed text-ink-soft">{s.body}</span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      </div>
      </div>
    </section>
  )
}
