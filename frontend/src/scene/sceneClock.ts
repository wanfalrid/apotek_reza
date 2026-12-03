/**
 * Scene time in seconds. Advances by each frame's delta, capped, so that waking the on-demand
 * frame loop after a pause continues the idle motion instead of jumping (R3F's clock keeps
 * running in real time while no frames are rendered).
 */
let t = 0

export function advanceSceneTime(dt: number) {
  t += Math.min(dt, 1 / 20)
}

export function sceneTime() {
  return t
}
