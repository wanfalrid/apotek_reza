// Landing 3D (7 chapters): structure, interactions and robustness. Runs against the preview by default:
//   BASE_URL=https://apotekreza-uji.duckdns.org PREVIEW_USER=uji PREVIEW_PASS=… [RESOLVE_IP=43.134.166.162] node landing.mjs
import { chromium } from 'playwright-core'
import { CHROME, prepareOutput } from './support.mjs'

const BASE = process.env.BASE_URL ?? 'https://apotekreza-uji.duckdns.org'
const out = prepareOutput(import.meta.url)
const only = process.argv[2] // optional: run one group, e.g. "struktur"
const results = []
const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`)
const host = new URL(BASE).host
const browser = await chromium.launch({
  executablePath: CHROME,
  args: process.env.RESOLVE_IP ? [`--host-resolver-rules=MAP ${host} ${process.env.RESOLVE_IP}`] : [],
})
const credentials = process.env.PREVIEW_USER ? { username: process.env.PREVIEW_USER, password: process.env.PREVIEW_PASS } : undefined
const errors = []

async function open(viewport = { width: 1440, height: 900 }, extra = {}) {
  const ctx = await browser.newContext({ viewport, httpCredentials: credentials, ...extra })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${BASE}/`)
  await page.locator('canvas').waitFor({ timeout: 30000 })
  await page.waitForTimeout(2500)
  return page
}

/** Scroll like a visitor (wheel), so Lenis and the scene timeline follow. */
async function scrollToSection(page, id) {
  for (let i = 0; i < 80; i++) {
    const d = await page.evaluate((id) => {
      const r = document.getElementById(id).getBoundingClientRect()
      return r.top + r.height / 2 - innerHeight / 2
    }, id)
    if (Math.abs(d) < 40) break
    await page.mouse.wheel(0, Math.max(-900, Math.min(900, d)))
    await page.waitForTimeout(90)
  }
  await page.waitForTimeout(1800)
}

const groups = {
  async struktur() {
    const page = await open()
    const ids = await page.locator('main section[id]').evaluateAll((els) => els.map((e) => e.id))
    check('7 chapters in order', ids.join(',') === 'hero,katalog,resep,layanan,cara-pesan,konsultasi,kunjungi', ids.join(','))
    for (const id of ids) {
      await scrollToSection(page, id)
      await page.screenshot({ path: `${out}/bab-${id}.png` })
    }
    const consult = page.locator('#konsultasi')
    check('Konsultasi chapter: CTA to /konsultasi and IGD/119 disclaimer',
      (await consult.getByRole('link', { name: /Tanya apoteker/ }).getAttribute('href')) === '/konsultasi' && /119/.test(await consult.innerText()))
  },
}

try {
  for (const [name, run] of Object.entries(groups)) if (!only || only === name) await run()
} finally {
  console.log(results.join('\n'))
  console.log('page errors:', errors.length ? errors : 'none')
  await browser.close()
}
