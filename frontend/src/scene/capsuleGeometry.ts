import { BufferGeometry, LatheGeometry, RingGeometry, Vector2 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Dimensions of one capsule half, in world units. */
export type ShellSpec = {
  radius: number
  /** Straight part from the open rim to where the dome starts. */
  length: number
  /** Wall thickness. */
  wall: number
}

export const CAP: ShellSpec = { radius: 0.56, length: 1.4, wall: 0.02 }
export const BODY: ShellSpec = { radius: 0.535, length: 1.5, wall: 0.02 }

/** Rest offsets (local Y of the open rim) so the closed capsule is centred and the body sits inside the cap. */
export const CAP_REST_Y = -0.25
export const BODY_REST_Y = 0.32

const ARC_STEPS = 28
const RADIAL_SEGMENTS = 112

/**
 * A hollow half-capsule: open rim at y = 0, dome toward +y.
 * LatheGeometry derives normals from the profile direction (dy, -dx): the outer surface is traced
 * upward so it faces out, the inner surface downward so it faces into the cavity.
 */
export function createShell({ radius: R, length: L, wall }: ShellSpec) {
  const outerProfile: Vector2[] = [new Vector2(R, 0)]
  for (let i = 0; i <= ARC_STEPS; i++) {
    const a = (i / ARC_STEPS) * (Math.PI / 2)
    outerProfile.push(new Vector2(Math.max(R * Math.cos(a), 1e-4), L + R * Math.sin(a)))
  }

  const r = R - wall
  const innerProfile: Vector2[] = []
  for (let i = ARC_STEPS; i >= 0; i--) {
    const a = (i / ARC_STEPS) * (Math.PI / 2)
    innerProfile.push(new Vector2(Math.max(r * Math.cos(a), 1e-4), L + r * Math.sin(a)))
  }
  innerProfile.push(new Vector2(r, 0))

  const outer = new LatheGeometry(outerProfile, RADIAL_SEGMENTS)
  const inner = new LatheGeometry(innerProfile, RADIAL_SEGMENTS)
  const rim = new RingGeometry(r, R, RADIAL_SEGMENTS, 1)
  rim.rotateX(Math.PI / 2) // face -Y, out of the opening

  const innerAndRim = mergeGeometries([inner, rim]) as BufferGeometry
  inner.dispose()
  rim.dispose()
  return { outer, inner: innerAndRim }
}
