// Phase 6: courier assignment, live GPS tracking over Reverb, polling fallback, completion, notifications.
import { chromium } from 'playwright-core'
import { CHROME, FIXTURE, prepareOutput } from './support.mjs'

const out = prepareOutput(import.meta.url)
const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const results = []
const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`)
const browser = await chromium.launch({ executablePath: CHROME })
const errors = []

async function step(name, page, fn) {
  try {
    await fn()
  } catch (e) {
    await page.screenshot({ path: `${out}/FAIL-${name.replace(/\W+/g, '-')}.png`, fullPage: true })
    check(name, false, e.message.split('\n')[0])
    throw e
  }
}
async function login(ctx, email, password, home) {
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(`${BASE}/masuk`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Masuk' }).click()
  await page.waitForURL(`${BASE}${home}`)
  return page
}
async function api(page, method, path, data) {
  const xsrf = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')
  return page.request.fetch(`${BASE}/api${path}`, {
    method, data,
    headers: { Referer: `${BASE}/`, Accept: 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(xsrf?.value ?? '') },
  })
}

try {
  // ---- Customer places a COD delivery order ----
  const custCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const cust = await login(custCtx, 'pelanggan@apotekreza.test', 'Pelanggan#Reza2026', '/akun')
  await api(cust, 'DELETE', '/cart')
  const prod = (await (await cust.request.get(`${BASE}/api/products/paracetamol-500-mg-tablet`)).json()).data
  await api(cust, 'POST', '/cart', { product_id: prod.id, quantity: 1 })
  const addr = (await (await api(cust, 'POST', '/addresses', {
    label: 'Rumah', recipient_name: 'Pelanggan Contoh', phone: '081200000001', address_line: 'Jl. Uji Lacak No. 3, Sindangkasih',
    latitude: -6.5300, longitude: 107.4560,
  })).json()).data
  const order = (await (await api(cust, 'POST', '/checkout', { fulfillment: 'antar', address_id: addr.id })).json()).data
  await api(cust, 'POST', `/orders/${order.code}/pay`, { method: 'cod' })
  const code = order.code
  check('COD delivery order placed', !!code, `${code}, ${order.distance_km} km`)

  // ---- Admin assigns the courier and marks it ready ----
  const adminCtx = await browser.newContext({ viewport: { width: 1366, height: 900 } })
  const admin = await login(adminCtx, 'admin@apotekreza.test', 'Admin#Reza2026', '/admin')
  await step('assign courier', admin, async () => {
    await admin.goto(`${BASE}/admin/pesanan?tab=proses`)
    const card = admin.locator('article', { hasText: code })
    await card.waitFor()
    const picker = card.getByLabel(`Kurir untuk ${code}`)
    await picker.selectOption({ index: 1 })
    await admin.waitForResponse((r) => r.url().includes(`/admin/orders/${code}/courier`) && r.status() === 200)
    await card.getByRole('button', { name: 'Tandai siap diantar' }).click()
    await card.waitFor({ state: 'detached' })
    check('admin assigns courier and marks ready', true)
  })

  // ---- Another courier cannot see it ----
  const otherKurir = await (await api(admin, 'POST', '/admin/users', {
    name: 'Kurir Lain E2E', email: `kurir${Date.now()}@example.com`, phone: '081299990000', password: 'rahasia123', role: 'kurir',
  })).json()
  const otherCtx = await browser.newContext()
  const other = await login(otherCtx, otherKurir.data.email, 'rahasia123', '/kurir')
  const denied = await api(other, 'GET', `/kurir/orders/${code}`)
  check("another courier gets 403 on this order", denied.status() === 403, String(denied.status()))
  const list = await (await api(other, 'GET', '/kurir/orders')).json()
  check("another courier's list is empty", list.data.length === 0)

  // ---- Courier on a phone, with GPS ----
  const kurirCtx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    geolocation: { latitude: -6.5420, longitude: 107.4480, accuracy: 15 }, permissions: ['geolocation'],
  })
  const kurir = await login(kurirCtx, 'kurir@apotekreza.test', 'Kurir#Reza2026', '/kurir')
  await step('courier starts', kurir, async () => {
    await kurir.getByRole('link', { name: new RegExp(code) }).click()
    await kurir.waitForURL(`${BASE}/kurir/pesanan/${code}`)
    await kurir.getByText('Tagih tunai').first().waitFor()
    const tel = await kurir.getByRole('link', { name: 'Telepon' }).getAttribute('href')
    check('courier sees call / WhatsApp / route buttons', tel === 'tel:081200000001', tel)
    await kurir.screenshot({ path: `${out}/kurir-siap.png`, fullPage: true })
    await kurir.getByRole('button', { name: 'Mulai antar' }).click()
    await kurir.getByText(/Lokasi dibagikan ke pembeli/).waitFor({ timeout: 20000 })
    check('courier: GPS sharing starts with "Mulai antar"', true)
    await kurir.screenshot({ path: `${out}/kurir-antar.png` })
    const overflow = await kurir.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    check('courier page fits a 390px phone', overflow <= 0, `${overflow}px`)
  })

  // ---- Customer watches live ----
  await step('customer tracks live', cust, async () => {
    await cust.goto(`${BASE}/pesanan/${code}`)
    await cust.getByRole('heading', { name: 'Lacak pengantaran' }).waitFor()
    await cust.getByText('Pembaruan langsung').waitFor({ timeout: 15000 })
    check('customer page connected to Reverb', true)
    const distance = cust.locator('dt', { hasText: 'Jarak ke alamat Anda' }).locator('xpath=following-sibling::dd[1]')
    await cust.waitForFunction((el) => /km/.test(el.textContent ?? ''), await distance.elementHandle())
    const before = await distance.innerText()
    // Courier moves closer; the next GPS tick (≤12 s) should reach the customer over the socket.
    let polled = 0
    cust.on('request', (r) => r.url().includes('/tracking') && polled++)
    await kurirCtx.setGeolocation({ latitude: -6.5320, longitude: 107.4550, accuracy: 10 })
    await cust.waitForFunction(([el, prev]) => el.textContent !== prev, [await distance.elementHandle(), before], { timeout: 30000 })
    const after = await distance.innerText()
    check('position update arrives over the websocket (no polling request)', polled === 0, `${before} → ${after}, polls: ${polled}`)
    await cust.locator('.leaflet-marker-icon').nth(2).waitFor()
    await cust.screenshot({ path: `${out}/lacak.png`, fullPage: true })
    // Bell has the "sedang diantar" notification.
    await cust.getByRole('button', { name: /Notifikasi, \d+ belum dibaca/ }).click()
    await cust.locator('#notif-panel').getByText('Pesanan sedang diantar').waitFor()
    check('web notification for "sedang diantar"', true)
    await cust.keyboard.press('Escape')
  })

  // ---- Polling fallback when the socket is blocked ----
  const pollCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  await pollCtx.routeWebSocket(/:8080\//, (ws) => ws.close())
  const poll = await login(pollCtx, 'pelanggan@apotekreza.test', 'Pelanggan#Reza2026', '/akun')
  await step('polling fallback', poll, async () => {
    await poll.goto(`${BASE}/pesanan/${code}`)
    await poll.getByText('Diperbarui tiap 10 detik').waitFor({ timeout: 20000 })
    let polls = 0
    poll.on('request', (r) => r.url().includes(`/orders/${code}/tracking`) && polls++)
    await poll.waitForTimeout(21000)
    check('without websocket the page polls every 10 s', polls >= 2, `${polls} requests in 21 s`)
  })

  // ---- Courier completes with COD + photo ----
  await step('courier completes', kurir, async () => {
    await kurir.getByRole('button', { name: 'Selesai, sudah diterima' }).click()
    const confirm = kurir.getByRole('button', { name: 'Konfirmasi selesai' })
    check('COD confirmation required before finishing', await confirm.isDisabled())
    await kurir.locator('input[type=file]').setInputFiles(FIXTURE)
    await kurir.getByLabel(/sudah saya terima/).check()
    await kurir.screenshot({ path: `${out}/kurir-selesai.png` })
    await confirm.click()
    await kurir.getByText('Pengantaran selesai. Terima kasih!').waitFor()
    check('courier finishes delivery', true)
  })

  await step('customer sees it finish live', cust, async () => {
    // No reload: the status event updates the page.
    await cust.getByText('Posisi kurir tidak lagi dibagikan.').waitFor({ timeout: 20000 })
    const proof = await cust.getByRole('link', { name: 'Lihat foto serah terima' }).getAttribute('href')
    const res = await cust.request.get(`${BASE}${proof}`, { headers: { Referer: `${BASE}/` } })
    check('order turns "selesai" live; proof photo visible to buyer', res.status() === 200, `${res.status()} ${res.headers()['content-type']}`)
    await cust.getByText('Lunas').waitFor()
    await cust.screenshot({ path: `${out}/pesanan-selesai.png`, fullPage: true })
    const loc = await api(kurir, 'POST', `/kurir/orders/${code}/location`, { latitude: -6.53, longitude: 107.45 })
    check('GPS refused after delivery', loc.status() === 422, String(loc.status()))
  })
} finally {
  console.log(results.join('\n'))
  console.log('page errors:', errors.length ? errors : 'none')
  await browser.close()
}
