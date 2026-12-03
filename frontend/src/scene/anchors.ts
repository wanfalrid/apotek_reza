import { Vector3, type Camera } from 'three'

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
