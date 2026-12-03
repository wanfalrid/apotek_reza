import { expect, it } from 'vitest'
import { orbitLayout, orbitSlugFor } from './orbits'

const cat = (slug: string, icon = 'tablet', n = 3) => ({ slug, name: slug, icon, products_count: n })

it('empty', () => expect(orbitLayout([])).toEqual([]))
it('six orbits, shares sum to 1, rx has no count', () => {
  const o = orbitLayout([cat('obat-bebas'), cat('obat-resep', 'prescription', 4), cat('a'), cat('b'), cat('c'), cat('d')])
  expect(o).toHaveLength(6)
  expect(o.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1)
  expect(o[1]).toMatchObject({ prescription: true, count: null })
  expect(o[0]).toMatchObject({ prescription: false, count: 3, radius: 1.6 })
})
it('zero products shows no number', () => expect(orbitLayout([cat('x', 'tablet', 0)])[0].count).toBeNull())
it('more than max folds into Lainnya', () => {
  const o = orbitLayout(Array.from({ length: 11 }, (_, i) => cat(`k${i}`)))
  expect(o).toHaveLength(8)
  expect(o[7]).toMatchObject({ slug: 'lainnya', name: 'Lainnya', count: 12 })
})

it('more than max: the prescription category keeps its own orbit and is not summed into Lainnya', () => {
  const cats = Array.from({ length: 10 }, (_, i) => cat(`k${i}`))
  cats[9] = cat('obat-resep', 'prescription', 5)
  const o = orbitLayout(cats)
  expect(o).toHaveLength(8)
  expect(o.some((x) => x.slug === 'obat-resep' && x.prescription && x.count === null)).toBe(true)
  expect(o.find((x) => x.slug === 'lainnya')).toMatchObject({ count: 9 }) // k6, k7, k8 × 3
})

it('a folded category points at the Lainnya orbit', () => {
  const o = orbitLayout(Array.from({ length: 11 }, (_, i) => cat(`k${i}`)))
  expect(orbitSlugFor('k9', o)).toBe('lainnya')
  expect(orbitSlugFor('k2', o)).toBe('k2')
  expect(orbitSlugFor(null, o)).toBeNull()
})
