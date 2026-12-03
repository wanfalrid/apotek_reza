import { expect, it } from 'vitest'
import { orbitLayout } from './orbits'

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
