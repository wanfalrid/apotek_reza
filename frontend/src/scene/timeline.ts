import { gsap } from 'gsap'
import { LAST_CHAPTER } from '../lib/store'

/**
 * Everything the scroll story animates. The paused GSAP timeline below writes into this object;
 * the scene components read it every frame.
 *
 * Camera position is an orbit around the origin: r * (sinθ·cosφ, sinφ, cosθ·cosφ).
 * `r` may go negative: that is how the camera dives through the capsule (chapter 2) and ends up
 * behind it. While `ahead` is 1 the camera looks along -Z rotated by `turn` instead of at the
 * origin; turning by π is the "look back" at chapter 3 without a look-at flip.
 */
export const sceneState = {
  // capsule
  open: 0, // distance each half moves away from the centre (world units)
  tilt: 0.52, // rotation around Z (rad)
  wobble: 1, // amplitude of the idle yaw oscillation
  capX: 0,
  capY: 0,
  capZ: 0,
  capScale: 1,
  // granules
  spill: 0, // 0 = inside the capsule, 1 = floating cloud / tunnel
  ring: 0, // 1 = orbit ring around the capsule (delivery radius)
  // camera
  camR: 9,
  camTheta: 0,
  camPhi: 0.3, // chapter 1 looks down at the work mat a little
  ahead: 0,
  turn: 0,
  offsetX: 0.7, // horizontal screen offset of the subject (+ = subject to the right)
  lift: 1, // portrait screens only: raise the subject above the hero copy
  // lens
  focus: 9,
  bokeh: 2,
  // stages: written every frame by the Director from the chapter position (stages/visibility.ts),
  // not by the timeline, so a fast jump never leaves a stage half-visible.
  deskVis: 1,
  orbitsVis: 0,
  rxVis: 0,
  mapVis: 0,
  stationsVis: 0,
  chatVis: 0,
  scan: 0, // chapter 3: scan sweep progress 0..1
  station: 0, // chapter 5: position along the four stations 0..3
  chatT: 0, // chapter 6: conversation progress 0..1
}

export type SceneState = typeof sceneState

const E = 'sine.inOut'

export function buildSceneTimeline(s: SceneState) {
  const tl = gsap.timeline({ paused: true, defaults: { ease: E } })

  // 0 → 1  Katalog: the capsule opens, granules drift out. Subject moves right of the card grid.
  tl.to(s, { open: 1, spill: 1, tilt: 0.3, camR: 9.6, camPhi: 0.06, offsetX: 1.9, focus: 9.6, duration: 1 }, 0)
  tl.to(s, { lift: 0, duration: 0.6 }, 0)

  // 1 → 2  Resep: align the gap with the lens, then dive straight through it.
  tl.to(s, { tilt: 0, open: 1.25, camPhi: 0, offsetX: 0, wobble: 0, duration: 0.35, ease: 'power2.inOut' }, 1)
  tl.to(s, { ahead: 1, duration: 0.1, ease: 'none' }, 1.3)
  tl.to(s, { camR: -4.5, duration: 0.6, ease: 'power2.inOut' }, 1.4)
  tl.to(s, { focus: 8.2, bokeh: 2.4, duration: 0.5 }, 1.5) // the prescription sheet (stages/RxSheetStage RX_DISTANCE)

  // 2 → 3  Ambil atau kirim: turn around and rise; granules settle into an orbit ring.
  tl.to(s, { turn: Math.PI, duration: 0.7 }, 2)
  tl.to(s, { camR: -9.8, duration: 0.8 }, 2)
  tl.to(s, { camPhi: -0.55, duration: 0.7 }, 2.1)
  tl.to(s, { ahead: 0, duration: 0.4 }, 2.55)
  tl.to(s, { ring: 1, duration: 0.8 }, 2.2)
  tl.to(s, { open: 0.6, wobble: 0.3, duration: 1 }, 2)
  tl.to(s, { focus: 9.8, bokeh: 2, duration: 0.7 }, 2.3)
  tl.to(s, { offsetX: 2.3, duration: 0.4 }, 2.6)

  // 3 → 4  Cara pesan: swing back to the front, granules return, capsule closes.
  tl.to(s, { camTheta: Math.PI, camPhi: -0.06, tilt: 0.45, offsetX: -1.8, wobble: 0.8, duration: 1 }, 3)
  tl.to(s, { spill: 0, duration: 0.6 }, 3)
  tl.to(s, { ring: 0, duration: 0.8 }, 3.05)
  tl.to(s, { open: 0, duration: 0.6, ease: 'power2.inOut' }, 3.4)

  // 4 → 5  Konsultasi: the capsule drifts to the right of the copy; chat bubbles gather around it.
  tl.to(s, { offsetX: 1.7, tilt: 0.22, camR: 8.6, camPhi: 0.04, wobble: 0.6, focus: 8.6, duration: 1 }, 4)

  // 5 → 6  Kunjungi: the capsule recedes into the background, out of focus, clear of the
  // centred call to action and the footer that slides in below. The camera looks from behind
  // since chapter 3 (camTheta = π), so screen-right is world −x and "further away" is world +z.
  tl.to(s, { capX: -4.4, capY: 0.9, capZ: 7, capScale: 0.9, tilt: 0.6, offsetX: 1, wobble: 0.5, camR: 9, focus: 5, bokeh: 2.5, duration: 1 }, 5)

  // Pin the total length to exactly one unit per chapter.
  tl.set({}, {}, LAST_CHAPTER)
  return tl
}
