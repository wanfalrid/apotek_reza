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

/** Whether a HUD label (data-hud=<anchor>) is currently shown. */
const hudShown = (page, anchor) => page.evaluate((a) => document.querySelector(`[data-hud="${a}"]`)?.dataset.visible === 'true', anchor)
async function waitHud(page, anchor, shown, timeout) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    if ((await hudShown(page, anchor)) === shown) return Date.now() - t0
    await page.waitForTimeout(100)
  }
  return -1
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
  async pembuka() {
    const page = await open()
    await page.getByRole('button', { name: 'Buka kapsul' }).first().click()
    const tShell = await waitHud(page, 'capsule.shell', true, 1000)
    const tFill = await waitHud(page, 'capsule.fill', true, 1000)
    check('"Buka kapsul" shows the Cangkang and Isi callouts within 1 s', tShell >= 0 && tFill >= 0, `${tShell} / ${tFill} ms`)
    await page.waitForTimeout(700)
    await page.screenshot({ path: `${out}/pembuka-terbuka.png` })
    check('callouts hide again within 4 s', (await waitHud(page, 'capsule.shell', false, 4000)) >= 0)
    await page.waitForTimeout(800)
    await page.getByRole('button', { name: /Buka kapsul.*(seret|geser)/i }).focus()
    await page.keyboard.press('Enter')
    check('Enter on the capsule opens it too', (await waitHud(page, 'capsule.fill', true, 1000)) >= 0)
    await page.screenshot({ path: `${out}/pembuka-meja.png` })
    const m = await open({ width: 390, height: 844 }, { deviceScaleFactor: 2, isMobile: true, hasTouch: true })
    await m.screenshot({ path: `${out}/pembuka-mobile.png` })
    check('hero fits a 390px phone', (await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0)
  },
  async katalog() {
    const page = await open()
    const api = await page.evaluate(async () => (await (await fetch('/api/categories')).json()).data)
    await scrollToSection(page, 'katalog')
    const cards = page.locator('#katalog li')
    check('one card per active category from the API', (await cards.count()) === api.length, `${await cards.count()} cards / ${api.length} categories`)

    const vit = api.find((c) => c.slug === 'vitamin-suplemen')
    await page.locator('#katalog li', { hasText: vit.name }).hover()
    await waitHud(page, `orbit.${vit.slug}`, true, 1500)
    const label = await page.locator(`[data-hud="orbit.${vit.slug}"]`).innerText()
    check('hovering a card lights its orbit with the real product count', label.includes(vit.name) && label.includes(`${vit.products_count} produk`), label)
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${out}/katalog-orbit.png` })

    const rx = api.find((c) => c.icon === 'prescription')
    await page.locator('#katalog li', { hasText: rx.name }).getByRole('link').focus()
    await waitHud(page, `orbit.${rx.slug}`, true, 1500)
    const rxLabel = await page.locator(`[data-hud="orbit.${rx.slug}"]`).innerText()
    check('prescription orbit says "Hanya dengan resep dokter" and shows no count', rxLabel.includes('Hanya dengan resep dokter') && !/\d/.test(rxLabel), rxLabel)

    await page.locator('#katalog li', { hasText: vit.name }).getByRole('link').click()
    await page.waitForURL(`**/produk?kategori=${vit.slug}`)
    check('card link opens the category in the shop', true)
  },
  async resep() {
    const STEPS = ['rx.doctor', 'rx.date', 'rx.items', 'rx.usage', 'rx.sign']
    const page = await open()
    await scrollToSection(page, 'resep')
    // Scrolling to the middle of the chapter already runs the scan; reset by pressing the button.
    await page.getByRole('button', { name: 'Pindai resep' }).click()
    const t0 = Date.now()
    const shownAt = []
    for (const a of [...STEPS, 'rx.stamp']) shownAt.push(await waitHud(page, a, true, 4500 - (Date.now() - t0)))
    check('"Pindai resep": five checks appear in order, then the approval stamp, within 4 s',
      shownAt.every((t) => t >= 0) && Date.now() - t0 <= 4500, shownAt.join(' / '))
    const live = await page.locator('#resep [aria-live]').innerText()
    check('progress is announced in text (aria-live)', /Disetujui apoteker/.test(live), live.replace(/\s+/g, ' ').slice(0, 80))
    await page.screenshot({ path: `${out}/resep-stempel.png` })
    const sheetText = await page.locator('#resep').innerText()
    check('no medicine names in the prescription chapter', !/(amoks|parasetamol|paracetamol|amlodipin|metformin|omeprazol)/i.test(sheetText))

    await page.context().close() // one WebGL context at a time keeps software rendering responsive
    const reduced = await open({ width: 1440, height: 900 }, { reducedMotion: 'reduce' })
    await scrollToSection(reduced, 'resep')
    check('reduced motion: all checks shown at once', (await waitHud(reduced, 'rx.stamp', true, 3000)) >= 0)
  },
}

try {
  for (const [name, run] of Object.entries(groups)) if (!only || only === name) await run()
} finally {
  console.log(results.join('\n'))
  console.log('page errors:', errors.length ? errors : 'none')
  await browser.close()
}
