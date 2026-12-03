import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3 } from 'three'
import { LAST_CHAPTER, damp, layout, motion, scrollState } from '../lib/store'
import { buildSceneTimeline, sceneState as s } from './timeline'

const pos = new Vector3()
const toPivot = new Vector3()
const aheadDir = new Vector3()
const look = new Vector3()

/**
 * Runs first every frame: eases the chapter value toward the scroll target (inertia),
 * seeks the scene timeline, then places the camera.
 */
export function Director() {
  const timeline = useMemo(() => buildSceneTimeline(s), [])
  if (import.meta.env.DEV) (window as unknown as { __scroll: typeof scrollState }).__scroll = scrollState
  const { camera, size } = useThree()

  useFrame((_, dt) => {
    const delta = Math.min(dt, 1 / 20)
    scrollState.current += (scrollState.target - scrollState.current) * damp(motion.reduced ? 14 : 2.8, delta)
    if (Math.abs(scrollState.target - scrollState.current) < 1e-4) scrollState.current = scrollState.target
    timeline.progress(scrollState.current / LAST_CHAPTER)

    const aspect = size.width / size.height
    // Portrait screens: pull back so the capsule fits, and keep the subject centred.
    const distanceScale = aspect < 1 ? 1 + (1 - aspect) * 0.9 : 1
    const offsetScale = aspect < 1 ? 0 : Math.min(1, (aspect - 1) / 0.6)
    layout.portrait = aspect < 1
    layout.sideScale = offsetScale

    const r = s.camR * distanceScale
    const cp = Math.cos(s.camPhi)
    pos.set(r * Math.sin(s.camTheta) * cp, r * Math.sin(s.camPhi), r * Math.cos(s.camTheta) * cp)
    camera.position.copy(pos)

    toPivot.copy(pos).negate().normalize()
    aheadDir.set(-Math.sin(s.turn), 0, -Math.cos(s.turn))
    look.copy(toPivot).lerp(aheadDir, s.ahead).normalize().add(pos)
    camera.lookAt(look)
    camera.translateX(-s.offsetX * offsetScale)
    if (aspect < 1) camera.translateY(-s.lift * 1.45 * distanceScale * 0.7)
  })

  return null
}
