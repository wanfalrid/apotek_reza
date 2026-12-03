import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { keepAlive, setInvalidate } from './frameloop'

/** Mount once inside the Canvas: connects keepAlive() to R3F and wakes the loop on input. */
export function FrameDriver() {
  const inv = useThree((s) => s.invalidate)
  useEffect(() => {
    setInvalidate(inv)
    keepAlive(4000)
    const wake = () => keepAlive()
    window.addEventListener('pointermove', wake, { passive: true })
    window.addEventListener('keydown', wake)
    window.addEventListener('resize', wake)
    window.addEventListener('scroll', wake, { passive: true })
    document.addEventListener('visibilitychange', wake)
    return () => {
      setInvalidate(null)
      window.removeEventListener('pointermove', wake)
      window.removeEventListener('keydown', wake)
      window.removeEventListener('resize', wake)
      window.removeEventListener('scroll', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [inv])
  return null
}
