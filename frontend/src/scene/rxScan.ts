import { interactState, motion } from '../lib/store'
import { keepAlive } from './frameloop'
import { sceneState as s } from './timeline'

/** Checks a pharmacist makes on a prescription, in scan order (the stamp follows the last one). */
export const RX_CHECKS = [
  { anchor: 'rx.doctor', label: 'Identitas & SIP dokter', at: 0.12, side: 'right' },
  { anchor: 'rx.date', label: 'Tanggal resep', at: 0.3, side: 'right' },
  { anchor: 'rx.items', label: 'Nama, kekuatan, dan jumlah obat', at: 0.48, side: 'right' },
  { anchor: 'rx.usage', label: 'Aturan pakai', at: 0.66, side: 'left' },
  { anchor: 'rx.sign', label: 'Paraf/tanda tangan dokter', at: 0.84, side: 'left' },
] as const
export const RX_STAMP_AT = 0.95
export const SCAN_MS = 3200
/** The scan starts by itself once the sheet is this close to the middle of its chapter. */
const AUTO_START_VIS = 0.8

/**
 * 0..1 progress of the scan. It runs by itself (SCAN_MS) when scrolling reaches the middle of the
 * chapter, or again from "Pindai resep"; the approval then stays until the chapter is left.
 * Reduced motion shows the end state as soon as the chapter is on screen.
 */
export function rxScanProgress(now = performance.now()): number {
  if (s.rxVis < 0.01) {
    interactState.scanAt = null // the next visit scans again
    return 0
  }
  if (motion.reduced) return s.rxVis >= 0.5 ? 1 : 0
  if (interactState.scanAt === null) {
    if (s.rxVis < AUTO_START_VIS) return 0
    interactState.scanAt = now
    keepAlive(SCAN_MS + 600)
  }
  return Math.min(1, Math.max(0, (now - interactState.scanAt) / SCAN_MS))
}

/** Whether the scan is animating right now (the canvas needs frames only then). */
export function rxScanRunning(now = performance.now()): boolean {
  const at = interactState.scanAt
  return !motion.reduced && at !== null && now - at < SCAN_MS // keepAlive(500) covers the final frame
}
