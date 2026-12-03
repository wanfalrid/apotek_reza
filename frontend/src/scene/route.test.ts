import { expect, it } from 'vitest'
import { makeRouteGeometry, setRoute } from './route'

it('moving the pin updates the route in place (no new GPU buffers)', () => {
  const g = makeRouteGeometry()
  const pos = g.getAttribute('position')
  const dist = g.getAttribute('lineDistance')
  setRoute(g, 3, 4)
  setRoute(g, 6, 8)
  expect(g.getAttribute('position')).toBe(pos)
  expect(g.getAttribute('lineDistance')).toBe(dist)
  expect(pos.getX(1)).toBe(6)
  expect(pos.getZ(1)).toBe(8)
  expect(dist.getX(1)).toBeCloseTo(10)
})
