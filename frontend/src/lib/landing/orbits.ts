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
    const rest = list.slice(max - 1)
    list = [
      ...list.slice(0, max - 1),
      { slug: 'lainnya', name: 'Lainnya', icon: null, products_count: rest.reduce((s, c) => s + (c.products_count ?? 0), 0) },
    ]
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
