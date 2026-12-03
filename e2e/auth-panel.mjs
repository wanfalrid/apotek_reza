// Auth pages: the blue panel's 3D capsule and account benefits. Runs against the preview:
//   BASE_URL=https://apotekreza-uji.duckdns.org PREVIEW_USER=uji PREVIEW_PASS=… [RESOLVE_IP=43.134.166.162] node auth-panel.mjs
import { chromium } from 'playwright-core'
import { CHROME, prepareOutput } from './support.mjs'

const BASE = process.env.BASE_URL ?? 'https://apotekreza-uji.duckdns.org'
const out = prepareOutput(import.meta.url)
const results = []
const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`)
const host = new URL(BASE).host
const browser = await chromium.launch({
  executablePath: CHROME,
  args: process.env.RESOLVE_IP ? [`--host-resolver-rules=MAP ${host} ${process.env.RESOLVE_IP}`] : [],
})
const credentials = process.env.PREVIEW_USER ? { username: process.env.PREVIEW_USER, password: process.env.PREVIEW_PASS } : undefined
const errors = []
async function context(viewport = { width: 1440, height: 900 }, extra = {}) {
  const ctx = await browser.newContext({ viewport, httpCredentials: credentials, ...extra })
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)))
  return ctx
}
const canvas = (p) => p.locator('[data-auth-capsule] canvas')

try {
  for (const path of ['/masuk', '/daftar']) {
    const ctx = await context()
    const page = await ctx.newPage()
    const t0 = Date.now()
    await page.goto(`${BASE}${path}`)
    await page.getByLabel('Email').focus()
    const focusMs = Date.now() - t0
    check(`${path}: the email field is usable right away`, (await page.evaluate(() => document.activeElement?.getAttribute('type'))) === 'email', `${focusMs} ms incl. load`)
    check(`${path}: 3D capsule in the panel`, await canvas(page).waitFor({ timeout: 10000 }).then(() => true, () => false))
    const benefits = await page.locator('[data-benefits] li').allInnerTexts()
    check(`${path}: three account benefits`, ['Riwayat pesanan', 'Unggah resep', 'Tanya apoteker'].every((b) => benefits.some((t) => t.includes(b))), benefits.join(' · '))
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${out}${path.replace('/', '-')}.png` })
    if (path === '/masuk') {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForTimeout(800)
      const phone = (await canvas(page).count()) === 0 && (await page.getByLabel('Email').isVisible())
      await page.setViewportSize({ width: 1440, height: 900 })
      const back = await canvas(page).waitFor({ timeout: 10000 }).then(() => true, () => false)
      check('resize 1440 → 390 → 1440: no canvas on the phone width, back on desktop', phone && back)
    }
    await ctx.close()
  }

  const phone = await context({ width: 390, height: 844 }, { isMobile: true, hasTouch: true })
  const pp = await phone.newPage()
  await pp.goto(`${BASE}/masuk`)
  await pp.getByLabel('Email').waitFor()
  await pp.waitForTimeout(2000)
  check('phone: form only, no canvas', (await canvas(pp).count()) === 0)
  await phone.close()

  const noGl = {
    'WebGL1-only browser': () => {
      const orig = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...a) { return type === 'webgl2' ? null : orig.call(this, type, ...a) }
    },
    'WebGL context fails after the probe': () => {
      const orig = HTMLCanvasElement.prototype.getContext
      let n = 0
      HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) && n++ > 0 ? null : orig.call(this, type, ...a) }
    },
  }
  for (const [name, init] of Object.entries(noGl)) {
    const ctx = await context()
    await ctx.addInitScript(init)
    const p = await ctx.newPage()
    await p.goto(`${BASE}/masuk`)
    await p.getByLabel('Email').waitFor()
    await p.waitForTimeout(4000)
    const ok = (await p.locator('aside svg[data-capsule-outline]').count()) === 1 && (await p.locator('[data-auth-capsule] canvas').count()) === 0 && (await p.getByText('Terjadi kesalahan').count()) === 0
    check(`${name}: the outline stays, the form works`, ok)
    await ctx.close()
  }

  const calm = await context({ width: 1440, height: 900 }, { reducedMotion: 'reduce' })
  const cp = await calm.newPage()
  await cp.goto(`${BASE}/masuk`)
  const shown = await canvas(cp).waitFor({ timeout: 10000 }).then(() => true, () => false)
  await cp.waitForTimeout(2500)
  const a = shown ? await cp.locator('[data-auth-capsule]').screenshot() : null
  await cp.waitForTimeout(1000)
  const b = shown ? await cp.locator('[data-auth-capsule]').screenshot() : null
  check('reduced motion: the capsule stands still', shown && Buffer.compare(a, b) === 0)
  await calm.close()
} catch (e) {
  results.push(`FAIL  ${e.message.split('\n')[0]}`)
}
console.log(results.join('\n'))
console.log(`page errors: ${errors.length ? errors.join(' | ') : 'none'}`)
await browser.close()
