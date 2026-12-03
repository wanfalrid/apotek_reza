import { interactState, motion } from '../lib/store'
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

/**
 * 0..1 progress of the scan: driven by scrolling into the chapter, or replayed by "Pindai resep".
 * Reduced motion shows the end state as soon as the chapter is on screen.
 */
export function rxScanProgress(now = performance.now()): number {
  if (s.rxVis < 0.5) return 0
  if (motion.reduced) return 1
  if (interactState.scanAt) {
    const age = now - interactState.scanAt
    if (age >= 0 && age < SCAN_MS + 4000) return Math.min(1, age / SCAN_MS)
  }
  return s.scan
}
