import { expect, it } from 'vitest'
import { stageVisibility } from './visibility'

it('the stage of the current chapter is fully visible', () => expect(stageVisibility(1).orbits).toBe(1))
it('a neighbouring stage is hidden a whole chapter away', () => expect(stageVisibility(1).desk).toBe(0))
it('between chapters both stages are partly visible', () => {
  const v = stageVisibility(0.5)
  expect(v.desk).toBeGreaterThan(0)
  expect(v.desk).toBeLessThan(1)
  expect(v.orbits).toBeGreaterThan(0)
  expect(v.orbits).toBeLessThan(1)
})
it('the last chapter (kunjungi) shows no stage', () => expect(Object.values(stageVisibility(6)).every((w) => w === 0)).toBe(true))
it('a fast jump far away leaves no stage behind', () => expect(stageVisibility(3)).toMatchObject({ desk: 0, orbits: 0, rx: 0, map: 1, stations: 0, chat: 0 }))
