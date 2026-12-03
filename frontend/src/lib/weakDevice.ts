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
/** WebGL2 (three.js needs it), probed once per page load on a throwaway canvas that is released. */
export function hasWebGL(): boolean {
  if (webgl === null) {
    try {
      const ctx = document.createElement('canvas').getContext('webgl2')
      webgl = !!ctx
      ctx?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      webgl = false
    }
  }
  return webgl
}
