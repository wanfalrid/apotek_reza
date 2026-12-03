import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { readAnchor } from '../../scene/anchors'

/** Fixed layer above the canvas and below the page text, for labels that follow 3D points. */
export function HudLayer() {
  return <div id="hud-layer" className="pointer-events-none fixed inset-0 z-[5] overflow-hidden" aria-hidden="true" />
}

const TONE = { ink: 'bg-ink', primary: 'bg-primary', accent: 'bg-accent' } as const

/**
 * A callout pinned to a 3D anchor: dot on the object, short leader line, text tag.
 * Decorative copy only (aria-hidden): the same facts are in the chapter's DOM text.
 * Position is written straight to the element every animation frame, without React renders.
 */
export function HudLabel({
  anchor,
  show,
  tone = 'primary',
  side = 'right',
  children,
}: {
  anchor: string
  show: boolean
  tone?: keyof typeof TONE
  side?: 'left' | 'right'
  children: ReactNode
}) {
  const el = useRef<HTMLDivElement>(null)
  const host = typeof document !== 'undefined' ? document.getElementById('hud-layer') : null

  useEffect(() => {
    let raf = 0
    const tick = () => {
      const node = el.current
      const p = readAnchor(anchor)
      if (node) {
        const visible = show && !!p?.visible
        node.style.opacity = visible ? '1' : '0'
        if (p) node.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`
        node.dataset.visible = visible ? 'true' : 'false'
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [anchor, show])

  if (!host) return null
  return createPortal(
    <div ref={el} data-hud={anchor} className="absolute top-0 left-0 opacity-0 transition-opacity duration-300 will-change-transform">
      <span className={`absolute -top-1 -left-1 size-2 rounded-full ring-2 ring-white ${TONE[tone]}`} />
      <span className={`absolute top-0 h-px w-10 bg-ink/40 ${side === 'right' ? 'left-1' : 'right-1'}`} />
      <span
        className={`absolute -top-3.5 rounded-full bg-white/90 px-3 py-1 text-[0.78rem] font-semibold whitespace-nowrap text-ink shadow-[0_2px_10px_rgb(11_16_51/0.12)] backdrop-blur ${
          side === 'right' ? 'left-11' : 'right-11'
        }`}
      >
        {children}
      </span>
    </div>,
    host,
  )
}
