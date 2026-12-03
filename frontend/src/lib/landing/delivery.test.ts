import { expect, it } from 'vitest'
import { pinDistanceKm, shippingEstimate } from './delivery'

const S = { radiusKm: 10, flat: 5000, perKm: 1500 }

it('fee rounds km up', () => expect(shippingEstimate(3.2, S)).toEqual({ within: true, fee: 11000 }))
it('edge of radius is within', () => expect(shippingEstimate(10, S)).toEqual({ within: true, fee: 20000 }))
it('outside radius', () => expect(shippingEstimate(10.01, S)).toEqual({ within: false, fee: null }))
it('pin distance uses map scale', () => expect(pinDistanceKm({ x: 3, z: 4 })).toBe(6.25))
it('pin distance follows the scale the map was drawn at', () => expect(pinDistanceKm({ x: 3, z: 4 }, 2)).toBe(10))
