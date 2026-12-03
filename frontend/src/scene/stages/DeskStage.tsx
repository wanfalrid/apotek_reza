import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, Group, InstancedMesh, Material, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D } from 'three'
import { device, layout, motion } from '../../lib/store'
import { BRAND } from '../Capsule'
import { makeBlister, makeBottle, makeMatTexture, makeMortar, makeShadowTexture, makeSpoon } from '../props/desk'
import { sceneState as s } from '../timeline'

const FLOOR_Y = -1.55
const pointer = { x: 0, y: 0 }
const onPointer = (e: PointerEvent) => {
  pointer.x = (e.clientX / innerWidth) * 2 - 1
  pointer.y = (e.clientY / innerHeight) * 2 - 1
}

/** Chapter 1: the capsule above a pharmacist's work mat with a mortar, blister, bottle and spoon. */
export function DeskStage() {
  const group = useRef<Group>(null)
  const props = useRef<Group>(null)
  const front = useRef<Group>(null)
  const domes = useRef<InstancedMesh>(null)
  const pills = useRef<InstancedMesh>(null)

  const parts = useMemo(() => ({ mortar: makeMortar(), blister: makeBlister(), bottle: makeBottle(), spoon: makeSpoon() }), [])
  const mats = useMemo(() => {
    const ceramic = new MeshStandardMaterial({ color: '#f3f3f1', roughness: 0.55, transparent: true })
    const foil = new MeshStandardMaterial({ color: '#c9ced9', metalness: 0.85, roughness: 0.32, transparent: true })
    const clear = device.lowPower
      ? new MeshStandardMaterial({ color: '#ffffff', roughness: 0.1, transparent: true, opacity: 0.35 })
      : new MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, transmission: 0.9, thickness: 0.2, transparent: true })
    const amber = device.lowPower
      ? new MeshStandardMaterial({ color: '#8a4a12', roughness: 0.15, transparent: true, opacity: 0.85 })
      : new MeshPhysicalMaterial({ color: '#b5651d', roughness: 0.12, transmission: 0.55, thickness: 0.6, ior: 1.5, transparent: true })
    const plastic = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, transparent: true })
    const pill = new MeshStandardMaterial({ color: BRAND.blue, roughness: 0.3, transparent: true })
    const mat = new MeshBasicMaterial({ map: makeMatTexture(), transparent: true, depthWrite: false })
    const shadow = new MeshBasicMaterial({ map: makeShadowTexture(), transparent: true, depthWrite: false, side: DoubleSide })
    return { ceramic, foil, clear, amber, plastic, pill, mat, shadow }
  }, [])

  useEffect(() => {
    const o = new Object3D()
    parts.blister.slots.forEach(([x, z], i) => {
      o.position.set(x, 0.015, z)
      o.updateMatrix()
      domes.current?.setMatrixAt(i, o.matrix)
      o.position.y = 0.05
      o.updateMatrix()
      pills.current?.setMatrixAt(i, o.matrix)
    })
    if (domes.current) domes.current.instanceMatrix.needsUpdate = true
    if (pills.current) pills.current.instanceMatrix.needsUpdate = true
    window.addEventListener('pointermove', onPointer, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onPointer)
      for (const part of Object.values(parts)) {
        for (const g of Object.values(part)) if (g && typeof (g as { dispose?: unknown }).dispose === 'function') (g as { dispose(): void }).dispose()
      }
      Object.values(mats).forEach((m: Material & { map?: { dispose(): void } | null }) => {
        m.map?.dispose()
        m.dispose()
      })
    }
  }, [mats, parts])

  useFrame(() => {
    const g = group.current
    if (!g) return
    const w = s.deskVis
    g.visible = w > 0.01
    if (!g.visible) return
    for (const m of Object.values(mats)) {
      m.userData.base ??= m.opacity
      m.opacity = m.userData.base * w
    }
    // The mat sinks away as the chapter ends; props tilt a little with the pointer.
    g.position.y = (1 - w) * -1.2
    // Portrait: the copy sits right under the capsule, so props in front of it would cover the heading.
    if (front.current) front.current.visible = !layout.portrait
    if (props.current && !motion.reduced) {
      props.current.rotation.y += (pointer.x * 0.06 - props.current.rotation.y) * 0.08
      props.current.rotation.x += (pointer.y * 0.03 - props.current.rotation.x) * 0.08
    }
  })

  return (
    <group ref={group}>
      <mesh rotation-x={-Math.PI / 2} position={[0.8, FLOOR_Y, -0.3]} material={mats.mat}>
        <planeGeometry args={[9, 9]} />
      </mesh>
      {/* Soft shadow under the floating capsule. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, FLOOR_Y + 0.01, 0]} scale={[2.6, 1.4, 1]} material={mats.shadow}>
        <planeGeometry />
      </mesh>

      <group ref={props}>
        <group position={[0.7, FLOOR_Y, -2.4]} rotation-y={0.4}>
          <mesh geometry={parts.mortar.bowl} material={mats.ceramic} />
          <mesh geometry={parts.mortar.pestle} material={mats.ceramic} position={[0.2, 0.62, 0]} rotation-z={-0.7} />
          <mesh rotation-x={-Math.PI / 2} position-y={0.01} scale={1.7} material={mats.shadow}>
            <planeGeometry />
          </mesh>
        </group>

        <group ref={front}>
        <group position={[0.9, FLOOR_Y + 0.015, 1.5]} rotation-y={-0.35}>
          <mesh geometry={parts.blister.tray} material={mats.foil} />
          <instancedMesh ref={domes} args={[parts.blister.dome, mats.clear, parts.blister.slots.length]} />
          <instancedMesh ref={pills} args={[parts.blister.pill, mats.pill, parts.blister.slots.length]} />
        </group>

        <group position={[2.9, FLOOR_Y, -1.1]}>
          <mesh geometry={parts.bottle.glass} material={mats.amber} />
          <mesh geometry={parts.bottle.cap} material={mats.plastic} />
          <mesh rotation-x={-Math.PI / 2} position-y={0.01} scale={1.1} material={mats.shadow}>
            <planeGeometry />
          </mesh>
        </group>

        <group position={[2.7, FLOOR_Y + 0.01, 1.2]} rotation-y={2.4}>
          <mesh geometry={parts.spoon.bowl} material={mats.plastic} />
          <mesh geometry={parts.spoon.handle} material={mats.plastic} />
        </group>
        </group>
      </group>
    </group>
  )
}
