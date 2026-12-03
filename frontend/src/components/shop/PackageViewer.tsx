import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import type { Group } from 'three'
import type { PackagingSpec } from '../../lib/packaging'
import { buildPackage } from '../../scene/packaging3d'

const STEP = Math.PI / 12 // arrow keys: 15°
const AUTO_SPEED = 0.25 // rad/s
const START_YAW = -0.45

type Shared = {
  yaw: number
  /** Auto-rotation: not a prescription product, no reduced motion, not touched yet, on screen. */
  auto: () => boolean
  invalidate: (() => void) | null
}

function Model({ spec, name, shared, wrapper }: { spec: PackagingSpec; name: string; shared: Shared; wrapper: React.RefObject<HTMLDivElement | null> }) {
  const [pkg, setPkg] = useState<ReturnType<typeof buildPackage> | null>(null)
  useEffect(() => {
    const p = buildPackage(spec, name)
    setPkg(p)
    return () => p.dispose()
  }, [spec, name])
  // Always the current canvas's invalidate (onCreated runs only once per canvas).
  shared.invalidate = useThree((s) => s.invalidate)
  const group = useRef<Group>(null)
  useFrame((state, dt) => {
    if (shared.auto()) {
      shared.yaw += AUTO_SPEED * Math.min(dt, 1 / 20)
      state.invalidate()
    }
    if (group.current) group.current.rotation.y = shared.yaw
    const deg = String(Math.round((shared.yaw * 180) / Math.PI))
    const el = wrapper.current
    if (el && el.dataset.yaw !== deg) {
      el.dataset.yaw = deg
      const turn = String((((Number(deg) % 360) + 360) % 360))
      el.setAttribute('aria-valuenow', turn)
      el.setAttribute('aria-valuetext', `Diputar ${turn}°`)
    }
  })
  return (
    <group ref={group} rotation-x={0.12}>
      {pkg && <primitive object={pkg.group} />}
    </group>
  )
}

/** Product page: the packaging illustration in 3D; drag or use the arrow keys to turn it. */
export default function PackageViewer({ spec, name }: { spec: PackagingSpec; name: string }) {
  const wrapper = useRef<HTMLDivElement>(null)
  const state = useRef({ touched: false, onScreen: true, drag: null as number | null })
  // One shared object for the viewer's lifetime; a new product only resets the angle.
  const neutral = useRef(spec.neutral)
  neutral.current = spec.neutral
  const shared = useRef<Shared | null>(null)
  if (!shared.current) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    shared.current = { yaw: START_YAW, invalidate: null, auto: () => !neutral.current && !reduced && !state.current.touched && state.current.onScreen }
  }
  const s = shared.current

  useLayoutEffect(() => {
    state.current.touched = false
    s.yaw = START_YAW
    if (wrapper.current) wrapper.current.dataset.yaw = String(Math.round((START_YAW * 180) / Math.PI))
    s.invalidate?.()
  }, [spec, s])

  useEffect(() => {
    const el = wrapper.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => {
      state.current.onScreen = e.isIntersecting
      s.invalidate?.()
    })
    io.observe(el)
    return () => io.disconnect()
  }, [s])

  const turn = (by: number) => {
    state.current.touched = true
    s.yaw += by
    s.invalidate?.()
  }

  return (
    <div
      ref={wrapper}
      role="slider"
      aria-valuemin={0}
      aria-valuemax={359}
      tabIndex={0}
      aria-label={`Ilustrasi kemasan 3D ${name}. Seret atau gunakan tombol panah untuk memutar.`}
      aria-valuenow={0}
      className="size-full cursor-grab touch-pan-y focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-primary active:cursor-grabbing"
      onKeyDown={(e) => {
        const d = { ArrowLeft: -STEP, ArrowRight: STEP }[e.key]
        if (d === undefined) return
        e.preventDefault()
        turn(d)
      }}
      onPointerDown={(e) => {
        state.current.drag = e.clientX
        if (e.pointerType === 'mouse') e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (state.current.drag === null) return
        const dx = e.clientX - state.current.drag
        // Only a horizontal movement turns the package (and stops the idle rotation); a vertical
        // swipe is the browser's scroll (touch-pan-y) and ends in pointercancel.
        if (Math.abs(dx) < 2) return
        turn(dx * 0.012)
        state.current.drag = e.clientX
      }}
      onPointerUp={() => (state.current.drag = null)}
      onPointerCancel={() => (state.current.drag = null)}
    >
      <Canvas
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ position: [0, 0.35, 4.4], fov: 32 }}
        gl={{ alpha: true, antialias: true }}
      >
        <hemisphereLight args={['#ffffff', '#c9cfdf', 1.3]} />
        <directionalLight position={[3, 4, 5]} intensity={1.7} />
        <directionalLight position={[-4, 1, -2]} intensity={0.5} />
        <Model spec={spec} name={name} shared={s} wrapper={wrapper} />
      </Canvas>
    </div>
  )
}
