import { BufferGeometry, Float32BufferAttribute } from 'three'

/** The dashed store → home route on the map: two points, updated in place. */
export function makeRouteGeometry() {
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute([0, 0.02, 0, 0, 0.02, 0], 3))
  g.setAttribute('lineDistance', new Float32BufferAttribute([0, 0], 1))
  return g
}

/** Moves the home end to (x, z). Writes into the existing buffers (no new GPU buffers per frame). */
export function setRoute(g: BufferGeometry, x: number, z: number) {
  const pos = g.getAttribute('position') as Float32BufferAttribute
  pos.setXYZ(1, x, 0.02, z)
  pos.needsUpdate = true
  const dist = g.getAttribute('lineDistance') as Float32BufferAttribute
  dist.setX(1, Math.hypot(x, z))
  dist.needsUpdate = true
}
