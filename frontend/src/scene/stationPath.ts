import { CatmullRomCurve3, Vector3 } from 'three'

/** Chapter 5: the path the capsule travels; the four stations sit at t = 0, 1/3, 2/3, 1. */
export const STATION_PATH = new CatmullRomCurve3([
  new Vector3(-1.9, -0.9, 0.6),
  new Vector3(-0.9, 0.35, -0.2),
  new Vector3(0.4, -0.35, 0.3),
  new Vector3(1.5, 0.7, -0.4),
])
