import { BoxGeometry, CanvasTexture, CapsuleGeometry, CylinderGeometry, LatheGeometry, SRGBColorSpace, SphereGeometry, Vector2 } from 'three'

/** Procedural props for the opening "meja racik" (no model files). */

const lathe = (pts: [number, number][], segments = 48) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), segments)

/** Mortar bowl (open, thick rim) and pestle. */
export function makeMortar() {
  const bowl = lathe([
    [0, 0], [0.42, 0], [0.5, 0.05], [0.62, 0.3], [0.66, 0.55], [0.6, 0.58], [0.52, 0.33], [0.36, 0.14], [0, 0.12],
  ])
  const pestle = new CapsuleGeometry(0.09, 0.85, 6, 20)
  return { bowl, pestle }
}

/** Blister: foil tray, 2×5 clear domes, a small capsule in each. */
export function makeBlister() {
  const tray = new BoxGeometry(1.5, 0.03, 0.72)
  const dome = new SphereGeometry(0.11, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)
  dome.scale(1, 0.8, 1.6)
  const pill = new CapsuleGeometry(0.055, 0.16, 4, 12)
  pill.rotateX(Math.PI / 2)
  const slots: [number, number][] = []
  for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) slots.push([-0.56 + c * 0.28, -0.17 + r * 0.34])
  return { tray, dome, pill, slots }
}

/** Amber medicine bottle with a white cap. */
export function makeBottle() {
  const glass = lathe([
    [0, 0], [0.34, 0], [0.37, 0.04], [0.37, 0.78], [0.3, 0.92], [0.18, 0.98], [0.18, 1.06], [0, 1.06],
  ])
  const cap = new CylinderGeometry(0.21, 0.21, 0.2, 32)
  cap.translate(0, 1.14, 0)
  return { glass, cap }
}

/** Measuring spoon: shallow bowl and a flat handle. */
export function makeSpoon() {
  const bowl = lathe([[0, 0], [0.16, 0.01], [0.2, 0.08], [0.18, 0.1], [0.13, 0.04], [0, 0.03]], 32)
  const handle = new BoxGeometry(0.7, 0.025, 0.09)
  handle.translate(0.52, 0.07, 0)
  return { bowl, handle }
}

/**
 * Work-mat texture: a fine blue grid on the studio colour that fades out radially, so the mat reads
 * as a soft floor around the capsule and never draws hard lines behind the page text.
 */
export function makeMatTexture() {
  const size = 1024
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  g.clearRect(0, 0, size, size)
  for (let i = 0; i <= 40; i++) {
    const p = (i / 40) * size
    g.strokeStyle = i % 5 === 0 ? 'rgba(0,1,156,0.30)' : 'rgba(0,1,156,0.12)'
    g.lineWidth = i % 5 === 0 ? 2 : 1
    g.beginPath(); g.moveTo(p, 0); g.lineTo(p, size); g.stroke()
    g.beginPath(); g.moveTo(0, p); g.lineTo(size, p); g.stroke()
  }
  // Radial fade: keep the centre, dissolve towards the edges.
  g.globalCompositeOperation = 'destination-in'
  const fade = g.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size / 2)
  fade.addColorStop(0, 'rgba(0,0,0,1)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, size, size)
  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Soft round shadow, multiplied under objects that sit on the mat. */
export function makeShadowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64)
  grad.addColorStop(0, 'rgba(11,16,51,0.42)')
  grad.addColorStop(1, 'rgba(11,16,51,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return new CanvasTexture(c)
}
