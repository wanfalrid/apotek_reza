import { beforeEach, expect, it, vi } from 'vitest'
import { interactState, motion } from '../lib/store'
import { RX_STAMP_AT, SCAN_MS, rxScanProgress, rxScanRunning } from './rxScan'
import { sceneState as s } from './timeline'

// The auto-start asks the (browser) frame loop for frames.
vi.stubGlobal('requestAnimationFrame', () => 1)

beforeEach(() => {
  interactState.scanAt = null
  motion.reduced = false
  s.rxVis = 0
  rxScanProgress(0) // leaves the chapter: resets
})

it('reaching the middle of the chapter runs the whole check by itself', () => {
  s.rxVis = 1
  rxScanProgress(1000)
  expect(rxScanProgress(1000 + SCAN_MS)).toBeGreaterThanOrEqual(RX_STAMP_AT)
})

it('the approval stays while the sheet fades out', () => {
  s.rxVis = 1
  rxScanProgress(1000)
  s.rxVis = 0.3
  expect(rxScanProgress(1000 + SCAN_MS + 60_000)).toBe(1)
})

it('only the timed scan needs frames; a finished one does not', () => {
  s.rxVis = 1
  rxScanProgress(1000)
  expect(rxScanRunning(1000 + SCAN_MS / 2)).toBe(true)
  expect(rxScanRunning(1000 + SCAN_MS + 100)).toBe(false)
})

it('leaving the chapter resets it for the next visit', () => {
  s.rxVis = 1
  rxScanProgress(1000)
  s.rxVis = 0
  rxScanProgress(5000)
  s.rxVis = 0.6 // coming back, not yet at the middle
  expect(rxScanProgress(6000)).toBe(0)
})
