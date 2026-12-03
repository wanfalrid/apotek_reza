import { expect, it } from 'vitest'
import { packagingKind, packagingSpec, wrapLabel } from './packaging'

it('maps units', () => {
  expect(packagingKind('strip isi 10')).toBe('blister')
  expect(packagingKind('Botol 60 mL')).toBe('botol')
  expect(packagingKind('tube 50 mL')).toBe('tube')
  expect(packagingKind('kotak isi 50')).toBe('kotak')
  expect(packagingKind('bungkus isi 20')).toBe('sachet')
  expect(packagingKind('sachet')).toBe('sachet')
})

it('unknown or empty unit falls back to kotak', () => {
  for (const u of ['pcs', '', null, undefined, '???']) expect(packagingKind(u)).toBe('kotak')
})

it('same slug, same colour; prescription is neutral', () => {
  const base = { slug: 'paracetamol-500', name: 'Paracetamol 500 mg', unit: 'strip isi 10', golongan: 'bebas' as const, requires_prescription: false }
  expect(packagingSpec(base).accent).toBe(packagingSpec(base).accent)
  expect(packagingSpec(base).neutral).toBe(false)
  expect(packagingSpec({ ...base, golongan: 'keras', requires_prescription: true })).toMatchObject({ neutral: true, accent: '#5f6788' })
})

it('long names wrap to two lines with an ellipsis', () => {
  const l = wrapLabel('Vitamin C 1000 mg Effervescent Rasa Jeruk Isi Sepuluh Tablet', 18, 2)
  expect(l).toHaveLength(2)
  expect(l.every((x) => x.length <= 18)).toBe(true)
  expect(l[1].endsWith('…')).toBe(true)
})

it('short names stay on one line', () => expect(wrapLabel('Antasida', 18, 2)).toEqual(['Antasida']))

it('a word longer than the line is cut with an ellipsis', () => {
  const l = wrapLabel('Klorfeniramin maleat', 12, 2)
  expect(l[0].endsWith('…')).toBe(true)
  expect(l.every((x) => x.length <= 12)).toBe(true)
})

it('a long unit is shortened for the label', () => {
  const s = packagingSpec({ slug: 'x', name: 'X', unit: 'kotak isi 10 strip @ 10 tablet salut', golongan: 'bebas', requires_prescription: false })
  expect(s.unit.length).toBeLessThanOrEqual(18)
  expect(s.unit.endsWith('…')).toBe(true)
})
