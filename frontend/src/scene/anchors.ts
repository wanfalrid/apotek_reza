import type { Camera, Vector3 } from 'three'

/**
 * Named 3D points that DOM labels (HUD) follow. Stages register a getter; the Director projects
 * every visible anchor to screen pixels once per rendered frame; <HudLabel> reads the result.
 *
 * Type-only three.js imports: the page sections read anchors and must not pull the lazy WebGL
 * bundle into the first paint. The scene plugs the ray caster in with setGroundPicker().
 */
type Getter = (out: Vector3) => Vector3 | null
export type ScreenPoint = { x: number; y: number; visible: boolean }

const getters = new Map<string, Getter>()
const screen = new Map<string, ScreenPoint>()

export function registerAnchor(id: string, world: Getter): () => void {
  getters.set(id, world)
  return () => {
    getters.delete(id)
    screen.delete(id)
  }
}

/** `scratch` is a reusable vector owned by the caller (the Director). */
export function projectAnchors(camera: Camera, w: number, h: number, scratch: Vector3) {
  for (const [id, get] of getters) {
    const p = get(scratch)
    let s = screen.get(id)
    if (!s) screen.set(id, (s = { x: 0, y: 0, visible: false }))
    if (!p) {
      s.visible = false
      continue
    }
    p.project(camera)
    s.x = (p.x * 0.5 + 0.5) * w
    s.y = (-p.y * 0.5 + 0.5) * h
    s.visible = p.z < 1 && p.x > -1.2 && p.x < 1.2 && p.y > -1.2 && p.y < 1.2
  }
  for (const fn of listeners) fn()
}

export function readAnchor(id: string): ScreenPoint | undefined {
  return screen.get(id)
}

/** Called after every projection (one rendered frame), so DOM labels update without their own loop. */
const listeners = new Set<() => void>()
export function onAnchorsProjected(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/* Screen → map plane, for dragging the home pin in chapter 4. */
type GroundPicker = (x: number, y: number, planeY: number) => { x: number; z: number } | null
let picker: GroundPicker | null = null
export function setGroundPicker(fn: GroundPicker | null) {
  picker = fn
}

/** Where a screen point (CSS px in the canvas) meets the horizontal plane y = planeY. */
export function screenToGround(x: number, y: number, planeY: number): { x: number; z: number } | null {
  return picker ? picker(x, y, planeY) : null
}
