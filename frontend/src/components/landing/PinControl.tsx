import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { interactState } from '../../lib/store'
import { screenToGround } from '../../scene/anchors'
import { keepAlive } from '../../scene/frameloop'
import { MAP_Y, PIN_LIMIT } from '../../scene/stages/MapStage'

function clampPin(x: number, z: number) {
  const d = Math.hypot(x, z)
  const k = d > PIN_LIMIT ? PIN_LIMIT / d : 1
  return { x: x * k, z: z * k }
}

type Move = (p: { x: number; z: number }) => void

/** Map units around the pin that count as grabbing it rather than tapping a new spot. */
const GRAB_RADIUS = 1.8

function setPin(p: { x: number; z: number }, onMove: Move) {
  interactState.homePin = p
  onMove(p)
  keepAlive()
}

/**
 * Chapter 4, pointer: an area under the chapter's text that takes drags and taps on the map.
 * The canvas covers the viewport, so client coordinates map straight onto the map plane.
 * touch-pan-y keeps vertical swipes scrolling on phones; a tap places the pin there.
 */
export function PinDragArea({ onMove }: { onMove: Move }) {
  const dragging = useRef(false)
  // Grabbing the pin keeps the offset between finger and pin, so it does not jump
  // (the visible pin head stands above the map, the ray meets the map further back).
  const grab = useRef({ dx: 0, dz: 0 })
  const place = (e: PointerEvent, start = false) => {
    const hit = screenToGround(e.clientX, e.clientY, MAP_Y)
    if (!hit) return
    if (start) {
      const pin = interactState.homePin
      const near = Math.hypot(hit.x - pin.x, hit.z - pin.z) < GRAB_RADIUS
      grab.current = near ? { dx: pin.x - hit.x, dz: pin.z - hit.z } : { dx: 0, dz: 0 }
    }
    setPin(clampPin(hit.x + grab.current.dx, hit.z + grab.current.dz), onMove)
  }
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 cursor-crosshair touch-pan-y"
      onPointerDown={(e) => {
        dragging.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        place(e, true)
      }}
      onPointerMove={(e) => dragging.current && place(e)}
      onPointerUp={() => (dragging.current = false)}
      onPointerCancel={() => (dragging.current = false)}
    />
  )
}

/** Chapter 4, keyboard: a slider that moves the home pin with the arrow keys (Shift for bigger steps). */
export function PinControl({ label, valueText, onMove }: { label: string; valueText: string; onMove: Move }) {
  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 1 : 0.25
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (!d) return
    e.preventDefault()
    setPin(clampPin(interactState.homePin.x + d[0], interactState.homePin.z + d[1]), onMove)
  }

  return (
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuetext={valueText}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={0}
        onKeyDown={onKey}
        className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white/80 px-4 text-[0.85rem] font-medium text-ink ring-1 ring-line focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">← ↑ → ↓</span> Geser pin dengan tombol panah
      </div>
  )
}
