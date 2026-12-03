import { expect, it } from 'vitest'
import { isWeakDevice } from './weakDevice'

it('weak when memory or cores are low', () => {
  expect(isWeakDevice({ deviceMemory: 2, hardwareConcurrency: 8 })).toBe(true)
  expect(isWeakDevice({ deviceMemory: 8, hardwareConcurrency: 2 })).toBe(true)
})

it('capable, or unknown, is not weak', () => {
  expect(isWeakDevice({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe(false)
  expect(isWeakDevice({})).toBe(false)
})
