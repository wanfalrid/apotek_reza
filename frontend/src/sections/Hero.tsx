import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { HudLabel } from '../components/landing/HudLayer'
import { keepAlive } from '../scene/frameloop'
import { PULSE_MS } from '../scene/pulse'
import { IconArrow, IconUpload } from '../components/Icons'
import { useSiteInfo } from '../lib/siteInfo'
import { scrollToChapter } from '../lib/scroll'
import { clamp, dragState, interactState } from '../lib/store'

/** Opens the capsule for a moment (granules puff out, callouts appear) and closes it again. */
function useCapsulePulse() {
  const [open, setOpen] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const pulse = () => {
    interactState.openPulse = performance.now()
    keepAlive(PULSE_MS + 400)
    setOpen(true)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(false), PULSE_MS - 700)
  }
  return { open, pulse }
}

/**
 * Invisible zone over the capsule: horizontal drags rotate it, vertical swipes still scroll,
 * and a tap (or Enter / Space) opens it.
 */
function DragZone({ onOpen }: { onOpen: () => void }) {
  const last = useRef({ x: 0, y: 0, t: 0 })
  const start = useRef({ x: 0, y: 0 })

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragState.active = true
    dragState.vx = dragState.vy = 0
    last.current = { x: e.clientX, y: e.clientY, t: performance.now() }
    start.current = { x: e.clientX, y: e.clientY }
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragState.active) return
    const now = performance.now()
    const dt = Math.max(1, now - last.current.t) / 1000
    const dx = (e.clientX - last.current.x) * 0.006
    const dy = (e.clientY - last.current.y) * 0.004
    dragState.x += dx
    dragState.y = clamp(dragState.y + dy, -0.9, 0.9)
    dragState.vx = dx / dt
    dragState.vy = dy / dt
    last.current = { x: e.clientX, y: e.clientY, t: now }
  }
  const onUp = (e: PointerEvent<HTMLDivElement>) => {
    // A tap rather than a drag: open the capsule.
    if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < 6 && dragState.active) onOpen()
    dragState.active = false
    dragState.vx = clamp(dragState.vx, -8, 8)
    dragState.vy = clamp(dragState.vy, -4, 4)
  }

  return (
    <div
      className="absolute top-1/2 left-1/2 h-[62svh] w-[min(56vw,460px)] -translate-x-1/2 -translate-y-1/2 cursor-grab touch-pan-y active:cursor-grabbing"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={() => (dragState.active = false)}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onOpen()
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') dragState.vx = e.key === 'ArrowLeft' ? -4 : 4
      }}
      role="button"
      tabIndex={0}
      aria-label="Buka kapsul. Seret untuk memutar."
    />
  )
}

export function Hero() {
  const { site } = useSiteInfo()
  const { open, pulse } = useCapsulePulse()
  const go = (id: 'katalog' | 'resep') => (e: MouseEvent) => {
    e.preventDefault()
    scrollToChapter(id)
  }

  return (
    <section id="hero" aria-labelledby="hero-title" className="relative h-[100svh] min-h-[620px]">
      <DragZone onOpen={pulse} />
      {/* Phones and tablets: the hint block below is desktop-only, so the action sits under the capsule. */}
      <button
        type="button"
        onClick={pulse}
        className="btn btn-ghost absolute top-[50svh] left-1/2 z-10 min-h-9 -translate-x-1/2 px-4 text-[0.82rem] lg:hidden"
      >
        Buka kapsul
      </button>
      <HudLabel anchor="capsule.shell" show={open} side="right">
        Cangkang kapsul
      </HudLabel>
      <HudLabel anchor="capsule.fill" show={open} side="left" tone="accent">
        Isi: butiran obat
      </HudLabel>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-7xl items-end justify-between gap-10 px-5 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-8 sm:pb-12">
        <div className="pointer-events-auto max-w-[36rem]">
          <p className="eyebrow mb-4" data-hero>
            Apotek di {site.area.split(',').slice(0, 2).join(',')}
          </p>
          <h1
            id="hero-title"
            data-hero
            className="text-[clamp(2.35rem,5vw,4.4rem)] leading-[0.98] font-semibold tracking-[-0.035em] text-ink"
          >
            Apotek yang sudah Anda kenal, kini bisa{' '}
            <em className="font-serif font-normal tracking-[-0.01em] text-primary">dipesan dari rumah.</em>
          </h1>
          <p data-hero className="mt-5 max-w-[30rem] text-[1.02rem] leading-relaxed text-ink-soft sm:text-[1.08rem]">
            Pesan online, lalu ambil sendiri di apotek atau kami antar. Setiap resep diverifikasi tenaga
            kefarmasian sebelum obat disiapkan.
          </p>
          <div data-hero className="mt-7 flex flex-wrap gap-2.5">
            <a href="#katalog" onClick={go('katalog')} className="btn btn-primary">
              Lihat Katalog
              <IconArrow className="size-4" />
            </a>
            <a href="#resep" onClick={go('resep')} className="btn btn-ghost">
              <IconUpload className="size-4" />
              Unggah Resep
            </a>
          </div>
        </div>

        <div data-hero className="hidden max-w-[15rem] pb-1 text-right text-[0.82rem] leading-snug text-ink-mute lg:block">
          <p>
            Apoteker penanggung jawab
            <br />
            <span className="font-medium text-ink-soft">{site.pharmacist.name}</span>
          </p>
          <p className="mt-5 inline-flex items-center gap-2 text-ink-soft">
            <span className="inline-block h-px w-6 bg-current" aria-hidden="true" />
            Geser kapsul untuk memutarnya
          </p>
          <button type="button" onClick={pulse} className="btn btn-ghost pointer-events-auto mt-3 min-h-10 px-4 text-[0.85rem]">
            Buka kapsul
          </button>
        </div>
      </div>
    </section>
  )
}
