/**
 * A generic prescription sheet, drawn on a canvas. Deliberately contains NO medicine names or doses:
 * only field labels, abstract handwriting strokes and a scribbled signature.
 */
function scribble(g: CanvasRenderingContext2D, x: number, y: number, w: number, seed: number, amp = 7) {
  g.beginPath()
  g.moveTo(x, y)
  let r = seed
  const rand = () => ((r = (r * 16807) % 2147483647) / 2147483647)
  for (let px = x; px < x + w; px += 9) g.quadraticCurveTo(px + 4, y + (rand() - 0.5) * amp * 2, px + 9, y + (rand() - 0.5) * amp)
  g.stroke()
}

export function drawPrescription(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = '#fdfcf8'
  g.fillRect(0, 0, w, h)
  // Letterhead
  g.fillStyle = '#00019c'
  g.fillRect(0, 0, w, 10)
  g.fillStyle = '#0b1033'
  g.font = `600 ${w * 0.05}px system-ui, sans-serif`
  g.fillText('dr. ____________________', w * 0.08, h * 0.1)
  g.font = `${w * 0.034}px system-ui, sans-serif`
  g.fillStyle = '#5f6788'
  g.fillText('SIP. ________________   Praktik: ____________', w * 0.08, h * 0.145)
  g.strokeStyle = 'rgba(11,16,51,0.25)'
  g.lineWidth = 2
  g.beginPath(); g.moveTo(w * 0.08, h * 0.175); g.lineTo(w * 0.92, h * 0.175); g.stroke()
  g.fillText('Tanggal: ____________', w * 0.55, h * 0.225)

  // R/ items as handwriting strokes
  g.fillStyle = '#0b1033'
  g.font = `italic 700 ${w * 0.085}px Georgia, serif`
  g.fillText('R/', w * 0.08, h * 0.33)
  g.strokeStyle = '#1f2bd6'
  g.lineWidth = 3
  g.lineCap = 'round'
  ;[0.33, 0.43, 0.53].forEach((y, i) => {
    scribble(g, w * 0.24, h * y, w * (0.5 - i * 0.07), 11 + i * 7)
    scribble(g, w * 0.24, h * (y + 0.045), w * 0.28, 31 + i * 5, 5)
  })
  // Usage line
  g.fillStyle = '#0b1033'
  g.font = `italic 700 ${w * 0.06}px Georgia, serif`
  g.fillText('S.', w * 0.08, h * 0.68)
  scribble(g, w * 0.2, h * 0.68, w * 0.45, 91)

  // Patient + signature
  g.fillStyle = '#5f6788'
  g.font = `${w * 0.034}px system-ui, sans-serif`
  g.fillText('Pro: ____________________   Umur: ______', w * 0.08, h * 0.8)
  g.strokeStyle = '#0b1033'
  g.lineWidth = 2.5
  scribble(g, w * 0.6, h * 0.9, w * 0.26, 57, 16)
  g.fillText('Paraf / tanda tangan', w * 0.6, h * 0.95)
}

/** The "Disetujui apoteker" stamp (red is an accent: used for this one mark only). */
export function drawStamp(g: CanvasRenderingContext2D, w: number, h: number) {
  g.clearRect(0, 0, w, h)
  g.strokeStyle = '#c10000'
  g.fillStyle = '#c10000'
  g.lineWidth = 10
  g.beginPath()
  g.roundRect(10, 10, w - 20, h - 20, 28)
  g.stroke()
  g.textAlign = 'center'
  g.font = `800 ${h * 0.3}px system-ui, sans-serif`
  g.fillText('DISETUJUI', w / 2, h * 0.5)
  g.font = `600 ${h * 0.17}px system-ui, sans-serif`
  g.fillText('APOTEKER', w / 2, h * 0.78)
}
