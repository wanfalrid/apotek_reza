import { CanvasTexture, SRGBColorSpace } from 'three'

/**
 * A stylised town map in the brand palette, drawn once. Not a real map: winding roads, blocks,
 * a river and a few green patches, fading out towards the edges.
 */
export function makeMapTexture(size = 1024) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

  g.fillStyle = '#e3e7f2'
  g.fillRect(0, 0, size, size)
  // Blocks
  for (let i = 0; i < 260; i++) {
    const x = rand() * size, y = rand() * size, w = 18 + rand() * 46, h = 14 + rand() * 40
    g.fillStyle = rand() < 0.12 ? 'rgba(11,107,47,0.13)' : 'rgba(0,1,156,0.06)'
    g.fillRect(x, y, w, h)
  }
  // River
  g.strokeStyle = 'rgba(61,79,224,0.22)'
  g.lineWidth = 26
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(-20, size * 0.18)
  g.bezierCurveTo(size * 0.3, size * 0.32, size * 0.42, size * 0.05, size * 0.7, size * 0.28)
  g.bezierCurveTo(size * 0.88, size * 0.4, size * 0.9, size * 0.7, size + 20, size * 0.76)
  g.stroke()
  // Main roads and streets
  const road = (w: number, a: number) => {
    g.strokeStyle = `rgba(255,255,255,${a})`
    g.lineWidth = w
    g.beginPath()
    const vertical = rand() < 0.5
    const p0 = rand() * size
    g.moveTo(vertical ? p0 : -10, vertical ? -10 : p0)
    g.bezierCurveTo(
      vertical ? p0 + (rand() - 0.5) * 300 : size * 0.33, vertical ? size * 0.33 : p0 + (rand() - 0.5) * 300,
      vertical ? p0 + (rand() - 0.5) * 300 : size * 0.66, vertical ? size * 0.66 : p0 + (rand() - 0.5) * 300,
      vertical ? p0 + (rand() - 0.5) * 200 : size + 10, vertical ? size + 10 : p0 + (rand() - 0.5) * 200,
    )
    g.stroke()
  }
  for (let i = 0; i < 26; i++) road(3 + rand() * 3, 0.9)
  for (let i = 0; i < 5; i++) road(12, 1)
  // Fade to transparent at the edges.
  g.globalCompositeOperation = 'destination-in'
  const fade = g.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size / 2)
  fade.addColorStop(0, 'rgba(0,0,0,1)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = fade
  g.fillRect(0, 0, size, size)

  const tex = new CanvasTexture(c)
  tex.colorSpace = SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
