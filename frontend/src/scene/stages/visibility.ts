import { clamp, smoothstep } from '../../lib/store'

/** Chapter index of each stage (see lib/store CHAPTERS). Chapter 6 (kunjungi) has no stage of its own. */
export const STAGE_CHAPTER = { desk: 0, orbits: 1, rx: 2, map: 3, stations: 4, chat: 5 } as const
export type StageId = keyof typeof STAGE_CHAPTER

/** How far a stage reaches either side of its chapter before it is fully gone. */
const REACH = 0.75

/** Weight 0..1 of every stage at a (fractional) chapter position. */
/** `out` lets the per-frame caller reuse one object. */
export function stageVisibility(chapter: number, out = {} as Record<StageId, number>): Record<StageId, number> {
  for (const [id, k] of Object.entries(STAGE_CHAPTER) as [StageId, number][]) {
    out[id] = smoothstep(0, 1, clamp(1 - Math.abs(chapter - k) / REACH, 0, 1))
  }
  return out
}

/** Progress of the animations that run inside a chapter while it is scrolled (0..1, station 0..3). */
export function stageProgress(chapter: number, out = { scan: 0, station: 0, chatT: 0 }) {
  out.scan = smoothstep(2.05, 2.45, chapter)
  out.station = clamp((chapter - 3.72) / 0.56, 0, 1) * 3
  out.chatT = smoothstep(4.75, 5.15, chapter)
  return out
}
