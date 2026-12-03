import { interactState } from '../lib/store'

const OPEN_MS = 600
const HOLD_MS = 1600
const CLOSE_MS = 800
export const PULSE_MS = OPEN_MS + HOLD_MS + CLOSE_MS

const ease = (x: number) => 1 - (1 - x) ** 3

/** 0..1 envelope of the last "Buka kapsul": opens, holds, closes. */
export function openPulse(now = performance.now()): number {
  const age = now - interactState.openPulse
  if (!interactState.openPulse || age < 0 || age > PULSE_MS) return 0
  if (age < OPEN_MS) return ease(age / OPEN_MS)
  if (age < OPEN_MS + HOLD_MS) return 1
  return 1 - ease((age - OPEN_MS - HOLD_MS) / CLOSE_MS)
}
