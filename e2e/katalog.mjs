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
  async detail() {
    const yaw = (page) => page.locator('[data-yaw]').getAttribute('data-yaw').then(Number)
    const ctx = await context()
    const page = await ctx.newPage()
    await page.goto(`${BASE}/produk`)
    const list = await page.evaluate(async () => (await fetch('/api/products?per_page=48')).json())
    const free = list.data.find((p) => !p.requires_prescription && !p.image_url)
    const rx = list.data.find((p) => p.requires_prescription && !p.image_url)
    await page.goto(`${BASE}/produk/${free.slug}`)
    const canvas = page.locator('[data-yaw] canvas')
    const shown = await canvas.waitFor({ timeout: 10000 }).then(() => true, () => false)
    check('product page shows the 3D package', shown, free.slug)
    if (!shown) return
    check('captioned "Ilustrasi kemasan"', await page.getByText('Ilustrasi kemasan').first().isVisible())
    await page.waitForTimeout(1500)
    const box = await page.locator('[data-yaw]').boundingBox()
    const y0 = await yaw(page)
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width / 2 + i * 20, box.y + box.height / 2)
    await page.mouse.up()
    await page.waitForTimeout(300)
    const y1 = await yaw(page)
    check('dragging rotates the package', Math.abs(y1 - y0) > 20, `${y0}° → ${y1}°`)
    await page.locator('[data-yaw]').focus()
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(300)
    const y2 = await yaw(page)
    check('arrow keys rotate the package', Math.abs(y2 - y1) > 10, `${y1}° → ${y2}°`)
    await page.screenshot({ path: `${out}/detail.png` })

    if (rx) {
      // Going from one product page to another (history jump keeps the same page component).
      await page.evaluate((slug) => { history.pushState({}, '', `/produk/${slug}`); dispatchEvent(new PopStateEvent('popstate')) }, rx.slug)
      await page.waitForTimeout(500)
      await page.locator('[data-yaw] canvas').waitFor({ timeout: 10000 }).catch(() => {})
      const label = await page.locator('[data-yaw]').getAttribute('aria-label').catch(() => '')
      check('another product: the viewer shows the new product', label?.includes(rx.name), label ?? '')
      await page.waitForTimeout(1500)
      const r0 = await yaw(page)
      await page.mouse.move(5, 5)
      await page.waitForTimeout(2000)
      check('prescription product does not rotate by itself', (await yaw(page)) === r0, `${r0}° → ${await yaw(page)}°`)
    } else check('prescription product available for the check', false, 'none without photo')
    await ctx.close()

    const noGl = await context()
    await noGl.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) ? null : orig.call(this, type, ...a) }
    })
    const p2 = await noGl.newPage()
    await p2.goto(`${BASE}/produk/${free.slug}`)
    await p2.locator('main h1').waitFor()
    await p2.waitForTimeout(2500)
    check('without WebGL: the static illustration stays', (await p2.locator('main svg[data-kind]').count()) === 1 && (await p2.locator('[data-yaw]').count()) === 0)
    await noGl.close()

    const phone = await context({ width: 390, height: 844 })
    const p3 = await phone.newPage()
    await p3.goto(`${BASE}/produk/${free.slug}`)
    await p3.locator('main h1').waitFor()
    await p3.waitForTimeout(3000)
    const over = await p3.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    check('390 px: no horizontal overflow on the product page', over <= 0, `${over}`)
    await p3.screenshot({ path: `${out}/detail-hp.png` })
    await phone.close()
  },
  // Screenshots of one product per packaging kind (for review, no checks).
  async galeri() {
    const ctx = await context()
    const page = await ctx.newPage()
    await page.goto(`${BASE}/produk`)
    const list = await page.evaluate(async () => (await fetch('/api/products?per_page=48')).json())
    const kindOf = (u) => (/strip/i.test(u) ? 'blister' : /botol/i.test(u) ? 'botol' : /tube/i.test(u) ? 'tube' : /sachet|bungkus/i.test(u) ? 'sachet' : 'kotak')
    const seen = new Set()
    for (const p of list.data) {
      const k = kindOf(p.unit)
      if (seen.has(k) || p.image_url) continue
      seen.add(k)
      await page.goto(`${BASE}/produk/${p.slug}`)
      await page.locator('[data-yaw] canvas').waitFor({ timeout: 10000 }).catch(() => {})
      await page.waitForTimeout(1200)
      await page.locator('main .aspect-square').first().screenshot({ path: `${out}/galeri-${k}.png` })
    }
    check('gallery covers the packaging kinds', seen.size >= 4, [...seen].join(','))
    await ctx.close()
  },
  // Final-review findings.
  async review() {
    const ctx0 = await context()
    const p0 = await ctx0.newPage()
    await p0.goto(`${BASE}/produk`)
    const list = await p0.evaluate(async () => (await fetch('/api/products?per_page=48')).json())
    const free = list.data.find((p) => !p.requires_prescription && !p.image_url)
    const rx = list.data.find((p) => p.requires_prescription && !p.image_url)
    // Package labels stay on the package face (not just inside the svg).
    await p0.waitForTimeout(1000)
    const spills = await p0.evaluate(() => [...document.querySelectorAll('main article svg[data-kind]')].flatMap((svg) => {
      const face = svg.querySelector('[data-face]')?.getBoundingClientRect()
      if (!face) return [`${svg.dataset.kind}:no-face`]
      return [...svg.querySelectorAll('text')].filter((t) => { const r = t.getBoundingClientRect(); return r.left < face.left - 2 || r.right > face.right + 2 || r.top < face.top - 2 || r.bottom > face.bottom + 2 })
        .map((t) => `${svg.dataset.kind}:${t.textContent}`)
    }))
    check('every label stays on the package face', spills.length === 0, spills.slice(0, 4).join(' | '))
    await ctx0.close()

    const pageOk = async (init) => {
      const ctx = await context()
      await ctx.addInitScript(init)
      const p = await ctx.newPage()
      await p.goto(`${BASE}/produk/${free.slug}`)
      await p.waitForTimeout(4000)
      const ok = (await p.locator('main h1').count()) === 1 && (await p.locator('main svg[data-kind]').count()) === 1
      await ctx.close()
      return ok
    }
    check('WebGL1-only browser: product page with the static illustration', await pageOk(() => {
      const orig = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...a) { return type === 'webgl2' ? null : orig.call(this, type, ...a) }
    }))
    check('WebGL context fails after the probe: product page with the static illustration', await pageOk(() => {
      const orig = HTMLCanvasElement.prototype.getContext
      let n = 0
      HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) && n++ > 0 ? null : orig.call(this, type, ...a) }
    }))

    // Product changes in place (back to a cached product): the viewer still turns.
    const ctx = await context()
    const page = await ctx.newPage()
    await page.goto(`${BASE}/produk/${rx.slug}`)
    await page.locator('[data-yaw] canvas').waitFor({ timeout: 10000 })
    await page.evaluate((slug) => { history.pushState({}, '', `/produk/${slug}`); dispatchEvent(new PopStateEvent('popstate')) }, free.slug)
    await page.locator('[data-yaw] canvas').waitFor({ timeout: 10000 })
    await page.waitForTimeout(800)
    await page.goBack()
    await page.waitForFunction((name) => document.querySelector('[data-yaw]')?.getAttribute('aria-label')?.includes(name), rx.name, { timeout: 10000 })
    await page.waitForTimeout(800)
    const yaw = () => page.locator('[data-yaw]').getAttribute('data-yaw').then(Number)
    const y0 = await yaw()
    const box = await page.locator('[data-yaw]').boundingBox()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()
    for (let i = 1; i <= 10; i++) await page.mouse.move(box.x + box.width / 2 + i * 20, box.y + box.height / 2)
    await page.mouse.up()
    await page.waitForTimeout(300)
    check('after returning to a cached product the package still turns', Math.abs((await yaw()) - y0) > 20, `${y0}° → ${await yaw()}°`)
    await ctx.close()
  },
  async kecil() {
    const ctx0 = await context()
    const p0 = await ctx0.newPage()
    await p0.goto(`${BASE}/produk`)
    const list = await p0.evaluate(async () => (await fetch('/api/products?per_page=48')).json())
    const free = list.data.find((p) => !p.requires_prescription && !p.image_url)
    await p0.goto(`${BASE}/produk/${free.slug}`)
    await p0.locator('[data-yaw] canvas').waitFor({ timeout: 10000 })
    const v = p0.locator('[data-yaw]')
    check('the 3D viewer is a slider for assistive tech', (await v.getAttribute('role')) === 'slider' && /°/.test((await v.getAttribute('aria-valuetext')) ?? ''), `${await v.getAttribute('role')} ${await v.getAttribute('aria-valuetext')}`)
    await ctx0.close()

    const ctx = await context({ width: 390, height: 844 }, { hasTouch: true, isMobile: true })
    const page = await ctx.newPage()
    await page.goto(`${BASE}/produk`)
    await page.locator('main article').first().waitFor({ timeout: 20000 })
    await page.waitForTimeout(1000)
    const covered = await page.evaluate(() => [...document.querySelectorAll('main article')].filter((a) => {
      const cap = a.querySelector('[data-illustration-caption]')?.getBoundingClientRect()
      const face = a.querySelector('[data-face]')?.getBoundingClientRect()
      return cap && face && cap.width > 2 && !(cap.bottom <= face.top || cap.top >= face.bottom || cap.right <= face.left || cap.left >= face.right)
    }).length)
    check('phone cards: the caption does not cover the package', covered === 0, `${covered} cards`)
    // A vertical swipe that starts on the viewer scrolls the page and leaves the idle rotation running.
    await page.goto(`${BASE}/produk/${free.slug}`)
    await page.locator('[data-yaw] canvas').waitFor({ timeout: 10000 })
    await page.waitForTimeout(800)
    const box = await page.locator('[data-yaw]').boundingBox()
    const cdp = await ctx.newCDPSession(page)
    const x = box.x + box.width / 2, y = box.y + box.height * 0.7
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    for (let i = 1; i <= 6; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 25 }] }); await page.waitForTimeout(16) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.waitForTimeout(500)
    const yaw = () => page.locator('[data-yaw]').getAttribute('data-yaw').then(Number)
    const a = await yaw()
    await page.locator('[data-yaw]').scrollIntoViewIfNeeded()
    await page.waitForTimeout(1500)
    check('phone: scrolling over the viewer does not stop its idle rotation', (await yaw()) !== a, `${a}° → ${await yaw()}°`)
    await ctx.close()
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
