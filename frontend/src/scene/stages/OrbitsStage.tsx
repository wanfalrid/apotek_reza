import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Euler, Group, MeshBasicMaterial, TorusGeometry, Vector3 } from 'three'
import { interactState } from '../../lib/store'
import type { Orbit } from '../../lib/landing/orbits'
import { registerAnchor } from '../anchors'
import { capsuleFrame } from '../Capsule'
import { ORBIT_COLORS, ORBIT_RX_COLOR, ORBIT_SCALE, orbitStore, subscribeOrbits } from '../orbitStore'
import { sceneState as s } from '../timeline'

const centre = new Vector3()
const euler = new Euler()

/** Orientation shared by a ring mesh and the granules travelling on it. */
/** The orbit ring's orientation, written into `e` (no allocation: called per granule per frame). */
const orbitEuler = (o: Orbit, e: Euler) => e.set(o.tilt, o.phase * 0.15, o.tilt * 0.6)

/** Point on an orbit ring (local, before the capsule offset) at angle a. */
export function orbitPoint(o: Orbit, a: number, out: Vector3) {
  const r = o.radius * ORBIT_SCALE
  out.set(Math.cos(a) * r, 0, Math.sin(a) * r)
  return out.applyEuler(orbitEuler(o, euler))
}

/** Chapter 2: one thin ring per category around the open capsule; the hovered one glows. */
export function OrbitsStage() {
  const group = useRef<Group>(null)
  const [orbits, setOrbits] = useState<Orbit[]>(orbitStore.orbits)
  // The Katalog section fills the store once categories load.
  useEffect(() => subscribeOrbits(() => setOrbits(orbitStore.orbits)), [])

  const rings = useMemo(
    () =>
      orbits.map((o) => ({
        o,
        geo: new TorusGeometry(o.radius * ORBIT_SCALE, 0.006, 6, 160),
        mat: new MeshBasicMaterial({ color: o.prescription ? ORBIT_RX_COLOR : ORBIT_COLORS[o.colorIndex % ORBIT_COLORS.length], transparent: true, opacity: 0, depthWrite: false }),
      })),
    [orbits],
  )
  useEffect(() => () => rings.forEach((r) => (r.geo.dispose(), r.mat.dispose())), [rings])

  // HUD anchor at the top of each ring, in world space.
  useEffect(() => {
    const offs = orbits.map((o) =>
      registerAnchor(`orbit.${o.slug}`, (out) => {
        if (s.orbitsVis < 0.3 || !capsuleFrame.current) return null
        capsuleFrame.current.getWorldPosition(centre)
        return orbitPoint(o, -Math.PI / 2 - 0.5, out).add(centre)
      }),
    )
    return () => offs.forEach((off) => off())
  }, [orbits])

  useFrame(() => {
    const g = group.current
    if (!g) return
    g.visible = s.orbitsVis > 0.01
    if (!g.visible || !capsuleFrame.current) return
    capsuleFrame.current.getWorldPosition(g.position)
    for (const ring of rings) {
      const hot = interactState.hoverCategory === ring.o.slug
      const target = s.orbitsVis * (hot ? 0.95 : interactState.hoverCategory ? 0.18 : 0.42)
      ring.mat.opacity += (target - ring.mat.opacity) * 0.15
    }
  })

  return (
    <group ref={group}>
      {rings.map(({ o, geo, mat }) => (
        <group key={o.slug} rotation={orbitEuler(o, new Euler())}>
          {/* Torus lies in XY; turn it into the XZ plane the points are computed in. */}
          <mesh geometry={geo} material={mat} rotation-x={Math.PI / 2} />
        </group>
      ))}
    </group>
  )
}
