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
  async layanan() {
    const page = await open()
    const store = await page.evaluate(async () => (await (await fetch('/api/store')).json()).data)
    await scrollToSection(page, 'layanan')
    const readout = page.locator('#layanan [aria-live]')
    const anchorAt = async (id) => page.evaluate((id) => {
      const m = document.querySelector(`[data-hud="${id}"]`)?.style.transform.match(/translate3d\(([-\d.]+)px, ([-\d.]+)px/)
      return m ? { x: +m[1], y: +m[2] } : null
    }, id)
    const pinBox = () => anchorAt('map.home')
    const parse = (t) => ({ km: Number((t.match(/± ([\d,]+) km/) || [])[1]?.replace(',', '.')), fee: Number((t.match(/Rp\s?([\d.]+)/) || [])[1]?.replace(/\./g, '')) })
    const fee = (km) => store.shipping_flat + Math.ceil(km) * store.shipping_per_km

    const start = await pinBox()
    check('home pin is on screen', !!start, JSON.stringify(start))
    // Drag the pin halfway towards the pharmacy.
    const shop = await anchorAt('map.store')
    const mid = { x: (start.x + shop.x) / 2, y: (start.y + shop.y) / 2 }
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    await page.mouse.move(mid.x, mid.y, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(400)
    const near = parse(await readout.innerText())
    check('dragging shows distance and the real fee formula from /api/store', near.km > 0 && near.km <= store.delivery_radius_km && near.fee === fee(near.km), `${near.km} km → Rp ${near.fee}`)
    await page.screenshot({ path: `${out}/layanan-peta.png` })

    // Far away: outside the delivery radius.
    await page.mouse.move(mid.x, mid.y)
    await page.mouse.down()
    await page.mouse.move(1430, 880, { steps: 12 })
    await page.mouse.up()
    await page.waitForTimeout(400)
    check('beyond the ring: "Di luar jangkauan antar"', /Di luar jangkauan antar/.test(await readout.innerText()), (await readout.innerText()).replace(/\s+/g, ' '))

    // Keyboard.
    const before = await readout.innerText()
    await page.getByRole('slider', { name: /pin rumah/i }).focus()
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowLeft')
    await page.waitForTimeout(300)
    check('arrow keys move the pin and update the text', (await readout.innerText()) !== before, (await readout.innerText()).replace(/\s+/g, ' '))
    check('note that the map is an illustration', /Ilustrasi/.test(await page.locator('#layanan').innerText()))
  },
  async carapesan() {
    const page = await open()
    await scrollToSection(page, 'layanan')
    const seen = []
    const current = () => page.evaluate(() => [...document.querySelectorAll('#cara-pesan [aria-current="step"]')].map((e) => e.dataset.step))
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, 160)
      await page.waitForTimeout(140)
      const c = (await current())[0]
      if (c && seen.at(-1) !== c) seen.push(c)
      if (seen.length && (await page.evaluate(() => document.getElementById('konsultasi').getBoundingClientRect().top < innerHeight * 0.4))) break
    }
    check('scrolling through the chapter moves the active step 1 → 4', seen.join(',') === '1,2,3,4', seen.join(','))
    await scrollToSection(page, 'cara-pesan')
    await page.locator('#cara-pesan li[data-step="3"] button').click()
    await page.waitForTimeout(900)
    check('clicking step 3 makes it current', (await current()).join(',') === '3', (await current()).join(','))
    check('the active station shows its callout', (await waitHud(page, 'station.2', true, 1500)) >= 0)
    await page.screenshot({ path: `${out}/cara-pesan.png` })
  },
  async konsultasi() {
    const page = await open()
    const store = await page.evaluate(async () => (await (await fetch('/api/store')).json()).data)
    await scrollToSection(page, 'konsultasi')
    const shown = () => page.evaluate(() => Number(document.getElementById('konsultasi').dataset.chatShown ?? 0))
    const t0 = Date.now()
    while ((await shown()) < 2 && Date.now() - t0 < 8000) await page.waitForTimeout(200)
    check('example conversation plays when the chapter is on screen', (await shown()) >= 2, `${await shown()} bubbles`)
    check('labelled as an example, not a testimonial', /Contoh percakapan/i.test(await page.locator('#konsultasi').innerText()))
    const before = await page.locator('#konsultasi [data-chat-transcript]').innerText()
    await page.getByRole('button', { name: 'Lihat contoh lain' }).click()
    await page.waitForTimeout(600)
    const after = await page.locator('#konsultasi [data-chat-transcript]').innerText()
    check('"Lihat contoh lain" switches topic', before !== after && (await shown()) <= 1, after.slice(0, 60))
    const text = await page.locator('#konsultasi').innerText()
    const neutral = /Kirim pertanyaan kapan saja; apoteker menjawab pada jam operasional/.test(text)
    check('opening status follows confirmed hours only', store.opening_hours_confirmed ? !neutral : neutral, `confirmed=${store.opening_hours_confirmed}`)
    check('IGD/119 disclaimer present', /119/.test(text))
    await page.waitForTimeout(3500)
    await page.screenshot({ path: `${out}/konsultasi.png` })
  },
  async akhir() {
    const page = await open()
    const store = await page.evaluate(async () => (await (await fetch('/api/store')).json()).data)
    await scrollToSection(page, 'kunjungi')
    const status = page.locator('#kunjungi [data-open-status]')
    check('Kunjungi: open status only when hours are confirmed',
      store.opening_hours_confirmed ? /Buka sekarang|Tutup/.test(await status.innerText()) : (await status.count()) === 0,
      `confirmed=${store.opening_hours_confirmed}`)
    await page.screenshot({ path: `${out}/akhir-kunjungi.png` })
    await page.context().close()

    // Same chapter with confirmed hours (open around the clock): the status line appears.
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, httpCredentials: credentials })
    await ctx.route('**/api/store', async (route) => {
      const res = await route.fetch()
      const body = await res.json()
      body.data.opening_hours_confirmed = true
      body.data.opening_hours = Array(7).fill({ open: '00:00', close: '23:59' })
      await route.fulfill({ response: res, json: body })
    })
    const confirmed = await ctx.newPage()
    await confirmed.goto(`${BASE}/#kunjungi`)
    await confirmed.waitForTimeout(3000)
    const line = confirmed.locator('#kunjungi [data-open-status]')
    check('Kunjungi with confirmed hours: "Buka sekarang"', (await line.count()) === 1 && /Buka sekarang/.test(await line.innerText()))
    await ctx.close()

    // Jumping straight from the top to Kunjungi leaves no stray callouts from other chapters.
    const jump = await open()
    await jump.getByRole('navigation').getByRole('link', { name: 'Kunjungi' }).first().click()
    await jump.waitForTimeout(3000)
    const stray = await jump.evaluate(() => [...document.querySelectorAll('[data-hud][data-visible="true"]')].map((e) => e.dataset.hud))
    check('jump to #kunjungi: no stray HUD labels', stray.length === 0, stray.join(','))
    await jump.context().close()

    // Reduced motion: chapters show their end state at once.
    const calm = await open({ width: 1440, height: 900 }, { reducedMotion: 'reduce' })
    await scrollToSection(calm, 'resep')
    await calm.getByRole('button', { name: 'Pindai resep' }).click()
    await calm.waitForTimeout(500)
    check('reduced motion: prescription is approved at once', /Disetujui apoteker/.test(await calm.locator('#resep').innerText()))
    await scrollToSection(calm, 'konsultasi')
    const n = await calm.evaluate(() => Number(document.getElementById('konsultasi').dataset.chatShown ?? 0))
    check('reduced motion: the whole example conversation is shown', n === 4, `${n} bubbles`)
    await calm.context().close()

    for (const vp of [{ width: 390, height: 844 }, { width: 1024, height: 768 }]) {
      const p = await open(vp)
      const wide = []
      for (const id of ['hero', 'katalog', 'resep', 'layanan', 'cara-pesan', 'konsultasi', 'kunjungi']) {
        await scrollToSection(p, id)
        const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (over > 0) wide.push(`${id}+${over}`)
        if (vp.width === 390) await p.screenshot({ path: `${out}/hp-${id}.png` })
      }
      check(`${vp.width}×${vp.height}: no horizontal overflow`, wide.length === 0, wide.join(','))
      if (vp.width === 390) {
        await scrollToSection(p, 'konsultasi')
        const list = p.locator('#konsultasi [data-chat-transcript]')
        check('phone: the example conversation is shown in the page', await list.isVisible())
        await list.screenshot({ path: `${out}/hp-chat.png` })
      }
      await p.context().close()
    }
  },
  async drawcalls() {
    const page = await open()
    await page.goto(`${BASE}/?scene-stats`)
    await page.locator('canvas').waitFor({ timeout: 30000 })
    await page.waitForTimeout(2500)
    const rows = []
    for (const id of ['hero', 'katalog', 'resep', 'layanan', 'cara-pesan', 'konsultasi', 'kunjungi']) {
      await scrollToSection(page, id)
      await page.mouse.move(700 + rows.length, 400) // wake the on-demand frame loop
      await page.waitForTimeout(400)
      const st = await page.evaluate(() => window.__scene)
      rows.push(`${id}=${st?.calls}`)
    }
    console.log('INFO  draw calls per frame: ' + rows.join(' '))
    check('draw-call stats readable', rows.every((r) => !r.endsWith('undefined')), rows.join(' '))
  },
  async fokus() {
    // 1. API down: fallback cards and fees, no undefined/NaN on screen.
    const down = await browser.newContext({ viewport: { width: 1440, height: 900 }, httpCredentials: credentials })
    await down.route('**/api/**', (r) => r.abort())
    const p1 = await down.newPage()
    p1.on('pageerror', (e) => errors.push(e.message))
    await p1.goto(`${BASE}/`)
    await p1.locator('canvas').waitFor({ timeout: 30000 })
    await p1.waitForTimeout(2500)
    const bad = []
    for (const id of ['hero', 'katalog', 'resep', 'layanan', 'cara-pesan', 'konsultasi', 'kunjungi']) {
      await scrollToSection(p1, id)
      const t = await p1.evaluate(() => document.body.innerText + [...document.querySelectorAll('[data-hud]')].map((e) => e.textContent).join(' '))
      if (/undefined|NaN/.test(t)) bad.push(id)
    }
    check('API down: no undefined/NaN in any chapter', bad.length === 0, bad.join(','))
    const cards = await p1.locator('#katalog li').count()
    check('API down: catalog shows the 6 fallback cards', cards === 6, `${cards}`)
    await scrollToSection(p1, 'layanan')
    const fee = await p1.locator('#layanan [aria-live]').first().innerText()
    check('API down: fee readout is marked as an estimate', /Rp/.test(fee) && /estimasi/i.test(fee), fee)
    await down.close()

    // 2. Rotation mid-chapter: callouts stay on screen, no overflow.
    const p2 = await open()
    await scrollToSection(p2, 'layanan')
    await p2.setViewportSize({ width: 390, height: 844 })
    await p2.waitForTimeout(2000)
    const over = await p2.evaluate(() => document.documentElement.scrollWidth - innerWidth)
    const outside = await p2.evaluate(() => [...document.querySelectorAll('[data-hud][data-visible="true"]')]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.left < -2 || r.right > innerWidth + 2 || r.top < -2 || r.bottom > innerHeight + 2 })
      .map((e) => e.dataset.hud))
    check('rotate 1440→390 in layanan: no overflow, callouts inside the viewport', over <= 0 && outside.length === 0, `over=${over} outside=${outside.join(',')}`)
    await p2.context().close()

    // 3. Keyboard only.
    const p3 = await open()
    let found = false
    for (let i = 0; i < 40 && !found; i++) {
      await p3.keyboard.press('Tab')
      found = await p3.evaluate(() => /Buka kapsul/.test(document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent ?? ''))
    }
    const ring = await p3.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); return e.matches(':focus-visible') && (parseFloat(cs.outlineWidth) > 0 || cs.boxShadow !== 'none') })
    await p3.keyboard.press('Enter')
    check('keyboard: Tab reaches "Buka kapsul", focus ring visible, Enter opens it', found && ring && (await waitHud(p3, 'capsule.shell', true, 1000)) >= 0, `found=${found} ring=${ring}`)

    await scrollToSection(p3, 'resep')
    await p3.getByRole('button', { name: 'Pindai resep' }).focus()
    await p3.keyboard.press('Enter')
    await p3.waitForTimeout(600)
    check('keyboard: Enter on "Pindai resep" starts the check', /Memeriksa|Disetujui/.test(await p3.locator('#resep').innerText()))

    await scrollToSection(p3, 'layanan')
    const slider = p3.getByRole('slider')
    const v0 = await slider.getAttribute('aria-valuetext')
    await slider.focus()
    for (let i = 0; i < 4; i++) await p3.keyboard.press('ArrowRight')
    await p3.waitForTimeout(300)
    check('keyboard: arrow keys move the home pin', (await slider.getAttribute('aria-valuetext')) !== v0)

    await scrollToSection(p3, 'cara-pesan')
    await p3.locator('#cara-pesan li[data-step="3"] button').focus()
    await p3.keyboard.press('Enter')
    await p3.waitForTimeout(800)
    check('keyboard: Enter on step 3 makes it current', (await p3.locator('#cara-pesan [aria-current="step"]').getAttribute('data-step')) === '3')

    await scrollToSection(p3, 'konsultasi')
    const label0 = await p3.locator('#konsultasi').getByText(/Contoh percakapan ·/).innerText()
    await p3.getByRole('button', { name: 'Lihat contoh lain' }).focus()
    await p3.keyboard.press('Enter')
    await p3.waitForTimeout(400)
    check('keyboard: Enter on "Lihat contoh lain" switches topic', (await p3.locator('#konsultasi').getByText(/Contoh percakapan ·/).innerText()) !== label0)
  },
}

try {
  for (const [name, run] of Object.entries(groups)) if (!only || only === name) await run()
} finally {
  console.log(results.join('\n'))
  console.log('page errors:', errors.length ? errors : 'none')
  await browser.close()
}
