import { expect, it } from 'vitest'
import { advanceSceneTime, sceneTime } from './sceneClock'

it('a long sleep between frames moves scene time by one short step only', () => {
  const t0 = sceneTime()
  advanceSceneTime(5)
  expect(sceneTime() - t0).toBeLessThanOrEqual(1 / 20)
})

it('ordinary frames advance by their delta', () => {
  const t0 = sceneTime()
  advanceSceneTime(1 / 60)
  expect(sceneTime() - t0).toBeCloseTo(1 / 60)
})
