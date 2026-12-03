// Catalogue packaging illustrations (stand-in until product photos exist). Runs against the preview:
//   BASE_URL=https://apotekreza-uji.duckdns.org PREVIEW_USER=uji PREVIEW_PASS=… [RESOLVE_IP=43.134.166.162] node katalog.mjs [group]
import { chromium } from 'playwright-core'
import { CHROME, prepareOutput } from './support.mjs'

const BASE = process.env.BASE_URL ?? 'https://apotekreza-uji.duckdns.org'
const out = prepareOutput(import.meta.url)
const only = process.argv[2]
const results = []
const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`)
const host = new URL(BASE).host
const browser = await chromium.launch({
  executablePath: CHROME,
  args: process.env.RESOLVE_IP ? [`--host-resolver-rules=MAP ${host} ${process.env.RESOLVE_IP}`] : [],
})
const credentials = process.env.PREVIEW_USER ? { username: process.env.PREVIEW_USER, password: process.env.PREVIEW_PASS } : undefined
const errors = []
// 1×1 PNG served for the "has a photo" case.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

async function context(viewport = { width: 1366, height: 900 }, extra = {}) {
  const ctx = await browser.newContext({ viewport, httpCredentials: credentials, ...extra })
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
  return ctx
}

/** Rewrites the first product of every /api/products list response. */
async function patchFirstProduct(ctx, patch) {
  await ctx.route('**/api/products?**', async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    if (body.data?.[0]) Object.assign(body.data[0], patch)
    await route.fulfill({ response: res, json: body })
  })
  await ctx.route('**/api/products', async (route) => {
    const res = await route.fetch()
    const body = await res.json()
    if (body.data?.[0]) Object.assign(body.data[0], patch)
    await route.fulfill({ response: res, json: body })
  })
}

const firstCard = (page) => page.locator('main article').first()

const groups = {
  async daftar() {
    const ctx = await context()
    const page = await ctx.newPage()
    const requested = []
    page.on('request', (r) => requested.push(r.url()))
    await page.goto(`${BASE}/produk`)
    await page.locator('main article').first().waitFor({ timeout: 20000 })
    await page.waitForTimeout(1500)
    const cards = await page.locator('main article').count()
    const arts = await page.locator('main article svg[data-kind]').count()
    check('every card without a photo shows a packaging illustration', cards > 0 && arts === cards, `${arts}/${cards}`)
    const kinds = await page.locator('main article svg[data-kind]').evaluateAll((els) => [...new Set(els.map((e) => e.dataset.kind))].sort())
    check('several packaging kinds come from the units', kinds.length >= 3, kinds.join(','))
    check('captioned "Ilustrasi kemasan"', (await page.locator('main [data-illustration-caption]').count()) === cards)
    check('/produk loads no WebGL chunk', !requested.some((u) => /\/assets\/webgl-/.test(u)))
    await page.screenshot({ path: `${out}/daftar.png` })
    await ctx.close()

    const withPhoto = await context()
    await withPhoto.route('**/e2e-photo.png', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }))
    await patchFirstProduct(withPhoto, { image_url: `${BASE}/e2e-photo.png` })
    const p2 = await withPhoto.newPage()
    await p2.goto(`${BASE}/produk`)
    await firstCard(p2).waitFor({ timeout: 20000 })
    await p2.waitForTimeout(1000)
    check('a product with a photo shows the photo, not the illustration',
      (await firstCard(p2).locator('img').count()) === 1 && (await firstCard(p2).locator('svg[data-kind]').count()) === 0)
    await withPhoto.close()

    const broken = await context()
    await broken.route('**/e2e-missing.png', (r) => r.fulfill({ status: 404, body: '' }))
    await patchFirstProduct(broken, { image_url: `${BASE}/e2e-missing.png` })
    const p3 = await broken.newPage()
    await p3.goto(`${BASE}/produk`)
    await firstCard(p3).waitFor({ timeout: 20000 })
    await p3.waitForTimeout(1500)
    check('a photo that fails to load falls back to the illustration', (await firstCard(p3).locator('svg[data-kind]').count()) === 1)
    await broken.close()

    const phone = await context({ width: 390, height: 844 })
    await patchFirstProduct(phone, { name: 'Vitamin C 1000 mg Effervescent Rasa Jeruk Isi Sepuluh Tablet Untuk Daya Tahan Tubuh' })
    const p4 = await phone.newPage()
    await p4.goto(`${BASE}/produk`)
    await firstCard(p4).waitFor({ timeout: 20000 })
    await p4.waitForTimeout(1000)
    const spill = await firstCard(p4).evaluate((el) => {
      const r = el.getBoundingClientRect()
      const svg = el.querySelector('svg[data-kind]')
      const texts = svg ? [...svg.querySelectorAll('text')].map((t) => t.getBoundingClientRect()) : []
      const s = svg?.getBoundingClientRect()
      return { card: el.scrollWidth - el.clientWidth, page: document.documentElement.scrollWidth - innerWidth, outside: texts.filter((t) => s && (t.left < s.left - 1 || t.right > s.right + 1)).length }
    })
    check('390 px, very long name: label stays inside the package, no overflow', spill.card <= 0 && spill.page <= 0 && spill.outside === 0, JSON.stringify(spill))
    await p4.screenshot({ path: `${out}/daftar-hp.png` })
    await phone.close()
  },
}

try {
  for (const [name, fn] of Object.entries(groups)) if (!only || only === name) await fn()
} catch (e) {
  results.push(`FAIL  ${e.message.split('\n')[0]}`)
}
console.log(results.join('\n'))
console.log(`page errors: ${errors.length ? errors.join(' | ') : 'none'}`)
await browser.close()
