/** Chapter 5 station state (no three.js: the page reads it). The path itself is in stationPath.ts. */
import { interactState, motion } from '../lib/store'
import { sceneState as s } from './timeline'

export const STATION_T = [0, 1 / 3, 2 / 3, 1]

/** Smoothed station position 0..3 (the chips override the scroll while chosen). */
let current = 0
export function stationPosition(dt: number): { station: number; settling: boolean } {
  const target = interactState.activeStation ?? s.station
  current = motion.reduced ? target : current + (target - current) * (1 - Math.exp(-6 * dt))
  return { station: current, settling: Math.abs(target - current) > 0.005 }
}
export function readStation() {
  return current
}
