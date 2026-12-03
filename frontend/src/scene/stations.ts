import { CatmullRomCurve3, Vector3 } from 'three'
import { interactState } from '../lib/store'
import { sceneState as s } from './timeline'

/** Chapter 5: the path the capsule travels; the four stations sit at t = 0, 1/3, 2/3, 1. */
export const STATION_PATH = new CatmullRomCurve3([
  new Vector3(-1.9, -0.9, 0.6),
  new Vector3(-0.9, 0.35, -0.2),
  new Vector3(0.4, -0.35, 0.3),
  new Vector3(1.5, 0.7, -0.4),
])
export const STATION_T = [0, 1 / 3, 2 / 3, 1]

/** Smoothed station position 0..3 (the chips override the scroll while chosen). */
let current = 0
export function stationPosition(dt: number): { station: number; settling: boolean } {
  const target = interactState.activeStation ?? s.station
  current += (target - current) * (1 - Math.exp(-6 * dt))
  return { station: current, settling: Math.abs(target - current) > 0.005 }
}
export function readStation() {
  return current
}
