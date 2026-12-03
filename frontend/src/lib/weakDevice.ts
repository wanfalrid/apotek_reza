/**
 * Weak devices keep the static illustration instead of the 3D viewer. Unlike device.lowPower
 * (every phone), this only catches little memory or few CPU cores; unknown values count as capable.
 */
export function isWeakDevice(
  nav: { deviceMemory?: number; hardwareConcurrency?: number } = typeof navigator !== 'undefined' ? (navigator as never) : {},
): boolean {
  return (nav.deviceMemory ?? 8) < 4 || (nav.hardwareConcurrency ?? 8) < 4
}

let webgl: boolean | null = null
/** One probe per page load on a throwaway canvas. */
export function hasWebGL(): boolean {
  if (webgl === null) {
    try {
      const c = document.createElement('canvas')
      webgl = !!(c.getContext('webgl2') || c.getContext('webgl'))
    } catch {
      webgl = false
    }
  }
  return webgl
}
