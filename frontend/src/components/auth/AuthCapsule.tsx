import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { Color, Group, InstancedMesh, MeshStandardMaterial, Object3D, SphereGeometry } from 'three'
import { ProceduralBottom, ProceduralTop, createCapsuleMaterials } from '../../scene/Capsule'

const GRANULES = 28
const GRANULE_COLORS = ['#ffffff', '#cfd7f1', '#8fa2ff', '#ffffff', '#e8ecfb']

/** Where the pointer is over the page, −1..1 (the capsule leans towards it a little). */
const pointer = { x: 0, y: 0 }

function Scene({ reduced, live }: { reduced: boolean; live: () => boolean }) {
  const capsule = useRef<Group>(null)
  const granules = useRef<InstancedMesh>(null)
  const m = useMemo(() => createCapsuleMaterials(), [])
  const g = useMemo(() => {
    const geo = new SphereGeometry(0.075, 14, 10)
    const mat = new MeshStandardMaterial({ roughness: 0.35 })
    const seeds = Array.from({ length: GRANULES }, (_, i) => ({
      r: 1.75 + ((i * 37) % 11) * 0.06,
      a: (i / GRANULES) * Math.PI * 2,
      y: (((i * 53) % 17) / 17 - 0.5) * 2.4,
      speed: 0.18 + ((i * 29) % 7) * 0.025,
      scale: 0.6 + ((i * 31) % 9) * 0.07,
    }))
    return { geo, mat, seeds }
  }, [])
  useEffect(
    () => () => {
      Object.values(m).forEach((x) => x.dispose())
      g.geo.dispose()
      g.mat.dispose()
    },
    [m, g],
  )
  useEffect(() => {
    const mesh = granules.current
    if (!mesh) return
    const c = new Color()
    g.seeds.forEach((_, i) => mesh.setColorAt(i, c.set(GRANULE_COLORS[i % GRANULE_COLORS.length])))
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [g])

  const o = useMemo(() => new Object3D(), [])
  const t = useRef(0)
  useFrame((state, dt) => {
    const step = reduced ? 0 : Math.min(dt, 1 / 20)
    t.current += step
    const c = capsule.current
    if (c) {
      c.rotation.y = 0.4 + t.current * 0.35
      c.rotation.z = 0.5 + (reduced ? 0 : pointer.x * 0.12)
      c.rotation.x = reduced ? 0 : pointer.y * 0.1
      c.position.y = reduced ? 0 : Math.sin(t.current * 0.8) * 0.08
    }
    const mesh = granules.current
    if (mesh) {
      g.seeds.forEach((s, i) => {
        const a = s.a + t.current * s.speed
        o.position.set(Math.cos(a) * s.r, s.y + Math.sin(a * 2) * 0.1, Math.sin(a) * s.r * 0.55)
        o.scale.setScalar(s.scale)
        o.updateMatrix()
        mesh.setMatrixAt(i, o.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
    }
    if (!reduced && live()) state.invalidate()
  })

  return (
    <>
      <group ref={capsule} scale={0.95}>
        <ProceduralTop m={m} />
        <ProceduralBottom m={m} />
      </group>
      <instancedMesh ref={granules} args={[g.geo, g.mat, GRANULES]} />
    </>
  )
}

/** Moves the camera back on tall panels so the granule orbit (≈ 2.35 units wide) is never cut off. */
function FitCamera() {
  const { camera, size, invalidate } = useThree()
  useEffect(() => {
    camera.position.z = 7.4 * Math.max(1, 1.3 / (size.width / size.height))
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, size, invalidate])
  return null
}

/** Restarts the idle animation when the panel comes back on screen or the tab is shown again. */
function Wake({ live }: { live: () => boolean }) {
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const wake = () => live() && invalidate()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('pointermove', wake, { passive: true })
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('pointermove', wake)
    }
  }, [invalidate, live])
  return null
}

/** Auth pages' blue panel: the landing capsule, slowly turning, with granules around it. */
export default function AuthCapsule() {
  const box = useRef<HTMLDivElement>(null)
  const onScreen = useRef(true)
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const live = useMemo(() => () => onScreen.current && document.visibilityState === 'visible', [])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => (onScreen.current = e.isIntersecting))
    io.observe(el)
    const move = (e: PointerEvent) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1
      pointer.y = (e.clientY / innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => {
      io.disconnect()
      window.removeEventListener('pointermove', move)
    }
  }, [])

  return (
    <div ref={box} data-auth-capsule aria-hidden="true" className="absolute inset-0">
      {/* Soft light behind the capsule so its blue half stands out from the blue panel. */}
      <div className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle,rgb(255_255_255/0.28),rgb(255_255_255/0)_62%)]" />
      <Canvas frameloop="demand" dpr={[1, 2]} gl={{ alpha: true, antialias: true }} camera={{ position: [0, 0, 7.4], fov: 30 }}>
        <hemisphereLight args={['#ffffff', '#3d4fe0', 0.6]} />
        <directionalLight position={[3, 5, 5]} intensity={1.1} />
        <Environment resolution={128} frames={1} background={false}>
          <Lightformer form="rect" intensity={3} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[12, 3, 1]} />
          <Lightformer form="rect" intensity={2.4} position={[-6, 1.5, 2]} rotation-y={Math.PI / 2} scale={[2, 9, 1]} />
          <Lightformer form="rect" intensity={1.4} color="#eef2ff" position={[6, 0, 1]} rotation-y={-Math.PI / 2} scale={[3, 8, 1]} />
          <Lightformer form="ring" intensity={1.6} position={[1.5, 2, 8]} scale={2.2} />
        </Environment>
        <FitCamera />
        <Scene reduced={reduced} live={live} />
        <Wake live={live} />
      </Canvas>
    </div>
  )
}
