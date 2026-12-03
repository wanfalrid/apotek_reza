import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry, CanvasTexture, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace,
  TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { BRAND } from '../Capsule'
import { registerAnchor } from '../anchors'
import { keepAlive } from '../frameloop'
import { STATION_PATH } from '../stationPath'
import { STATION_T, readStation, stationPosition } from '../stations'
import { sceneState as s } from '../timeline'

/** The station icon stands this far below the capsule's path point. */
const ICON_OFFSET = new Vector3(0, -0.35, 0)

function rxTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 160
  const g = c.getContext('2d')!
  g.fillStyle = '#fdfcf8'
  g.fillRect(0, 0, 128, 160)
  g.fillStyle = '#00019c'
  g.font = 'italic 700 46px Georgia, serif'
  g.fillText('R/', 16, 70)
  g.strokeStyle = '#3d4fe0'
  g.lineWidth = 4
  ;[92, 112, 132].forEach((y, i) => (g.beginPath(), g.moveTo(16, y), g.lineTo(100 - i * 14, y), g.stroke()))
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

/** Chapter 5: four small stations (cart, prescription, payment card, home) along the capsule's path. */
export function StationsStage() {
  const group = useRef<Group>(null)
  const pads = useRef<(Mesh | null)[]>([])
  const kit = useMemo(() => {
    const white = new MeshStandardMaterial({ color: '#f5f6fa', roughness: 0.45, transparent: true })
    const blue = new MeshStandardMaterial({ color: BRAND.blue, roughness: 0.35, transparent: true })
    const padMat = () => new MeshStandardMaterial({ color: '#ffffff', emissive: BRAND.blue, emissiveIntensity: 0, roughness: 0.5, transparent: true })
    const pathMat = new MeshBasicMaterial({ color: BRAND.blue, transparent: true, depthWrite: false })
    const paper = new MeshStandardMaterial({ map: rxTexture(), roughness: 0.9, transparent: true })
    return {
      white, blue, paper, pathMat,
      padMats: [padMat(), padMat(), padMat(), padMat()],
      pad: new CylinderGeometry(0.42, 0.46, 0.06, 40),
      path: new TubeGeometry(STATION_PATH, 120, 0.008, 6),
      basket: new BoxGeometry(0.42, 0.24, 0.3),
      handle: new TorusGeometry(0.16, 0.02, 8, 24, Math.PI),
      sheet: new PlaneGeometry(0.34, 0.44),
      card: new BoxGeometry(0.52, 0.32, 0.03),
      stripe: new BoxGeometry(0.52, 0.06, 0.035),
      house: new BoxGeometry(0.34, 0.26, 0.3),
      roof: new ConeGeometry(0.3, 0.2, 4),
    }
  }, [])

  useEffect(() => {
    const offs = STATION_T.map((t, i) =>
      registerAnchor(`station.${i}`, (out) => {
        if (s.stationsVis < 0.5 || Math.round(readStation()) !== i || !group.current) return null
        return group.current.localToWorld(STATION_PATH.getPointAt(t, out).add(ICON_OFFSET))
      }),
    )
    return () => {
      offs.forEach((off) => off())
      Object.values(kit).forEach((v) => (Array.isArray(v) ? v.forEach((m) => m.dispose()) : (v as { dispose(): void }).dispose()))
    }
  }, [kit])

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    const w = s.stationsVis
    g.visible = w > 0.01
    if (!g.visible) return
    const { station, settling } = stationPosition(Math.min(dt, 1 / 20))
    if (settling) keepAlive(300)
    for (const m of [kit.white, kit.blue, kit.paper]) m.opacity = w
    kit.pathMat.opacity = 0.35 * w
    kit.padMats.forEach((m, i) => {
      m.opacity = w
      const on = Math.max(0, 1 - Math.abs(station - i))
      m.emissiveIntensity = 0.55 * on
      const pad = pads.current[i]
      if (pad) pad.scale.setScalar(1 + 0.12 * on)
    })
  })

  const icon = (i: number) => {
    switch (i) {
      case 0:
        return (
          <group position-y={0.2}>
            <mesh geometry={kit.basket} material={kit.blue} />
            <mesh geometry={kit.handle} material={kit.white} position-y={0.12} />
          </group>
        )
      case 1:
        return <mesh geometry={kit.sheet} material={kit.paper} position-y={0.3} rotation-x={-0.25} />
      case 2:
        return (
          <group position-y={0.28} rotation-x={-0.35}>
            <mesh geometry={kit.card} material={kit.blue} />
            <mesh geometry={kit.stripe} material={kit.white} position-y={0.08} />
          </group>
        )
      default:
        return (
          <group position-y={0.16}>
            <mesh geometry={kit.house} material={kit.white} />
            <mesh geometry={kit.roof} material={kit.blue} position-y={0.23} rotation-y={Math.PI / 4} />
          </group>
        )
    }
  }

  return (
    <group ref={group} visible={false}>
      <mesh geometry={kit.path} material={kit.pathMat} />
      {STATION_T.map((t, i) => {
        const p = STATION_PATH.getPointAt(t)
        return (
          <group key={i} position={[p.x, p.y - 0.62, p.z]}>
            <mesh ref={(m) => (pads.current[i] = m)} geometry={kit.pad} material={kit.padMats[i]} />
            {icon(i)}
          </group>
        )
      })}
    </group>
  )
}
