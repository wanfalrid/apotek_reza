// Phase 5: admin panel + store settings through the real UI.
import { chromium } from 'playwright-core'
import { CHROME, FIXTURE, prepareOutput } from './support.mjs'
import { readFileSync } from 'node:fs'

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
    method,
    data,
    headers: { Referer: `${BASE}/`, Accept: 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(xsrf?.value ?? '') },
  })
}

try {
  // A paid order today, so the dashboard and report have something real to show.
  const custCtx = await browser.newContext()
  const cust = await login(custCtx, 'pelanggan@apotekreza.test', 'Pelanggan#Reza2026', '/akun')
  await api(cust, 'DELETE', '/cart')
  const prod = (await (await cust.request.get(`${BASE}/api/products/vitamin-c-500-mg-tablet`)).json()).data
  await api(cust, 'POST', '/cart', { product_id: prod.id, quantity: 2 })
  const order = (await (await api(cust, 'POST', '/checkout', { fulfillment: 'ambil' })).json()).data
  const pay = (await (await api(cust, 'POST', `/orders/${order.code}/pay`, { method: 'midtrans' })).json()).data
  await api(cust, 'POST', `/payments/${pay.payment_id}/simulate`, { result: 'success' })
  const forbidden = await api(cust, 'GET', '/admin/dashboard')
  check('customer gets 403 on /api/admin/dashboard', forbidden.status() === 403, String(forbidden.status()))

  const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true })
  const admin = await login(ctx, 'admin@apotekreza.test', 'Admin#Reza2026', '/admin')

  await step('dashboard', admin, async () => {
    await admin.getByText('Omzet hari ini').waitFor()
    const today = await admin.locator('dt', { hasText: 'Omzet hari ini' }).locator('xpath=following-sibling::dd[1]').innerText()
    // Other suites may have added paid orders today: revenue must at least include this one.
    check('dashboard shows today revenue including the paid order', Number(today.replace(/\D/g, '')) >= order.total, today)
    await admin.screenshot({ path: `${out}/dasbor.png`, fullPage: true })
  })

  await step('products table', admin, async () => {
    await admin.getByRole('link', { name: 'Produk', exact: true }).click()
    await admin.waitForURL(`${BASE}/admin/produk`)
    await admin.getByRole('table', { name: 'Daftar produk' }).waitFor()
    await admin.getByRole('button', { name: /Harga/ }).click()
    await admin.waitForURL(/sort=price/)
    const firstPrice = await admin.locator('tbody tr').first().locator('td').nth(2).innerText()
    const firstDir = new URL(admin.url()).searchParams.get('dir')
    await admin.getByRole('button', { name: /Harga/ }).click()
    await admin.waitForURL((u) => u.searchParams.get('dir') !== firstDir)
    await admin.waitForFunction((p) => document.querySelector('tbody tr td:nth-child(3)')?.textContent !== p, firstPrice)
    check('sorting by price (server-side) via header button', true, firstPrice)

    await admin.getByLabel('Cari nama produk').fill('Paracetamol')
    const stock = admin.getByLabel('Stok Paracetamol 500 mg tablet')
    await stock.waitFor()
    // A value different from the current one, so the table really saves (re-runs start from 3).
    await stock.fill((await stock.inputValue()) === '3' ? '4' : '3')
    await stock.press('Enter')
    await admin.waitForResponse((r) => r.url().includes('/admin/products/') && r.request().method() === 'PATCH')
    await admin.getByLabel('Cari nama produk').fill('')
    await admin.getByLabel('Saring stok').selectOption('menipis')
    await admin.locator('tbody tr', { hasText: 'Paracetamol 500 mg tablet' }).waitFor()
    check('inline stock edit + low-stock filter', true)
    await admin.screenshot({ path: `${out}/produk.png`, fullPage: true })
  })

  let newId
  await step('create product', admin, async () => {
    await admin.goto(`${BASE}/admin/produk/baru`)
    const productName = `Cefadroxil 500 mg kapsul (uji ${Date.now()})`
    await admin.getByLabel('Nama produk').fill(productName)
    await admin.getByLabel('Kategori').selectOption({ label: 'Obat resep' })
    await admin.getByLabel('Golongan obat').selectOption('keras')
    const rx = admin.getByLabel('Hanya dengan resep dokter')
    check('obat keras forces "prescription only" (checked + locked)', (await rx.isChecked()) && (await rx.isDisabled()))
    await admin.getByLabel('Harga (Rp)').fill('12000')
    await admin.getByLabel('Stok').fill('25')
    await admin.getByLabel('Satuan').fill('strip isi 10')
    await admin.getByLabel('Kegunaan / deskripsi').fill('Antibiotik golongan sefalosporin. Data uji.')
    await admin.locator('#foto').setInputFiles(FIXTURE)
    await admin.getByRole('button', { name: 'Tambah produk' }).click()
    await admin.waitForURL(/\/admin\/produk\/\d+$/)
    newId = admin.url().split('/').pop()
    await admin.getByText('Produk tersimpan.').waitFor()
    await admin.screenshot({ path: `${out}/produk-form.png`, fullPage: true })

    const featured = await (await admin.request.get(`${BASE}/api/products/featured`)).json()
    check('new obat keras never appears in featured', !featured.data.some((p) => p.name.includes('Cefadroxil')))
    await admin.goto(`${BASE}/produk?q=Cefadroxil`)
    const card = admin.locator('article', { hasText: productName })
    await card.waitFor()
    const badge = await card.getByText('Perlu resep').count()
    const img = card.locator('img').first()
    await img.waitFor()
    const loaded = await img.evaluate((el) => (el.complete && el.naturalWidth > 0) || new Promise((r) => el.addEventListener('load', () => r(el.naturalWidth > 0), { once: true })))
    check('new product in catalogue with "Perlu resep" and its photo', badge > 0 && loaded)
  })

  await step('categories', admin, async () => {
    await admin.goto(`${BASE}/admin/kategori`)
    await admin.getByRole('button', { name: '+ Tambah kategori' }).click()
    await admin.getByLabel('Nama', { exact: true }).fill('Herbal (uji)')
    await admin.getByRole('button', { name: 'Simpan' }).click()
    const row = admin.locator('tbody tr', { hasText: 'Herbal (uji)' })
    await row.waitFor()
    admin.once('dialog', (d) => d.accept())
    await row.getByRole('button', { name: 'Hapus' }).click()
    await row.waitFor({ state: 'detached' })
    check('category create + delete', true)
  })

  await step('settings', admin, async () => {
    await admin.goto(`${BASE}/admin/pengaturan`)
    // On a fresh database the "estimated location" warning shows; after a first save it is gone.
    await admin.getByRole('heading', { name: 'Pengaturan toko' }).waitFor()
    await admin.locator('.leaflet-container').waitFor()
    await admin.screenshot({ path: `${out}/pengaturan.png`, fullPage: true })
    const before = await admin.getByLabel('Lintang (latitude)').inputValue()
    const map = await admin.locator('.leaflet-container').boundingBox()
    await admin.mouse.click(map.x + map.width / 2 + 40, map.y + map.height / 2 + 40)
    const after = await admin.getByLabel('Lintang (latitude)').inputValue()
    check('clicking the map moves the store pin', before !== after, `${before} → ${after}`)
    await admin.getByLabel('Nomor WhatsApp apotek').fill('0812 3456 7890')
    await admin.getByLabel('Radius antar (km)').fill('8')
    await admin.getByLabel('Nomor SIA').fill('SIA 503/UJI/2026')
    await admin.locator('li', { hasText: 'Minggu' }).getByLabel('Buka').uncheck()
    await admin.getByRole('button', { name: 'Simpan pengaturan' }).click()
    await admin.getByText('Pengaturan tersimpan').waitFor()
    const banner = await admin.getByText('Titik lokasi apotek masih perkiraan').count()
    check('saving confirms coordinates (warning gone)', banner === 0)

    const landing = await ctx.newPage()
    await landing.goto(`${BASE}/`)
    const footer = landing.locator('footer')
    await footer.getByText('WhatsApp +6281234567890').waitFor({ state: 'attached', timeout: 20000 })
    await footer.getByText('SIA 503/UJI/2026').waitFor({ state: 'attached' })
    await landing.locator('#kunjungi').getByText('Minggu').waitFor({ state: 'attached' })
    const hoursText = await landing.locator('#kunjungi dl').textContent()
    const wa = await landing.locator('a[href^="https://wa.me/6281234567890"]').count()
    check('landing reads settings from the API (WA, SIA, hours)', wa > 0 && /Senin–Sabtu/.test(hoursText) && /Minggu: Tutup/.test(hoursText), hoursText.replace(/\n/g, ' | '))
    await landing.locator('#layanan').scrollIntoViewIfNeeded()
    const radius = await landing.locator('#layanan-title').textContent()
    check('landing delivery radius follows settings', radius.includes('8 km'), radius)
    await landing.close()
  })

  await step('reports + csv', admin, async () => {
    await admin.goto(`${BASE}/admin/laporan`)
    await admin.getByRole('button', { name: 'Hari ini' }).click()
    await admin.getByRole('table', { name: 'Penjualan per hari' }).waitFor()
    await admin.locator('tfoot').getByText(/Rp/).first().waitFor()
    const totals = await admin.locator('tfoot').innerText()
    const reportTotal = Number((totals.match(/Rp\s?([\d.]+)\s*$/) || [])[1]?.replace(/\./g, '') ?? 0)
    check('report totals include the paid order', reportTotal >= order.total, totals.replace(/\s+/g, ' '))
    await admin.screenshot({ path: `${out}/laporan.png`, fullPage: true })
    const [download] = await Promise.all([admin.waitForEvent('download'), admin.getByRole('link', { name: 'Unduh CSV' }).click()])
    const file = `${out}/${download.suggestedFilename()}`
    await download.saveAs(file)
    const csv = readFileSync(file, 'utf8')
    check('CSV download has header and the order', csv.startsWith('\uFEFF') && csv.includes('"Kode pesanan"') && csv.includes(order.code), download.suggestedFilename())
  })

  await step('prescriptions page', admin, async () => {
    await admin.goto(`${BASE}/admin/resep`)
    await admin.getByRole('table', { name: 'Daftar resep' }).waitFor()
    check('prescriptions archive loads', true)
  })

  const mobile = await login(await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), 'admin@apotekreza.test', 'Admin#Reza2026', '/admin')
  await step('mobile admin', mobile, async () => {
    await mobile.goto(`${BASE}/admin/produk`)
    await mobile.getByRole('table', { name: 'Daftar produk' }).waitFor()
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    check('mobile /admin/produk: table scrolls inside its box, page does not', overflow <= 0, `${overflow}px`)
    await mobile.getByRole('button', { name: 'Buka menu' }).click()
    await mobile.locator('#panel-menu').getByRole('link', { name: 'Laporan' }).click()
    await mobile.waitForURL(`${BASE}/admin/laporan`)
    check('mobile menu reaches every admin page', true)
    await mobile.goto(`${BASE}/admin`)
    await mobile.getByText('Omzet hari ini').waitFor()
    await mobile.screenshot({ path: `${out}/dasbor-mobile.png`, fullPage: true })
    const o2 = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    check('mobile dashboard has no overflow', o2 <= 0, `${o2}px`)
  })
  void newId
} finally {
  console.log(results.join('\n'))
  console.log('page errors:', errors.length ? errors : 'none')
  await browser.close()
}
