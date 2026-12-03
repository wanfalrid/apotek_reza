import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { onAnchorsProjected, readAnchor } from '../../scene/anchors'

/* The layer element, shared with the labels through a tiny store so they render once it exists
   (it mounts in the same commit as the sections, so a lookup during render would miss it). */
let host: HTMLElement | null = null
const subscribers = new Set<() => void>()
const setHost = (el: HTMLElement | null) => {
  host = el
  subscribers.forEach((fn) => fn())
}
const subscribe = (fn: () => void) => {
  subscribers.add(fn)
  return () => subscribers.delete(fn)
}

/** Fixed layer above the canvas and below the page text, for labels that follow 3D points. */
export function HudLayer() {
  return <div ref={setHost} id="hud-layer" className="pointer-events-none fixed inset-0 z-[5] overflow-hidden" aria-hidden="true" />
}

const TONE = { ink: 'bg-ink', primary: 'bg-primary', accent: 'bg-accent' } as const

/**
 * A callout pinned to a 3D anchor: dot on the object, short leader line, text tag.
 * Decorative copy only (aria-hidden): the same facts are in the chapter's DOM text.
 * Updated after each rendered 3D frame (no loop of its own), and only what changed is written.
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
  const layer = useSyncExternalStore(subscribe, () => host, () => null)

  useEffect(() => {
    let last = { visible: '', transform: '' }
    const update = () => {
      const node = el.current
      if (!node) return
      const p = readAnchor(anchor)
      const visible = show && !!p?.visible ? 'true' : 'false'
      const transform = p ? `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)` : last.transform
      if (visible !== last.visible) {
        node.style.opacity = visible === 'true' ? '1' : '0'
        node.dataset.visible = visible
      }
      if (transform !== last.transform) node.style.transform = transform
      last = { visible, transform }
    }
    update()
    return onAnchorsProjected(update)
  }, [anchor, show, layer])

  if (!layer) return null
  return createPortal(
    <div ref={el} data-hud={anchor} data-visible="false" className="absolute top-0 left-0 opacity-0 transition-opacity duration-300 will-change-transform">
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
    layer,
  )
}
