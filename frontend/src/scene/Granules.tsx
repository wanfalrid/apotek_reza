import { sceneTime } from './sceneClock'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { openPulse } from './pulse'
import { orbitStore } from './orbitStore'
import { orbitPoint } from './stages/OrbitsStage'
import {
  Color,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Quaternion,
  Vector3,
} from 'three'
import { device, interactState, motion, smoothstep } from '../lib/store'
import { BRAND, capsuleFrame } from './Capsule'
import { sceneState as s } from './timeline'

const COUNT = device.lowPower ? 170 : 260
const RING_RADIUS = 3.3
/** Granules never come closer to the lens than this: they glide aside as the camera passes. */
const LENS_CLEARANCE = 1.6

type Granule = {
  home: Vector3 // inside the capsule, capsule-local
  cloud: Vector3 // world, around the dive axis
  ringAngle: number
  ringRadius: number
  ringY: number
  delay: number
  size: number
  phase: number
}

function rand(seed: number) {
  // Deterministic so the composition is identical on every load.
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}

function createGranules(): Granule[] {
  return Array.from({ length: COUNT }, (_, i) => {
    const r = (k: number) => rand(i * 13 + k)
    const homeA = r(1) * Math.PI * 2
    const homeR = Math.sqrt(r(2)) * 0.36
    // The cloud is a long tube around the Z axis: a shell to look at in chapter 1,
    // a tunnel to fly through in chapter 2. The centre stays clear for the camera.
    const cloudA = r(3) * Math.PI * 2
    const cloudR = 1.15 + Math.pow(r(4), 0.8) * 3.4
    const near = r(5) < 0.55
    const cloudZ = near ? -3 + r(6) * 6.5 : -16 + r(6) * 13
    return {
      home: new Vector3(Math.cos(homeA) * homeR, (r(7) * 2 - 1) * 1.15, Math.sin(homeA) * homeR),
      cloud: new Vector3(Math.cos(cloudA) * cloudR, Math.sin(cloudA) * cloudR * 0.85, cloudZ),
      ringAngle: (i / COUNT) * Math.PI * 2 + (r(8) - 0.5) * 0.05,
      ringRadius: RING_RADIUS + (r(9) - 0.5) * 0.45,
      ringY: (r(10) - 0.5) * 0.22,
      delay: r(11) * 0.4,
      size: 0.045 + Math.pow(r(12), 2) * 0.045,
      phase: r(13) * Math.PI * 2,
    }
  })
}

const PALETTE = [
  { color: BRAND.milk, weight: 0.52 },
  { color: BRAND.blueTint, weight: 0.27 },
  { color: BRAND.blueShell, weight: 0.15 },
  { color: BRAND.red, weight: 0.06 }, // a few red pellets: accent only
]

function pickColor(t: number) {
  let acc = 0
  for (const p of PALETTE) {
    acc += p.weight
    if (t <= acc) return p.color
  }
  return PALETTE[0].color
}

const m4 = new Matrix4()
const q = new Quaternion()
const scl = new Vector3()
const home = new Vector3()
const cloud = new Vector3()
const ringP = new Vector3()
const centre = new Vector3()
const out = new Vector3()
const fromLens = new Vector3()
const orbitP = new Vector3()

/** 150–300 pellets that live inside the capsule and leave it as the story unfolds. */
export function Granules() {
  const mesh = useRef<InstancedMesh>(null)
  const orbit = useRef<Mesh>(null)
  const granules = useMemo(createGranules, [])
  const geometry = useMemo(() => new IcosahedronGeometry(1, 3), [])
  const material = useMemo(
    () =>
      new MeshPhysicalMaterial({
        roughness: 0.34,
        clearcoat: 0.8,
        clearcoatRoughness: 0.15,
        sheen: 0.3,
        sheenColor: new Color('#ffffff'),
      }),
    [],
  )
  const orbitMaterial = useMemo(
    () =>
      new MeshBasicMaterial({
        color: new Color(BRAND.blue),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    [],
  )

  useEffect(() => {
    const m = mesh.current
    if (!m) return
    const c = new Color()
    granules.forEach((_, i) => m.setColorAt(i, c.set(pickColor(rand(i * 7 + 99)))))
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    return () => {
      geometry.dispose()
      material.dispose()
      orbitMaterial.dispose()
    }
  }, [granules, geometry, material, orbitMaterial])

  useFrame(({ camera }) => {
    const m = mesh.current
    const frame = capsuleFrame.current
    if (!m || !frame) return
    const t = motion.reduced ? 0 : sceneTime()
    frame.updateWorldMatrix(true, false)
    frame.getWorldPosition(centre)

    // "Buka kapsul" in chapter 1: a short puff of granules out of the open capsule.
    const spill = Math.max(s.spill, openPulse() * s.deskVis * 0.55)
    // Chapter 2: granules travel on the category orbits (share of the granules per orbit).
    const orbits = orbitStore.orbits
    const onOrbits = orbits.length > 0 && s.orbitsVis > 0.001

    for (let i = 0; i < granules.length; i++) {
      const g = granules[i]
      const wSpill = smoothstep(g.delay, g.delay + 0.6, spill)
      const wRing = smoothstep(g.delay * 0.75, g.delay * 0.75 + 0.7, s.ring)

      home.copy(g.home).applyMatrix4(frame.matrixWorld)
      cloud.set(
        g.cloud.x + Math.sin(t * 0.32 + g.phase) * 0.22,
        g.cloud.y + Math.cos(t * 0.27 + g.phase * 1.3) * 0.22,
        g.cloud.z + Math.sin(t * 0.21 + g.phase * 0.7) * 0.18,
      )
      const a = g.ringAngle + t * 0.1
      ringP.set(
        centre.x + Math.cos(a) * g.ringRadius,
        centre.y + g.ringY + Math.sin(t * 0.6 + g.phase) * 0.04,
        centre.z + Math.sin(a) * g.ringRadius,
      )

      out.copy(home).lerp(cloud, wSpill).lerp(ringP, wRing)
      let wOrbit = 0
      if (onOrbits) {
        const k = Math.min(orbits.length - 1, Math.floor((i / granules.length) * orbits.length))
        const o = orbits[k]
        const hot = interactState.hoverCategory === o.slug
        orbitPoint(o, g.ringAngle * 3 + t * (hot ? 0.55 : 0.16) * (k % 2 ? -1 : 1), orbitP).add(centre)
        wOrbit = smoothstep(g.delay * 0.5, g.delay * 0.5 + 0.5, s.orbitsVis)
        out.lerp(orbitP, wOrbit)
      }
      fromLens.subVectors(out, camera.position)
      const dist = fromLens.length()
      if (dist < LENS_CLEARANCE && dist > 1e-5) {
        out.copy(camera.position).addScaledVector(fromLens, LENS_CLEARANCE / dist)
      }
      // Pellets swell slightly once they are out in the open.
      scl.setScalar(g.size * (0.85 + 0.25 * Math.max(wSpill, wRing)) * (1 - wOrbit * 0.35))
      m4.compose(out, q, scl)
      m.setMatrixAt(i, m4)
    }
    m.instanceMatrix.needsUpdate = true

    if (orbit.current) {
      orbit.current.position.copy(centre)
      orbitMaterial.opacity = smoothstep(0.55, 1, s.ring) * 0.55
      orbit.current.visible = orbitMaterial.opacity > 0.001
    }
  })

  return (
    <>
      <instancedMesh ref={mesh} args={[geometry, material, COUNT]} frustumCulled={false} />
      <mesh ref={orbit} rotation-x={Math.PI / 2} material={orbitMaterial} visible={false}>
        <torusGeometry args={[RING_RADIUS, 0.005, 6, 256]} />
      </mesh>
    </>
  )
}
