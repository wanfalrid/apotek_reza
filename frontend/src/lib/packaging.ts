import { ORBIT_COLORS } from '../scene/orbitStore'
import type { Product } from './shop'

/**
 * Packaging illustration for products without a photo: the shape comes from the unit text the
 * admin entered, the label from the product name. A stand-in until real photos are uploaded.
 */
export type PackagingKind = 'blister' | 'botol' | 'tube' | 'kotak' | 'sachet'

const KIND_BY_WORD: [RegExp, PackagingKind][] = [
  [/strip/, 'blister'],
  [/botol/, 'botol'],
  [/tube/, 'tube'],
  [/kotak|box/, 'kotak'],
  [/sachet|bungkus/, 'sachet'],
]

export function packagingKind(unit: string | null | undefined): PackagingKind {
  const u = (unit ?? '').toLowerCase()
  return KIND_BY_WORD.find(([re]) => re.test(u))?.[1] ?? 'kotak'
}

export type PackagingSpec = {
  kind: PackagingKind
  body: string
  accent: string
  ink: string
  /** Prescription / obat keras: neutral colours, never auto-rotated. */
  neutral: boolean
  lines: string[]
  unit: string
}

const NEUTRAL = { body: '#f2f3f7', accent: '#5f6788' }

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0
  return Math.abs(h)
}

export function packagingSpec(p: Pick<Product, 'slug' | 'name' | 'unit' | 'golongan' | 'requires_prescription'>): PackagingSpec {
  const neutral = p.requires_prescription || p.golongan === 'keras'
  return {
    kind: packagingKind(p.unit),
    body: neutral ? NEUTRAL.body : '#ffffff',
    accent: neutral ? NEUTRAL.accent : ORBIT_COLORS[hash(p.slug) % ORBIT_COLORS.length],
    ink: '#0b1033',
    neutral,
    lines: wrapLabel(p.name, 18, 2),
    unit: wrapLabel(p.unit ?? '', 18, 1)[0] ?? '',
  }
}

/** Word-wraps to at most `maxLines` lines of `maxChars`; the last line ends with "…" when cut. */
export function wrapLabel(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let cur = ''
  let i = 0
  for (; i < words.length; i++) {
    const w = words[i].length > maxChars ? `${words[i].slice(0, maxChars - 1)}…` : words[i]
    const next = cur ? `${cur} ${w}` : w
    if (next.length <= maxChars) {
      cur = next
      continue
    }
    lines.push(cur)
    cur = w
    if (lines.length === maxLines) break
  }
  if (lines.length < maxLines && cur) {
    lines.push(cur)
    cur = ''
  }
  const cut = i < words.length || cur !== ''
  if (cut && lines.length) {
    const last = lines[lines.length - 1]
    lines[lines.length - 1] = (last.length + 1 > maxChars ? last.slice(0, maxChars - 1).trimEnd() : last) + '…'
  }
  return lines
}
