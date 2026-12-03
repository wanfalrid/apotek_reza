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
// Lenis eases behind its target, so after each burst of wheel steps wait for it to settle and
// correct any overshoot.
async function scrollToSection(page, id) {
  const offset = () => page.evaluate((id) => {
    const r = document.getElementById(id).getBoundingClientRect()
    return r.top + r.height / 2 - innerHeight / 2
  }, id)
  for (let round = 0; round < 4; round++) {
    for (let i = 0; i < 80; i++) {
      const d = await offset()
      if (Math.abs(d) < 40) break
      await page.mouse.wheel(0, Math.max(-900, Math.min(900, d)))
      await page.waitForTimeout(90)
    }
    await page.waitForTimeout(1200)
    if (Math.abs(await offset()) < 40) break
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
  async perbaikan() {
    // Counts WebGL draws, so a page that has gone idle can be told from one that keeps rendering.
    const countDraws = () => {
      window.__draws = 0
      const orig = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (...a) {
        const ctx = orig.apply(this, a)
        if (ctx && !ctx.__counted && /webgl/.test(a[0])) {
          ctx.__counted = true
          for (const fn of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
            const f = ctx[fn]
            if (f) ctx[fn] = function (...b) { window.__draws++; return f.apply(this, b) }
          }
        }
        return ctx
      }
    }
    const SECTIONS = ['hero', 'katalog', 'resep', 'layanan', 'cara-pesan', 'konsultasi', 'kunjungi']
    // Scroll to a fractional chapter (lib/scroll maps linearly between section centres).
    async function scrollToChapter(page, c) {
      for (let i = 0; i < 80; i++) {
        const d = await page.evaluate(([ids, c]) => {
          const centre = (id) => { const e = document.getElementById(id); return e.offsetTop + e.offsetHeight / 2 - innerHeight / 2 }
          const k = Math.floor(c), f = c - k
          const y = centre(ids[k]) + (k + 1 < ids.length ? (centre(ids[k + 1]) - centre(ids[k])) * f : 0)
          return y - scrollY
        }, [SECTIONS, c])
        if (Math.abs(d) < 8) break
        await page.mouse.wheel(0, Math.max(-900, Math.min(900, d)))
        await page.waitForTimeout(90)
      }
    }
    // The camera eases toward a far chapter for a few seconds, then the loop sleeps 2 s later.
    const idleAt = async (page, c) => {
      await scrollToChapter(page, c)
      await page.waitForTimeout(7000)
      const d0 = await page.evaluate(() => window.__draws)
      await page.waitForTimeout(2000)
      return (await page.evaluate(() => window.__draws)) - d0
    }

    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, httpCredentials: credentials })
    await ctx.addInitScript(countDraws)
    const page = await ctx.newPage()
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(`${BASE}/`)
    await page.locator('canvas').waitFor({ timeout: 30000 })
    await page.waitForTimeout(2500)

    // Capsule arrow keys wake the sleeping canvas.
    await page.waitForTimeout(3500)
    const k0 = await page.evaluate(() => window.__draws)
    await page.getByRole('button', { name: /Seret untuk memutar/ }).focus()
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(600)
    check('capsule arrow keys render even after the canvas slept', (await page.evaluate(() => window.__draws)) > k0)

    for (const c of [2.25, 4.4, 1]) {
      const n = await idleAt(page, c)
      check(`canvas sleeps when resting at chapter ${c}`, n === 0, `${n} draws in 2 s`)
    }
    // The HUD does not touch the DOM while nothing moves.
    const writes = await page.evaluate(async () => {
      let n = 0
      const mo = new MutationObserver((r) => (n += r.length))
      mo.observe(document.getElementById('hud-layer'), { attributes: true, subtree: true })
      await new Promise((r) => setTimeout(r, 2000))
      mo.disconnect()
      return n
    })
    check('HUD labels do not write to the DOM while idle', writes === 0, `${writes} writes in 2 s`)

    // Arrow keys move the pin the way the arrow points on screen.
    await scrollToSection(page, 'layanan')
    const pinAt = () => page.locator('[data-hud="map.home"]').evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top } })
    const slider = page.getByRole('slider')
    await slider.focus()
    const where = async () => page.evaluate(() => { const r = document.getElementById('layanan').getBoundingClientRect(); return `top=${Math.round(r.top)} h=${Math.round(r.height)} vh=${innerHeight} y=${Math.round(scrollY)}` })
    const w0 = await where()
    check('map callout shown before using the arrows', (await waitHud(page, 'map.home', true, 6000)) >= 0, `${w0} | ${await where()}`)
    const a = await pinAt()
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(500)
    const b = await pinAt()
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowUp')
    await page.waitForTimeout(500)
    const c2 = await pinAt()
    const dbg = await page.evaluate(() => { const e = document.querySelector('[data-hud="map.home"]'); return e ? `${e.style.transform} vis=${e.dataset.visible}` : 'none' })
    check('ArrowRight moves the pin right, ArrowUp moves it up', b.x > a.x + 10 && c2.y < b.y - 10, `→ dx=${Math.round(b.x - a.x)} ↑ dy=${Math.round(c2.y - b.y)} ${dbg} ${await slider.getAttribute('aria-valuetext')}`)

    check('false privacy claim removed', !/hanya bisa dibaca Anda dan apoteker/.test(await page.locator('#konsultasi').innerText()))
    // Auto-playing example chat and scroll-driven scan are not announced until the visitor acts.
    await scrollToSection(page, 'konsultasi')
    const live0 = await page.locator('#konsultasi [data-chat-transcript]').getAttribute('aria-live')
    await page.getByRole('button', { name: 'Lihat contoh lain' }).click()
    const live1 = await page.locator('#konsultasi [data-chat-transcript]').getAttribute('aria-live')
    check('example chat is announced only after "Lihat contoh lain"', live0 === 'off' && live1 === 'polite', `${live0} → ${live1}`)
    await ctx.close()

    // Scrolling to the middle of the prescription chapter completes the check by itself.
    const sc = await open()
    await scrollToSection(sc, 'resep')
    await sc.waitForTimeout(4500)
    check('scrolling to the prescription runs the check to "Disetujui apoteker"', /Disetujui apoteker/.test(await sc.locator('#resep').innerText()))
    const st = () => sc.evaluate(() => document.querySelector('#resep [data-scan-status]')?.getAttribute('aria-live') ?? null)
    const s0 = await st()
    await sc.getByRole('button', { name: 'Pindai resep' }).click()
    check('prescription scan is announced only after "Pindai resep"', s0 === 'off' && (await st()) === 'polite', `${s0} → ${await st()}`)
    await sc.context().close()

    // API down: the map callouts still mount.
    const down = await browser.newContext({ viewport: { width: 1440, height: 900 }, httpCredentials: credentials })
    await down.route('**/api/**', (r) => r.abort())
    const dp = await down.newPage()
    await dp.goto(`${BASE}/`)
    await dp.locator('canvas').waitFor({ timeout: 30000 })
    await dp.waitForTimeout(2500)
    await scrollToSection(dp, 'layanan')
    check('API down: map callouts are mounted', (await dp.locator('[data-hud="map.store"]').count()) === 1)
    await down.close()

    // Reduced motion: no camera flight, the scene holds the nearest chapter's pose.
    const rm = await browser.newContext({ viewport: { width: 1440, height: 900 }, httpCredentials: credentials, reducedMotion: 'reduce' })
    const rp = await rm.newPage()
    await rp.goto(`${BASE}/?scene-stats`)
    await rp.locator('canvas').waitFor({ timeout: 30000 })
    await rp.waitForTimeout(2500)
    await scrollToChapter(rp, 1.45)
    await rp.mouse.move(600, 400)
    await rp.waitForTimeout(800)
    const pose = await rp.evaluate(() => window.__scene?.pose)
    check('reduced motion: camera holds a chapter pose between chapters', Number.isInteger(pose), `pose=${pose}`)
    await rm.close()

    // Phone: a vertical swipe over the map scrolls the page and leaves the pin where it was.
    const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, httpCredentials: credentials, hasTouch: true, isMobile: true })
    const pp = await ph.newPage()
    await pp.goto(`${BASE}/`)
    await pp.locator('canvas').waitFor({ timeout: 30000 })
    await pp.waitForTimeout(2500)
    await scrollToSection(pp, 'layanan')
    // A spot on the map well away from the pin (touching the pin itself grabs it).
    const spot = await pp.evaluate(() => {
      const pin = document.querySelector('[data-hud="map.home"]')?.getBoundingClientRect()
      for (let y = innerHeight - 40; y > 80; y -= 20) for (const x of [24, innerWidth - 24]) {
        const e = document.elementFromPoint(x, y)
        const far = !pin || Math.hypot(x - pin.left, y - pin.top) > 220
        if (far && e?.classList.contains('cursor-crosshair')) return { x, y }
      }
      return null
    })
    const v0 = await pp.getByRole('slider').getAttribute('aria-valuetext')
    if (spot) {
      const cdp = await ph.newCDPSession(pp)
      const t = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: spot.x, y }] })
      await t('touchStart', spot.y)
      for (let i = 1; i <= 6; i++) { await t('touchMove', spot.y - i * 25); await pp.waitForTimeout(16) }
      await t('touchEnd')
      await pp.waitForTimeout(800)
    }
    const v1 = await pp.getByRole('slider').getAttribute('aria-valuetext')
    check('phone: swiping over the map does not move the pin', !!spot && v0 === v1, spot ? `${v0} → ${v1}` : 'no map spot found')
    await ph.close()
  },
  // Browsers without WebGL2 (three.js needs it), or whose context fails: the page still works, without 3D.
  async tanpawebgl() {
    const cases = {
      'WebGL1-only browser': () => {
        const orig = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (type, ...a) { return type === 'webgl2' ? null : orig.call(this, type, ...a) }
      },
      'WebGL context fails after the probe': () => {
        const orig = HTMLCanvasElement.prototype.getContext
        let n = 0
        HTMLCanvasElement.prototype.getContext = function (type, ...a) { return /webgl/.test(type) && n++ > 0 ? null : orig.call(this, type, ...a) }
      },
      'WebGL context creation throws': () => {
        const orig = HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext = function (type, ...a) { if (/webgl/.test(type)) throw new Error('blocked'); return orig.call(this, type, ...a) }
      },
    }
    for (const [name, init] of Object.entries(cases)) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, httpCredentials: credentials })
      await ctx.addInitScript(init)
      const page = await ctx.newPage()
      await page.goto(`${BASE}/`)
      await page.waitForTimeout(5000)
      const ok = (await page.locator('#hero h1').count()) === 1 && (await page.getByText('Terjadi kesalahan').count()) === 0
      await scrollToSection(page, 'katalog').catch(() => {})
      check(`${name}: home page works without 3D`, ok && (await page.locator('#katalog h2').count()) >= 1)
      await ctx.close()
    }
  },
  async kecil() {
    // No active categories: the fallback cards link to the whole catalogue, not to empty categories.
    const empty = await browser.newContext({ viewport: { width: 1440, height: 900 }, httpCredentials: credentials })
    await empty.route('**/api/categories', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"data":[]}' }))
    const e = await empty.newPage()
    await e.goto(`${BASE}/`)
    await e.locator('#katalog li a').first().waitFor({ state: 'attached', timeout: 20000 })
    await e.waitForTimeout(1500)
    const hrefs = await e.locator('#katalog li a').evaluateAll((as) => as.map((a) => a.getAttribute('href')))
    check('no categories: catalogue cards link to /produk', hrefs.length > 0 && hrefs.every((h) => h === '/produk'), [...new Set(hrefs)].join(','))
    await empty.close()

    const page = await open()
    await scrollToSection(page, 'layanan')
    const slider = page.getByRole('slider')
    const n0 = Number(await slider.getAttribute('aria-valuenow'))
    await slider.focus()
    for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(300)
    const n1 = Number(await slider.getAttribute('aria-valuenow'))
    check('pin slider reports the distance in aria-valuenow', n0 > 0 && n1 !== n0, `${n0} → ${n1}`)
    // Rotation to a phone: the callout text (not only its anchor) stays on screen.
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(2500)
    const clipped = await page.evaluate(() => [...document.querySelectorAll('[data-hud][data-visible="true"]')].filter((h) => {
      const r = h.lastElementChild.getBoundingClientRect()
      return r.left < 0 || r.right > innerWidth
    }).map((h) => h.dataset.hud))
    check('390 px: callout text stays inside the screen', clipped.length === 0, clipped.join(','))
    await page.context().close()
  },
}

try {
  for (const [name, run] of Object.entries(groups)) if (!only || only === name) await run()
} finally {
  console.log(results.join('\n'))
  console.log('page errors:', errors.length ? errors : 'none')
  await browser.close()
}
