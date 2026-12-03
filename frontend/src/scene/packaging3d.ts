import {
  BoxGeometry, CanvasTexture, CylinderGeometry, Group, Material, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { PackagingSpec } from '../lib/packaging'
import { wrapLabel } from '../lib/packaging'
import { makeBlister, makeBottle } from './props/desk'

/**
 * Label artwork: body colour, accent band, name lines and unit, centred in the area below the band.
 * `visible` is the fraction of the width seen from the front (≈ 0.3 for a label wrapped round a
 * cylinder), which limits the text size.
 */
function labelTexture(spec: PackagingSpec, w: number, h: number, lines = spec.lines, band = 0.16, visible = 1) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = spec.body
  g.fillRect(0, 0, w, h)
  g.fillStyle = spec.accent
  g.fillRect(0, 0, w, h * band)
  g.fillRect(0, h * (1 - band * 0.35), w, h * band * 0.35)
  // Text block: name lines (1.2 em each) and the unit (0.72 em, 1.1 em line), inside the free area.
  const areaTop = h * band
  const areaH = h * (1 - band * 1.35)
  const longest = Math.max(...lines.map((l) => l.length), 8)
  const blockEm = lines.length * 1.2 + 1.1
  const size = Math.round(Math.min((areaH * 0.8) / blockEm, (w * visible * 1.7) / longest))
  let y = areaTop + (areaH - blockEm * size) / 2 + size * 0.95
  g.fillStyle = spec.ink
  g.textAlign = 'center'
  g.font = `700 ${size}px system-ui, sans-serif`
  for (const l of lines) {
    g.fillText(l, w / 2, y)
    y += size * 1.2
  }
  g.font = `500 ${Math.round(size * 0.72)}px system-ui, sans-serif`
  g.globalAlpha = 0.75
  g.fillText(spec.unit, w / 2, y + size * 0.05)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** A package model for the product page viewer; dispose() frees every geometry, material and texture. */
export function buildPackage(spec: PackagingSpec, name: string): { group: Group; dispose(): void } {
  const group = new Group()
  const body = new MeshStandardMaterial({ color: spec.body, roughness: 0.55 })
  const accent = new MeshStandardMaterial({ color: spec.accent, roughness: 0.4 })
  const add = (geo: ConstructorParameters<typeof Mesh>[0], mat: Material | Material[]) => {
    const m = new Mesh(geo, mat)
    group.add(m)
    return m
  }

  switch (spec.kind) {
    case 'kotak':
    case 'sachet': {
      const [w, h, d] = spec.kind === 'kotak' ? [1.25, 1.55, 0.55] : [1.3, 1.6, 0.1]
      const label = new MeshStandardMaterial({ map: labelTexture(spec, 512, 640), roughness: 0.55 })
      // Box faces: +x, −x, +y, −y, +z (front, label), −z.
      add(spec.kind === 'kotak' ? new RoundedBoxGeometry(w, h, d, 3, 0.04) : new BoxGeometry(w, h, d), [body, body, accent, body, label, body])
      break
    }
    case 'tube': {
      // Standing on its cap; label wraps the front of the body (u = 0.5 faces the camera).
      const label = new MeshStandardMaterial({ map: labelTexture(spec, 1024, 512, wrapLabel(name, 12, 2), 0.16, 0.3), roughness: 0.45 })
      add(new CylinderGeometry(0.4, 0.34, 1.6, 48, 1, false, -Math.PI, Math.PI * 2), label).position.y = 0.1
      add(new BoxGeometry(0.84, 0.08, 0.12), body).position.y = 0.94
      add(new CylinderGeometry(0.2, 0.2, 0.3, 32), accent).position.y = -0.84
      break
    }
    case 'botol': {
      const { glass, cap } = makeBottle()
      add(glass, body)
      add(cap, accent)
      const label = new MeshStandardMaterial({ map: labelTexture(spec, 1024, 384, wrapLabel(name, 14, 2), 0.16, 0.3), roughness: 0.6 })
      add(new CylinderGeometry(0.376, 0.376, 0.5, 48, 1, true, -Math.PI, Math.PI * 2), label).position.y = 0.42
      group.position.y = -0.6
      group.scale.setScalar(1.35)
      break
    }
    case 'blister': {
      // Upright strip: printed band on top, ten domes facing the camera.
      const { dome, pill, slots } = makeBlister()
      const foil = new MeshStandardMaterial({ color: '#e9ecf4', metalness: 0.12, roughness: 0.42 })
      const clear = new MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, roughness: 0.1 })
      const white = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 })
      add(new RoundedBoxGeometry(1.6, 1.12, 0.03, 2, 0.012), foil)
      const label = new MeshStandardMaterial({ map: labelTexture(spec, 1024, 220, wrapLabel(name, 24, 1), 0), roughness: 0.6 })
      add(new PlaneGeometry(1.5, 0.3), label).position.set(0, 0.39, 0.017)
      // The printed foil back carries the name too.
      const back = new MeshStandardMaterial({ map: labelTexture(spec, 1024, 700, wrapLabel(name, 18, 2), 0.1), roughness: 0.6 })
      const backPlane = add(new PlaneGeometry(1.5, 1.02), back)
      backPlane.position.z = -0.017
      backPlane.rotation.y = Math.PI
      dome.rotateX(Math.PI / 2)
      pill.rotateX(Math.PI / 2)
      pill.rotateY(Math.PI / 2)
      for (const [x, z] of slots) {
        add(dome, clear).position.set(x, -z - 0.12, 0.016)
        add(pill, white).position.set(x, -z - 0.12, 0.04)
      }
      break
    }
  }

  return {
    group,
    dispose() {
      const geos = new Set<{ dispose(): void }>()
      const mats = new Set<Material>()
      group.traverse((o) => {
        if (!(o instanceof Mesh)) return
        geos.add(o.geometry)
        for (const m of [o.material].flat()) mats.add(m)
      })
      geos.forEach((g) => g.dispose())
      mats.forEach((m) => {
        ;(m as MeshStandardMaterial).map?.dispose()
        m.dispose()
      })
    },
  }
}
