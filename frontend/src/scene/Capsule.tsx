import { Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { registerAnchor } from './anchors'
import { openPulse } from './pulse'
import { sceneTime } from './sceneClock'
import { STATION_PATH } from './stationPath'
import { readStation } from './stations'
import { useGLTF } from '@react-three/drei'
import { Color, FrontSide, Group, Mesh, MeshPhysicalMaterial, Object3D, Vector3 } from 'three'
import { damp, dragState, layout, motion } from '../lib/store'
import { BODY, BODY_REST_Y, CAP, CAP_REST_Y, createShell } from './capsuleGeometry'
import { sceneState as s } from './timeline'

/**
 * The capsule's local frame (after position, tilt and drag rotation). The granules read its
 * matrixWorld to place their "inside the capsule" positions.
 */
export const capsuleFrame: { current: Object3D | null } = { current: null }
const pathPoint = new Vector3()

export const BRAND = {
  /** Logo blue. Used as-is for flat elements (orbit line, pellets). */
  blue: '#00019c',
  /**
   * Base colour of the blue shell. Slightly lifted from the logo blue: under PBR shading the exact
   * logo value reads almost black on the shadow side; this renders back to the logo blue on average.
   */
  blueShell: '#0310ad',
  blueInner: '#000170',
  blueTint: '#cfd7f1',
  milk: '#fbf8f1', // milk white, a touch warm against the cool studio
  milkShade: '#d8dae3',
  red: '#ee0100',
}

type CapsuleMaterials = ReturnType<typeof createCapsuleMaterials>

/** Shared with the auth pages' panel capsule (components/auth/AuthCapsule). */
export function createCapsuleMaterials() {
  const capOuter = new MeshPhysicalMaterial({
    color: new Color(BRAND.blueShell),
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    sheen: 0.6,
    sheenRoughness: 0.4,
    sheenColor: new Color('#8fa2ff'),
    envMapIntensity: 1.3,
  })
  const capInner = new MeshPhysicalMaterial({
    color: new Color(BRAND.blueInner),
    roughness: 0.62,
    side: FrontSide,
    envMapIntensity: 0.6,
  })
  const bodyOuter = new MeshPhysicalMaterial({
    color: new Color(BRAND.milk),
    roughness: 0.26,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    sheen: 0.5,
    sheenRoughness: 0.45,
    sheenColor: new Color('#ffffff'),
    // Brighter than the backdrop so the white half never dissolves into it.
    envMapIntensity: 1.6,
  })
  const bodyInner = new MeshPhysicalMaterial({
    color: new Color(BRAND.milkShade),
    roughness: 0.7,
    envMapIntensity: 0.55,
  })
  return { capOuter, capInner, bodyOuter, bodyInner }
}

/** Procedural halves. Each half's open rim sits at its local origin. */
export function ProceduralTop({ m }: { m: CapsuleMaterials }) {
  const geo = useMemo(() => createShell(CAP), [])
  useEffect(() => () => (geo.outer.dispose(), geo.inner.dispose()), [geo])
  return (
    <group position-y={CAP_REST_Y}>
      <mesh geometry={geo.outer} material={m.capOuter} />
      <mesh geometry={geo.inner} material={m.capInner} />
    </group>
  )
}

export function ProceduralBottom({ m }: { m: CapsuleMaterials }) {
  const geo = useMemo(() => createShell(BODY), [])
  useEffect(() => () => (geo.outer.dispose(), geo.inner.dispose()), [geo])
  return (
    <group position-y={BODY_REST_Y} rotation-x={Math.PI}>
      <mesh geometry={geo.outer} material={m.bodyOuter} />
      <mesh geometry={geo.inner} material={m.bodyInner} />
    </group>
  )
}

const TOP_NAMES = /^(top|cap|atas|capsule_top)/i
const BOTTOM_NAMES = /^(bottom|body|bawah|capsule_bottom)/i

/**
 * Half of a capsule from a .glb file. The file should contain two objects named
 * "top"/"cap" and "bottom"/"body", modelled closed, centred on the origin, axis along +Y,
 * about 3.4 units long (or scale the file to match).
 */
function GltfHalf({ url, part }: { url: string; part: 'top' | 'bottom' }) {
  const { scene } = useGLTF(url)
  const object = useMemo(() => {
    let found: Object3D | undefined
    scene.traverse((o) => {
      if (!found && (part === 'top' ? TOP_NAMES : BOTTOM_NAMES).test(o.name)) found = o
    })
    if (!found) {
      console.warn(`[Capsule] "${url}" has no object named for the ${part} half; rendering nothing.`)
      return null
    }
    const clone = found.clone(true)
    clone.traverse((o) => {
      if ((o as Mesh).isMesh) (o as Mesh).frustumCulled = false
    })
    return clone
  }, [scene, part, url])
  return object ? <primitive object={object} /> : null
}

type CapsuleProps = {
  /** Path to a .glb with "top" and "bottom" halves. Omit to use the procedural capsule. */
  useGltf?: string
}

/**
 * Positions the capsule from the scene timeline: tilt, idle motion, drag rotation from the hero,
 * and the separation of the two halves.
 */
export function Capsule({ useGltf }: CapsuleProps) {
  const root = useRef<Group>(null)
  const yaw = useRef<Group>(null)
  const frame = useRef<Group>(null)
  const top = useRef<Group>(null)
  const bottom = useRef<Group>(null)
  const materials = useMemo(createCapsuleMaterials, [])
  useEffect(() => () => Object.values(materials).forEach((mat) => mat.dispose()), [materials])

  useEffect(() => {
    capsuleFrame.current = frame.current
    // HUD callouts for "Buka kapsul": the blue shell and the space between the halves.
    const offShell = registerAnchor('capsule.shell', (out) => (top.current ? top.current.localToWorld(out.set(0.45, 0.55, 0)) : null))
    const offFill = registerAnchor('capsule.fill', (out) => (frame.current ? frame.current.localToWorld(out.set(0, 0, 0)) : null))
    return () => {
      capsuleFrame.current = null
      offShell()
      offFill()
    }
  }, [])

  useFrame((_, dt) => {
    const t = sceneTime()
    const delta = Math.min(dt, 1 / 20)
    if (!root.current || !yaw.current || !frame.current || !top.current || !bottom.current) return

    // Drag: follow the pointer while held, then glide and settle back to rest.
    if (!dragState.active) {
      dragState.x += dragState.vx * delta
      dragState.y += dragState.vy * delta
      dragState.vx *= Math.exp(-5 * delta)
      dragState.vy *= Math.exp(-5 * delta)
      const back = damp(1.6, delta)
      dragState.x -= dragState.x * back
      dragState.y -= dragState.y * back
    }

    const idle = motion.reduced ? 0 : 1
    const bob = Math.sin(t * 0.7) * 0.07 * idle * s.capScale
    // On portrait screens the centred copy fills the upper half; the final pose sits low, behind the frosted panel.
    root.current.position.set(s.capX * (layout.portrait ? 0.25 : 1), s.capY * (layout.portrait ? -3 : 1) + bob, s.capZ)
    // Chapter 5: ride along the four stations, a little smaller.
    if (s.stationsVis > 0.001) {
      STATION_PATH.getPointAt(readStation() / 3, pathPoint).y += 0.45 // hover above the station icon
      root.current.position.lerp(pathPoint.add(root.current.position), s.stationsVis)
    }
    root.current.scale.setScalar(s.capScale * (1 - 0.42 * s.stationsVis))

    yaw.current.rotation.y = Math.sin(t * 0.3) * 0.55 * s.wobble * idle + dragState.x
    frame.current.rotation.set(dragState.y + Math.sin(t * 0.45) * 0.05 * idle * s.wobble, 0, s.tilt)

    // "Buka kapsul" (chapter 1 only): the halves part on top of whatever the timeline sets.
    const pulse = openPulse() * s.deskVis * 0.95
    top.current.position.y = s.open + pulse
    bottom.current.position.y = -s.open - pulse
  })

  const halves: [ReactNode, ReactNode] = useGltf
    ? [<GltfHalf key="t" url={useGltf} part="top" />, <GltfHalf key="b" url={useGltf} part="bottom" />]
    : [<ProceduralTop key="t" m={materials} />, <ProceduralBottom key="b" m={materials} />]

  return (
    <group ref={root}>
      <group ref={yaw}>
        <group ref={frame}>
          <group ref={top}>
            <Suspense fallback={null}>{halves[0]}</Suspense>
          </group>
          <group ref={bottom}>
            <Suspense fallback={null}>{halves[1]}</Suspense>
          </group>
        </group>
      </group>
    </group>
  )
}
