/**
 * Shared mutable state between the DOM (scroll, pointer) and the WebGL scene.
 * Kept outside React so per-frame reads/writes never trigger re-renders.
 */

export const CHAPTERS = ['hero', 'katalog', 'resep', 'layanan', 'cara-pesan', 'konsultasi', 'kunjungi'] as const
export type ChapterId = (typeof CHAPTERS)[number]
export const LAST_CHAPTER = CHAPTERS.length - 1

/**
 * Scroll position expressed in chapters (0..LAST_CHAPTER).
 * `target` is written by the scroll listener; `current` is eased toward it every frame
 * (inertia), and the scene timeline is driven by `current / LAST_CHAPTER` (0..1).
 */
export const scrollState = {
  target: 0,
  current: 0,
}

/** Hero drag-to-rotate. Offsets in radians, released offsets spring back to 0. */
export const dragState = {
  active: false,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
}

export type ChatTopic = 'penggunaan_obat' | 'dosis' | 'efek_samping' | 'interaksi'

/**
 * What the visitor did in the DOM, read by the 3D stages every frame.
 * Times are performance.now() milliseconds (0 = never).
 */
export const interactState = {
  /** Chapter 1: "Buka kapsul" pressed. */
  openPulse: 0,
  /** Chapter 2: slug of the category card under the pointer or focused. */
  hoverCategory: null as string | null,
  /** Chapter 3: "Pindai resep" pressed. */
  scanAt: null as number | null,
  /** Chapter 4: the home pin on the schematic map, in map units around the pharmacy. */
  homePin: { x: 2.4, z: 1.6 },
  /** Chapter 5: step chosen with the step chips (null = follow the scroll). */
  activeStation: null as number | null,
  /** Chapter 6: topic of the example conversation. */
  chatTopic: 'penggunaan_obat' as ChatTopic,
}

const INTERACT_DEFAULTS = { ...interactState, homePin: { ...interactState.homePin } }

/** Back to the first-visit state (the home page calls this on mount, e.g. after visiting a category). */
export function resetInteractState() {
  Object.assign(interactState, { ...INTERACT_DEFAULTS, homePin: { ...INTERACT_DEFAULTS.homePin } })
}

/** Written by the Director each frame from the canvas aspect ratio. */
export const layout = {
  portrait: false,
  /** 0 on portrait screens (subject stays centred), 1 on wide screens (subject beside the copy). */
  sideScale: 1,
  /** Portrait screens pull the camera back by this factor so the subject fits. */
  distanceScale: 1,
}

export const motion = {
  reduced:
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
}

export const device = {
  /** Phones and tablets: lighter postprocessing and lower pixel ratio. */
  lowPower:
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768),
}

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

export function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Frame-rate independent exponential smoothing factor. */
export function damp(lambda: number, dt: number) {
  return 1 - Math.exp(-lambda * dt)
}
