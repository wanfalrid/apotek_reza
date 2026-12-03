import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { layout } from '../../lib/store'
import { registerAnchor } from '../anchors'
import { keepAlive } from '../frameloop'
import { sceneTime } from '../sceneClock'
import { RX_CHECKS, RX_STAMP_AT, rxScanProgress, rxScanRunning } from '../rxScan'
import { drawPrescription, drawStamp } from '../textures/prescriptionTexture'
import { sceneState as s } from '../timeline'

const W = 2.1
const H = 2.9
/** Distance from the lens; the timeline focuses the lens here in chapter 3. */
export const RX_DISTANCE = 8.2

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!, w, h)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Local positions (on the sheet) of each checked field, matching drawPrescription's layout. */
const FIELD: Record<string, [number, number]> = {
  'rx.doctor': [-0.3, 0.38],
  'rx.date': [0.35, 0.28],
  'rx.items': [-0.05, 0.08],
  'rx.usage': [-0.1, -0.18],
  'rx.sign': [0.3, -0.36],
  'rx.stamp': [-0.2, -0.3],
}

/** Chapter 3: a prescription sheet in front of the lens after the dive, scanned and stamped. */
export function RxSheetStage() {
  const group = useRef<Group>(null)
  const sheet = useRef<Mesh>(null)
  const beam = useRef<Mesh>(null)
  const stamp = useRef<Mesh>(null)

  const { geo, paper, beamMat, stampMat } = useMemo(() => {
    const geo = new PlaneGeometry(W, H, 24, 24)
    // A slight curl, like paper lying on a desk.
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) / W + 0.5) * Math.PI) * 0.06 - (pos.getY(i) / H) * 0.04)
    geo.computeVertexNormals()
    const map = canvasTexture(1024, 1414, drawPrescription)
    // Paper is bright: a touch of self-illumination keeps it white whatever the studio light does.
    const paper = new MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.9, transparent: true, side: DoubleSide })
    const beamMat = new MeshBasicMaterial({ color: '#3d4fe0', transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false })
    const stampMat = new MeshBasicMaterial({ map: canvasTexture(512, 256, drawStamp), transparent: true, opacity: 0, depthWrite: false })
    return { geo, paper, beamMat, stampMat }
  }, [])

  useEffect(() => {
    const offs = Object.entries(FIELD).map(([id, [u, v]]) =>
      registerAnchor(id, (out) => {
        const at = id === 'rx.stamp' ? RX_STAMP_AT : RX_CHECKS.find((c) => c.anchor === id)!.at
        if (!sheet.current || s.rxVis < 0.5 || rxScanProgress() < at) return null
        return sheet.current.localToWorld(out.set(u * W, v * H, 0.05))
      }),
    )
    return () => {
      offs.forEach((off) => off())
      geo.dispose()
      paper.map?.dispose()
      paper.dispose()
      beamMat.dispose()
      stampMat.map?.dispose()
      stampMat.dispose()
    }
  }, [geo, paper, beamMat, stampMat])

  useFrame(() => {
    const g = group.current
    if (!g) return
    const w = s.rxVis
    g.visible = w > 0.01
    if (!g.visible) return
    const p = rxScanProgress()
    if (rxScanRunning()) keepAlive(500)

    paper.opacity = w
    // The sheet floats up into place as the chapter arrives.
    // Always RX_DISTANCE ahead of the camera after the dive (the camera sits further back on portrait).
    const z = -4.5 * layout.distanceScale - RX_DISTANCE
    g.position.set(layout.portrait ? 0 : 1.9, (layout.portrait ? 0.55 : 0) + (1 - w) * -1.5 + Math.sin(sceneTime() * 0.6) * 0.03, z)
    g.rotation.set(-0.08, -0.22, 0.04)

    if (beam.current) {
      const sweep = Math.min(1, p / 0.9)
      beam.current.position.y = H / 2 - sweep * H
      beamMat.opacity = p > 0 && p < 0.92 ? 0.55 * w : 0
    }
    if (stamp.current) {
      const k = Math.min(1, Math.max(0, (p - RX_STAMP_AT) / 0.05))
      stampMat.opacity = k * w * 0.92
      stamp.current.scale.setScalar(1.6 - 0.6 * k)
    }
  })

  return (
    <group ref={group} visible={false}>
      <mesh ref={sheet} geometry={geo} material={paper} />
      <mesh ref={beam} position-z={0.09} material={beamMat}>
        <planeGeometry args={[W * 1.04, 0.05]} />
      </mesh>
      <mesh ref={stamp} position={[FIELD['rx.stamp'][0] * W, FIELD['rx.stamp'][1] * H, 0.1]} rotation-z={0.18} material={stampMat}>
        <planeGeometry args={[1.0, 0.5]} />
      </mesh>
    </group>
  )
}
