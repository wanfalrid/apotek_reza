import { useRef, type KeyboardEvent } from 'react'
import { interactState } from '../../lib/store'
import { readAnchor, screenToGround } from '../../scene/anchors'
import { keepAlive } from '../../scene/frameloop'
import { MAP_Y, PIN_LIMIT } from '../../scene/mapConstants'
import { sceneState } from '../../scene/timeline'

function clampPin(x: number, z: number) {
  const d = Math.hypot(x, z)
  const k = d > PIN_LIMIT ? PIN_LIMIT / d : 1
  return { x: x * k, z: z * k }
}

type Move = (p: { x: number; z: number }) => void

/** Map units around the pin that count as grabbing it rather than tapping a new spot. */
const GRAB_RADIUS = 1.8
/** A press that moves less than this (px) before release is a tap. */
const TAP_SLOP = 6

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
  // A drag starts only on the pin itself; anywhere else a press is a tap (placed on release) or the
  // start of a scroll swipe, which must leave the pin alone.
  const press = useRef<{ x: number; y: number; dragging: boolean } | null>(null)
  // Grabbing the pin keeps the offset between finger and pin, so it does not jump
  // (the visible pin head stands above the map, the ray meets the map further back).
  const grab = useRef({ dx: 0, dz: 0 })
  const ready = () => sceneState.mapVis > 0.5
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 cursor-crosshair touch-pan-y"
      onPointerDown={(e) => {
        if (!ready()) return
        const hit = screenToGround(e.clientX, e.clientY, MAP_Y)
        const pin = interactState.homePin
        const onPin = !!hit && Math.hypot(hit.x - pin.x, hit.z - pin.z) < GRAB_RADIUS
        press.current = { x: e.clientX, y: e.clientY, dragging: onPin }
        if (onPin && hit) {
          grab.current = { dx: pin.x - hit.x, dz: pin.z - hit.z }
          e.currentTarget.setPointerCapture(e.pointerId)
        }
      }}
      onPointerMove={(e) => {
        if (!press.current?.dragging) return
        const hit = screenToGround(e.clientX, e.clientY, MAP_Y)
        if (hit) setPin(clampPin(hit.x + grab.current.dx, hit.z + grab.current.dz), onMove)
      }}
      onPointerUp={(e) => {
        const p = press.current
        press.current = null
        if (!p || p.dragging || !ready() || Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP) return
        const hit = screenToGround(e.clientX, e.clientY, MAP_Y)
        if (hit) setPin(clampPin(hit.x, hit.z), onMove)
      }}
      onPointerCancel={() => (press.current = null)}
    />
  )
}

/**
 * The map direction that looks like (sx, sy) on screen from where the camera is now, as a unit
 * vector; falls back to the map axes before the scene has rendered.
 */
function screenDirectionOnMap(sx: number, sy: number) {
  const p = readAnchor('map.home')
  const a = p && screenToGround(p.x, p.y, MAP_Y)
  const b = p && screenToGround(p.x + sx * 40, p.y + sy * 40, MAP_Y)
  if (a && b) {
    const len = Math.hypot(b.x - a.x, b.z - a.z)
    if (len > 1e-6) return { x: (b.x - a.x) / len, z: (b.z - a.z) / len }
  }
  return { x: sx, z: sy }
}

/** Chapter 4, keyboard: a slider that moves the home pin with the arrow keys (Shift for bigger steps). */
/** valueNow / valueMax: distance from the pharmacy in km (one decimal). */
export function PinControl({ label, valueText, valueNow, valueMax, onMove }: { label: string; valueText: string; valueNow: number; valueMax: number; onMove: Move }) {
  const onKey = (e: KeyboardEvent) => {
    const step = e.shiftKey ? 1 : 0.25
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!d) return
    e.preventDefault()
    const pin = interactState.homePin
    const dir = screenDirectionOnMap(d[0], d[1])
    setPin(clampPin(pin.x + dir.x * step, pin.z + dir.z * step), onMove)
  }

  return (
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuetext={valueText}
        aria-valuemin={0}
        aria-valuemax={valueMax}
        aria-valuenow={valueNow}
        onKeyDown={onKey}
        className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white/80 px-4 text-[0.85rem] font-medium text-ink ring-1 ring-line focus-visible:outline-2 focus-visible:outline-primary"
      >
        <span aria-hidden="true">← ↑ → ↓</span> Geser pin dengan tombol panah
      </div>
  )
}
