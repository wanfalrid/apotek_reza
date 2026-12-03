import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import type { Product } from '../../lib/shop'
import { ProductImage } from './ProductImage'

const product = {
  id: 1, name: 'Paracetamol 500 mg tablet', slug: 'paracetamol-500', golongan: 'bebas', golongan_label: 'Obat bebas',
  requires_prescription: false, price: 3000, stock: 5, in_stock: true, unit: 'strip isi 10', image_url: null,
} as Product

it('small thumbnails (cart) show the caption below the image, visibly', () => {
  const html = renderToStaticMarkup(<ProductImage product={product} caption="below" />)
  expect(html).toMatch(/<p[^>]*data-illustration-caption(?![^>]*sr-only)[^>]*>Ilustrasi kemasan<\/p>/)
})

it('a product with a photo has no illustration caption', () => {
  const html = renderToStaticMarkup(<ProductImage product={{ ...product, image_url: '/a.png' }} caption="below" />)
  expect(html).not.toContain('Ilustrasi kemasan')
})

it('the drawing is decorative where the caption and the product name are already read', () => {
  const html = renderToStaticMarkup(<ProductImage product={product} />)
  expect(html).toMatch(/<svg[^>]*aria-hidden="true"/)
  expect(html).not.toMatch(/<svg[^>]*role="img"/)
})
