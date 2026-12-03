import type { Orbit } from '../lib/landing/orbits'

/** The category orbits, set by the Katalog section once categories load and read by the scene. */
export const orbitStore: { orbits: Orbit[] } = { orbits: [] }
const listeners = new Set<() => void>()

export function setOrbits(orbits: Orbit[]) {
  orbitStore.orbits = orbits
  listeners.forEach((fn) => fn())
}

export function subscribeOrbits(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** World-space scale of the layout radii (lib/landing/orbits gives 1.6, 2.02, …). */
export const ORBIT_SCALE = 0.72

/** Brand-palette colours per orbit; the prescription orbit always uses the red accent. */
export const ORBIT_COLORS = ['#00019c', '#3d4fe0', '#7f8cf0', '#0a14c4', '#5f6788', '#9aa1c8', '#1f2bd6', '#3d4566']
export const ORBIT_RX_COLOR = '#c10000'
