/**
 * The canvas renders on demand. Anything that moves asks for frames with keepAlive(); once nothing
 * has asked for 2 seconds (no scroll, no pointer, no running animation) rendering stops, and the
 * browser pauses it entirely while the tab is hidden.
 *
 * No three.js / R3F imports here: the page sections use keepAlive() and must not pull the lazy
 * WebGL bundle into the first paint. <FrameDriver> (FrameDriver.tsx) plugs the canvas in.
 */
let invalidate: (() => void) | null = null
let aliveUntil = 0
let raf = 0

function pump() {
  raf = 0
  if (!invalidate || performance.now() > aliveUntil) return
  invalidate()
  raf = requestAnimationFrame(pump)
}

export function keepAlive(ms = 2000) {
  aliveUntil = Math.max(aliveUntil, performance.now() + ms)
  if (!raf) raf = requestAnimationFrame(pump)
}

/** Whether the canvas is currently being asked for frames. */
export function isAwake() {
  return performance.now() <= aliveUntil
}

export function setInvalidate(fn: (() => void) | null) {
  invalidate = fn
}
