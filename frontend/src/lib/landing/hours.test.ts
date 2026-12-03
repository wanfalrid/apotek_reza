import { expect, it } from 'vitest'
import { openStatus } from './hours'

// 2026-12-02 is a Wednesday.
const H = [null, ...Array(5).fill({ open: '08:00', close: '21:00' }), { open: '08:00', close: '15:00' }]
const wib = (s: string) => new Date(`${s}+07:00`)

it('unknown until confirmed', () => expect(openStatus(H, false, wib('2026-12-02T10:00'))).toEqual({ state: 'unknown' }))
it('open now', () => expect(openStatus(H, true, wib('2026-12-02T10:00'))).toEqual({ state: 'open', closesAt: '21.00' }))
it('closed tonight → besok', () =>
  expect(openStatus(H, true, wib('2026-12-02T22:30'))).toEqual({ state: 'closed', nextOpening: 'besok pukul 08.00' }))
it('early morning → hari ini', () =>
  expect(openStatus(H, true, wib('2026-12-02T06:00'))).toEqual({ state: 'closed', nextOpening: 'hari ini pukul 08.00' }))
it('Saturday after 15:00 skips closed Sunday', () =>
  expect(openStatus(H, true, wib('2026-12-05T16:00'))).toEqual({ state: 'closed', nextOpening: 'Senin pukul 08.00' }))
it('never open', () => expect(openStatus(Array(7).fill(null), true, wib('2026-12-02T10:00'))).toEqual({ state: 'closed', nextOpening: null }))
