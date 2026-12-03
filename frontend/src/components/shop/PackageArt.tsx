import { useId, type ReactNode } from 'react'
import { wrapLabel, type PackagingSpec } from '../../lib/packaging'

/**
 * Static packaging illustration (SVG, 200×200 view box) drawn from a PackagingSpec: shaded so it
 * reads as an object, with the product name and unit printed on the label. No WebGL.
 */
/** decorative: the caption and the product name next to it already say what this is (aria-hidden). */
export function PackageArt({ spec, name, className = '', decorative = false }: { spec: PackagingSpec; name: string; className?: string; decorative?: boolean }) {
  const id = useId().replace(/:/g, '')
  const g = (k: string) => `${id}-${k}`
  return (
    <svg
      viewBox="0 0 200 200"
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': `Ilustrasi kemasan ${name}` })}
      data-kind={spec.kind}
      className={className}
    >
      <defs>
        <linearGradient id={g('face')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={spec.body} />
          <stop offset="1" stopColor={shade(spec.body, -0.06)} />
        </linearGradient>
        <linearGradient id={g('side')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={shade(spec.body, -0.12)} />
          <stop offset="1" stopColor={shade(spec.body, -0.2)} />
        </linearGradient>
        <linearGradient id={g('accent')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={spec.accent} />
          <stop offset="1" stopColor={shade(spec.accent, -0.18)} />
        </linearGradient>
        <radialGradient id={g('shadow')}>
          <stop offset="0" stopColor="#0b1033" stopOpacity="0.22" />
          <stop offset="1" stopColor="#0b1033" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g('gloss')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx="100" cy="178" rx="70" ry="9" fill={`url(#${g('shadow')})`} />
      {DRAW[spec.kind]({ spec, name, g })}
    </svg>
  )
}

type Draw = (a: { spec: PackagingSpec; name: string; g: (k: string) => string }) => ReactNode

/** Name lines and unit, centred at (cx, y). */
function Label({ spec, cx, y, size = 10.5 }: { spec: PackagingSpec; cx: number; y: number; size?: number }) {
  return (
    <g fill={spec.ink} textAnchor="middle" fontFamily="system-ui, sans-serif">
      {spec.lines.map((l, i) => (
        <text key={i} x={cx} y={y + i * (size + 2.5)} fontSize={size} fontWeight="700">
          {l}
        </text>
      ))}
      <text x={cx} y={y + spec.lines.length * (size + 2.5) + 2} fontSize={size * 0.78} fontWeight="500" opacity="0.75">
        {spec.unit}
      </text>
    </g>
  )
}

const DRAW: Record<PackagingSpec['kind'], Draw> = {
  kotak: ({ spec, g }) => (
    <g>
      <path d="M38 52 L58 38 L176 38 L156 52 Z" fill={shade(spec.body, -0.03)} />
      <path d="M156 52 L176 38 L176 156 L156 170 Z" fill={`url(#${g('side')})`} />
      <rect data-face x="38" y="52" width="118" height="118" fill={`url(#${g('face')})`} />
      <rect x="38" y="52" width="118" height="16" fill={`url(#${g('accent')})`} />
      <rect x="38" y="154" width="118" height="5" fill={`url(#${g('accent')})`} opacity="0.6" />
      <Label spec={spec} cx={97} y={100} />
    </g>
  ),
  // The foil strip has room for one line: the name is wrapped to a single, wider line.
  blister: ({ spec, name, g }) => (
    <g transform="rotate(-8 100 110)">
      <rect data-face x="22" y="60" width="156" height="102" rx="10" fill="#dfe3ee" />
      <rect x="22" y="60" width="156" height="102" rx="10" fill={`url(#${g('gloss')})`} opacity="0.6" />
      <rect x="22" y="60" width="156" height="38" rx="10" fill={`url(#${g('face')})`} />
      <rect x="22" y="96" width="156" height="4" fill={`url(#${g('accent')})`} />
      {Array.from({ length: 10 }, (_, i) => {
        const cx = 42 + (i % 5) * 29
        const cy = 117 + Math.floor(i / 5) * 27
        return (
          <g key={i}>
            <ellipse cx={cx} cy={cy} rx="11" ry="8.5" fill="#f7f8fc" stroke="#c9cfdf" strokeWidth="1" />
            <ellipse cx={cx - 3} cy={cy - 3} rx="4" ry="2.4" fill="#fff" />
          </g>
        )
      })}
      <Label spec={{ ...spec, lines: wrapLabel(name, 24, 1) }} cx={100} y={77} size={10} />
    </g>
  ),
  botol: ({ spec, g }) => (
    <g>
      <rect x="80" y="22" width="40" height="22" rx="4" fill={`url(#${g('accent')})`} />
      <path d="M86 44 H114 V54 Q144 62 144 84 V164 Q144 172 136 172 H64 Q56 172 56 164 V84 Q56 62 86 54 Z" fill={`url(#${g('face')})`} stroke={shade(spec.body, -0.14)} />
      <rect data-face x="56" y="92" width="88" height="58" fill={spec.body} />
      <rect x="56" y="92" width="88" height="6" fill={`url(#${g('accent')})`} />
      <rect x="62" y="70" width="10" height="92" rx="5" fill={`url(#${g('gloss')})`} />
      <Label spec={spec} cx={100} y={114} size={9.5} />
    </g>
  ),
  tube: ({ spec, g }) => (
    <g transform="rotate(-12 100 110)">
      <rect x="20" y="92" width="22" height="36" rx="5" fill={`url(#${g('accent')})`} />
      <path data-face d="M42 86 H160 L176 82 V138 L160 134 H42 Z" fill={`url(#${g('face')})`} stroke={shade(spec.body, -0.14)} />
      <path d="M160 86 L176 82 V138 L160 134 Z" fill={`url(#${g('side')})`} />
      <rect x="42" y="86" width="118" height="5" fill={`url(#${g('accent')})`} />
      <rect x="46" y="96" width="110" height="8" rx="4" fill={`url(#${g('gloss')})`} />
      <Label spec={spec} cx={100} y={spec.lines.length > 1 ? 103 : 110} size={9} />
    </g>
  ),
  sachet: ({ spec, g }) => (
    <g>
      <path data-face d={`M40 50 ${zigzag(40, 160, 50, -1)} L160 160 ${zigzag(160, 40, 160, 1)} Z`} fill={`url(#${g('face')})`} stroke={shade(spec.body, -0.14)} />
      <rect x="40" y="58" width="120" height="14" fill={`url(#${g('accent')})`} />
      <rect x="40" y="142" width="120" height="8" fill={`url(#${g('accent')})`} opacity="0.5" />
      <rect x="48" y="78" width="104" height="6" rx="3" fill={`url(#${g('gloss')})`} />
      <Label spec={spec} cx={100} y={104} />
    </g>
  ),
}

/** Crimped edge from x0 to x1 at height y (teeth point up with dir −1, down with +1). */
function zigzag(x0: number, x1: number, y: number, dir: number) {
  const n = 12
  let d = ''
  for (let i = 1; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n
    const xm = x0 + ((x1 - x0) * (i - 0.5)) / n
    d += `L${xm} ${y + dir * 4} L${x} ${y} `
  }
  return d
}

/** Lightens (amount > 0) or darkens (< 0) a #rrggbb colour. */
function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.round(Math.min(255, Math.max(0, amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)))
  const r = ch((n >> 16) & 255), gg = ch((n >> 8) & 255), b = ch(n & 255)
  return `#${((r << 16) | (gg << 8) | b).toString(16).padStart(6, '0')}`
}
