import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, ConeGeometry, Float32BufferAttribute, Group, Line, LineDashedMaterial, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry } from 'three'
import { interactState } from '../../lib/store'
import { BRAND } from '../Capsule'
import { registerAnchor } from '../anchors'
import { makeMapTexture } from '../textures/mapTexture'
import { sceneState as s } from '../timeline'

/** Height of the map plane, and the radius (world units) of the delivery ring drawn on it. */
export const MAP_Y = -1.6
export const MAP_RING = 3.3
/** The home pin cannot leave the visible map. */
export const PIN_LIMIT = 5.2

function Pin({ color }: { color: string }) {
  const parts = useMemo(() => {
    const head = new SphereGeometry(0.16, 24, 16)
    head.translate(0, 0.62, 0)
    const stem = new ConeGeometry(0.11, 0.5, 20)
    stem.rotateX(Math.PI)
    stem.translate(0, 0.3, 0)
    return { head, stem, mat: new MeshStandardMaterial({ color, roughness: 0.35, transparent: true }) }
  }, [color])
  useEffect(() => () => (parts.head.dispose(), parts.stem.dispose(), parts.mat.dispose()), [parts])
  return (
    <group>
      <mesh geometry={parts.head} material={parts.mat} />
      <mesh geometry={parts.stem} material={parts.mat} />
    </group>
  )
}

/** Chapter 4: a stylised map under the capsule, the delivery ring, the pharmacy and a draggable home pin. */
export function MapStage() {
  const group = useRef<Group>(null)
  const home = useRef<Group>(null)
  const store = useRef<Group>(null)
  const { mapMat, ringMat, route } = useMemo(() => {
    const mapMat = new MeshBasicMaterial({ map: makeMapTexture(), transparent: true, depthWrite: false })
    const ringMat = new MeshBasicMaterial({ color: BRAND.blue, transparent: true, depthWrite: false })
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute([0, 0, 0, 1, 0, 0], 3))
    const route = new Line(geo, new LineDashedMaterial({ color: BRAND.blue, dashSize: 0.14, gapSize: 0.1, transparent: true }))
    return { mapMat, ringMat, route }
  }, [])

  useEffect(() => {
    const offHome = registerAnchor('map.home', (out) => (home.current && s.mapVis > 0.5 ? home.current.localToWorld(out.set(0, 0.78, 0)) : null))
    const offStore = registerAnchor('map.store', (out) => (store.current && s.mapVis > 0.5 ? store.current.localToWorld(out.set(0, 0.78, 0)) : null))
    return () => {
      offHome()
      offStore()
      mapMat.map?.dispose()
      mapMat.dispose()
      ringMat.dispose()
      route.geometry.dispose()
      ;(route.material as LineDashedMaterial).dispose()
    }
  }, [mapMat, ringMat, route])

  useFrame(() => {
    const g = group.current
    if (!g) return
    const w = s.mapVis
    g.visible = w > 0.01
    if (!g.visible) return
    g.position.y = MAP_Y - (1 - w) * 0.8
    mapMat.opacity = w
    ringMat.opacity = 0.7 * w
    ;(route.material as LineDashedMaterial).opacity = 0.8 * w
    const p = interactState.homePin
    home.current?.position.set(p.x, 0, p.z)
    const pos = route.geometry.attributes.position as Float32BufferAttribute
    pos.setXYZ(1, p.x, 0.02, p.z)
    pos.setXYZ(0, 0, 0.02, 0)
    pos.needsUpdate = true
    route.computeLineDistances()
  })

  return (
    <group ref={group} visible={false}>
      <mesh rotation-x={-Math.PI / 2} material={mapMat}>
        <planeGeometry args={[13, 13]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.01} material={ringMat}>
        <primitive object={new TorusGeometry(MAP_RING, 0.012, 6, 200)} attach="geometry" />
      </mesh>
      <primitive object={route} />
      <group ref={store}>
        <Pin color={BRAND.red} />
      </group>
      <group ref={home}>
        <Pin color={BRAND.blue} />
      </group>
    </group>
  )
}
