import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'

/**
 * The canvas renders on demand. Anything that moves asks for frames with keepAlive(); once nothing
 * has asked for 2 seconds (no scroll, no pointer, no running animation) rendering stops, and the
 * browser pauses it entirely while the tab is hidden.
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

/** Mount once inside the Canvas. */
export function FrameDriver() {
  const inv = useThree((s) => s.invalidate)
  useEffect(() => {
    invalidate = inv
    keepAlive(4000)
    const wake = () => keepAlive()
    window.addEventListener('pointermove', wake, { passive: true })
    window.addEventListener('resize', wake)
    window.addEventListener('scroll', wake, { passive: true })
    document.addEventListener('visibilitychange', wake)
    return () => {
      invalidate = null
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('resize', wake)
      window.removeEventListener('scroll', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [inv])
  return null
}
