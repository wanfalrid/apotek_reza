import { Plane, Raycaster, Vector2, Vector3, type Camera } from 'three'

/**
 * Named 3D points that DOM labels (HUD) follow. Stages register a getter; the Director projects
 * every visible anchor to screen pixels once per rendered frame; <HudLabel> reads the result.
 */
type Getter = (out: Vector3) => Vector3 | null
export type ScreenPoint = { x: number; y: number; visible: boolean }

const getters = new Map<string, Getter>()
const screen = new Map<string, ScreenPoint>()
const v = new Vector3()

export function registerAnchor(id: string, world: Getter): () => void {
  getters.set(id, world)
  return () => {
    getters.delete(id)
    screen.delete(id)
  }
}

export function projectAnchors(camera: Camera, w: number, h: number) {
  for (const [id, get] of getters) {
    const p = get(v)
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
}

export function readAnchor(id: string): ScreenPoint | undefined {
  return screen.get(id)
}

/* Screen → map plane, for dragging the home pin in chapter 4. */
let activeCamera: Camera | null = null
let viewport = { w: 1, h: 1 }
const raycaster = new Raycaster()
const ndc = new Vector2()
const ground = new Plane(new Vector3(0, 1, 0), 0)
const hit = new Vector3()

/** Called by the Director every frame with the camera used to render. */
export function setActiveCamera(camera: Camera, w: number, h: number) {
  activeCamera = camera
  viewport = { w, h }
}

/** Where a screen point (CSS px in the canvas) meets the horizontal plane y = planeY. */
export function screenToGround(x: number, y: number, planeY: number): { x: number; z: number } | null {
  if (!activeCamera) return null
  ndc.set((x / viewport.w) * 2 - 1, -(y / viewport.h) * 2 + 1)
  raycaster.setFromCamera(ndc, activeCamera)
  ground.constant = -planeY
  return raycaster.ray.intersectPlane(ground, hit) ? { x: hit.x, z: hit.z } : null
}
