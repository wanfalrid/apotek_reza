/** Layout of the category orbits in chapter 2: one ring per active category, from the admin's list. */

export type OrbitCategory = { slug: string; name: string; icon: string | null; products_count?: number }
export type Orbit = {
  slug: string
  name: string
  icon: string | null
  /** Product count to show; null for prescription categories (never promoted) and empty ones. */
  count: number | null
  prescription: boolean
  radius: number
  tilt: number
  phase: number
  colorIndex: number
  /** Fraction of the granules that join this orbit; all shares add up to 1. */
  share: number
}

const GOLDEN_ANGLE = 2.399963

export const isPrescriptionCategory = (c: { slug: string; icon: string | null }) => c.icon === 'prescription' || c.slug === 'obat-resep'

export function orbitLayout(categories: OrbitCategory[], max = 8): Orbit[] {
  let list = categories
  if (list.length > max) {
    // The prescription category always keeps its own (red) orbit; the others beyond the limit fold
    // into "Lainnya", whose count therefore never includes prescription products.
    const room = max - 1 - list.filter(isPrescriptionCategory).length
    const kept: OrbitCategory[] = []
    const rest: OrbitCategory[] = []
    for (const c of list) {
      if (isPrescriptionCategory(c) || kept.filter((k) => !isPrescriptionCategory(k)).length < room) kept.push(c)
      else rest.push(c)
    }
    list = [...kept, { slug: 'lainnya', name: 'Lainnya', icon: null, products_count: rest.reduce((s, c) => s + (c.products_count ?? 0), 0) }]
  }

  return list.map((c, i) => {
    const prescription = isPrescriptionCategory(c)
    return {
      slug: c.slug,
      name: c.name,
      icon: c.icon,
      count: prescription || !c.products_count ? null : c.products_count,
      prescription,
      radius: 1.6 + i * 0.42,
      tilt: (i % 2 === 0 ? 1 : -1) * (0.18 + 0.06 * i),
      phase: i * GOLDEN_ANGLE,
      colorIndex: i,
      share: 1 / list.length,
    }
  })
}

/** The orbit a category card lights up: its own, or "Lainnya" when it was folded into it. */
export function orbitSlugFor(slug: string | null, orbits: Orbit[]): string | null {
  if (!slug || orbits.some((o) => o.slug === slug)) return slug
  return orbits.some((o) => o.slug === 'lainnya') ? 'lainnya' : slug
}
