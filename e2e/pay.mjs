// Phase 4: payment + order status flow through the real UI (simulation mode, no Midtrans keys).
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

async function api(page, method, path) {
  const xsrf = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')
  return page.request.fetch(`${BASE}/api${path}`, {
    method,
    headers: { Referer: `${BASE}/`, Accept: 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(xsrf?.value ?? '') },
  })
}

async function buy(page, slug, { rx = false } = {}) {
  const cleared = await api(page, 'DELETE', '/cart')
  if (cleared.status() !== 204) throw new Error(`clear cart ${cleared.status()}`)
  await page.goto(`${BASE}/produk/${slug}`)
  await page.getByRole('button', { name: '+ Keranjang' }).click()
  await page.getByRole('link', { name: /Keranjang, 1 barang/ }).waitFor()
  await page.goto(`${BASE}/checkout`)
  await page.getByLabel('Ambil di apotek').check()
  if (rx) {
    await page.locator('input[type=file]').setInputFiles(FIXTURE)
    await page.getByRole('button', { name: 'Unggah resep', exact: true }).click()
    await page.getByRole('button', { name: 'Unggah resep', exact: true }).waitFor({ state: 'detached' })
  }
  await page.getByRole('button', { name: 'Buat pesanan' }).click()
  await page.waitForURL(/\/pesanan\/AR-/)
  return page.url().split('/pesanan/')[1]
}

try {
  const customerCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const customer = await login(customerCtx, 'pelanggan@apotekreza.test', 'Pelanggan#Reza2026', '/akun')

  // ---- 1. Online payment (simulation) ----
  let code1
  await step('online payment', customer, async () => {
    code1 = await buy(customer, 'paracetamol-500-mg-tablet')
    await customer.getByRole('heading', { name: 'Pilih cara bayar' }).waitFor()
    await customer.screenshot({ path: `${out}/bayar-pilih.png`, fullPage: true })
    await customer.getByLabel('Bayar online (Midtrans)').check()
    await customer.getByRole('button', { name: /^Bayar Rp/ }).click()
    await customer.getByText('Mode simulasi').waitFor()
    await customer.screenshot({ path: `${out}/bayar-simulasi.png`, fullPage: true })
    await customer.getByRole('button', { name: 'Bayar berhasil' }).click()
    await customer.getByText('Lunas').waitFor()
    await customer.getByText('Pembayaran online diterima').waitFor()
    const badge = await customer.locator('h1').locator('xpath=../..').getByText('Diproses').count()
    check('online payment → Lunas, order Diproses', badge > 0, code1)
    await customer.screenshot({ path: `${out}/bayar-lunas.png`, fullPage: true })
  })

  // ---- 2. Prescription order is held, pharmacist approves ----
  let code2
  await step('rx held', customer, async () => {
    code2 = await buy(customer, 'amoksisilin-500-mg-kapsul', { rx: true })
    await customer.getByText('Cara bayar bisa dipilih setelah apoteker menyetujui resep Anda.').waitFor()
    const payButtons = await customer.getByRole('button', { name: /Bayar|Konfirmasi cara bayar/ }).count()
    check('rx order shows no payment options before approval', payButtons === 0)
    const res = await api(customer, 'POST', `/orders/${code2}/pay?method=bayar_di_apotek`)
    check('API refuses to pay rx order before approval', res.status() === 422, String(res.status()))
  })

  const pharmCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const pharm = await login(pharmCtx, 'apoteker@apotekreza.test', 'Apoteker#Reza2026', '/apoteker')
  await step('pharmacist approves', pharm, async () => {
    const card = pharm.locator('article', { hasText: code2 })
    await card.waitFor()
    await pharm.screenshot({ path: `${out}/apoteker-resep.png`, fullPage: true })
    const [file] = await Promise.all([
      pharmCtx.waitForEvent('response', (r) => r.url().includes('/prescriptions/') && r.url().endsWith('/file')),
      pharmCtx.waitForEvent('page'),
      card.getByRole('link', { name: /Buka file resep/ }).click(),
    ])
    check('pharmacist opens the prescription file', file.status() === 200, String(file.status()))
    await card.getByLabel(/Catatan untuk pembeli/).fill('Resep sesuai, dosis sudah dicek.')
    await card.getByRole('button', { name: 'Setujui resep' }).click()
    await card.waitFor({ state: 'detached' })
    check('approved order leaves the review queue', true)
  })

  await step('customer pays at counter', customer, async () => {
    await customer.goto(`${BASE}/pesanan/${code2}`)
    await customer.getByRole('heading', { name: 'Pilih cara bayar' }).waitFor()
    const labels = await customer.getByRole('radiogroup', { name: 'Cara bayar' }).locator('label').allInnerTexts()
    check('pickup offers online + pay at counter, not COD', labels.length === 2 && !labels.some((l) => l.includes('COD')), labels.map((l) => l.split('\n')[0]).join(' | '))
    await customer.getByLabel('Bayar di apotek saat ambil').check()
    await customer.getByRole('button', { name: 'Konfirmasi cara bayar' }).click()
    await customer.getByText(/untuk dibayar di kasir/).waitFor()
    check('pay-at-counter → order Diproses with cash reminder', true)
  })

  await step('pharmacist prepares and hands over', pharm, async () => {
    await pharm.getByRole('tab', { name: 'Perlu disiapkan' }).click()
    const card = pharm.locator('article', { hasText: code2 })
    await card.getByRole('button', { name: 'Tandai siap diambil' }).click()
    await card.waitFor({ state: 'detached' })
    await pharm.getByRole('tab', { name: 'Siap diambil' }).click()
    const ready = pharm.locator('article', { hasText: code2 })
    await pharm.screenshot({ path: `${out}/apoteker-siap.png`, fullPage: true })
    await ready.getByRole('button', { name: /Serahkan & terima Rp/ }).click()
    await ready.waitFor({ state: 'detached' })
    check('pickup order: siap diambil → selesai with cash recorded', true)
  })

  await step('customer sees completed + paid', customer, async () => {
    await customer.reload()
    await customer.getByText('Lunas').waitFor()
    await customer.getByText('Pembayaran tunai diterima.').waitFor()
    check('customer order page: Selesai + Lunas', true)
    await customer.screenshot({ path: `${out}/pesanan-selesai.png`, fullPage: true })
  })

  // ---- 3. Customer cancels, stock returns ----
  await step('customer cancels', customer, async () => {
    const before = (await (await customer.request.get(`${BASE}/api/products/vitamin-c-500-mg-tablet`)).json()).data.stock
    const code3 = await buy(customer, 'vitamin-c-500-mg-tablet')
    const during = (await (await customer.request.get(`${BASE}/api/products/vitamin-c-500-mg-tablet`)).json()).data.stock
    await customer.getByRole('button', { name: 'Batalkan pesanan' }).click()
    await customer.getByLabel('Alasan (opsional)').fill('Salah pilih produk')
    await customer.getByRole('button', { name: 'Ya, batalkan' }).click()
    await customer.getByText('Dibatalkan pembeli. Alasan: Salah pilih produk').waitFor()
    const after = (await (await customer.request.get(`${BASE}/api/products/vitamin-c-500-mg-tablet`)).json()).data.stock
    check('cancel restores stock', during === before - 1 && after === before, `${before} → ${during} → ${after}`)
    const gone = await customer.getByRole('heading', { name: 'Pilih cara bayar' }).count()
    check('cancelled order offers no payment', gone === 0, code3)
  })

  // ---- 4. Mobile order page ----
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  const mobile = await login(mobileCtx, 'pelanggan@apotekreza.test', 'Pelanggan#Reza2026', '/akun')
  await step('mobile payment panel', mobile, async () => {
    const code4 = await buy(mobile, 'paracetamol-500-mg-tablet')
    await mobile.getByRole('heading', { name: 'Pilih cara bayar' }).waitFor()
    const payTop = await mobile.getByRole('heading', { name: 'Pilih cara bayar' }).boundingBox()
    const itemsTop = await mobile.getByRole('heading', { name: 'Isi pesanan' }).boundingBox()
    check('mobile: payment panel comes before the item list', payTop.y < itemsTop.y)
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    check('mobile order page has no horizontal overflow', overflow <= 0, `${overflow}px`)
    await mobile.screenshot({ path: `${out}/bayar-mobile.png`, fullPage: true })
    await api(mobile, 'POST', `/orders/${code4}/cancel`)
  })

  // ---- 5. Admin sees the orders board ----
  const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const admin = await login(adminCtx, 'admin@apotekreza.test', 'Admin#Reza2026', '/admin')
  await step('admin orders', admin, async () => {
    await admin.getByRole('link', { name: 'Pesanan' }).click()
    await admin.waitForURL(`${BASE}/admin/pesanan`)
    await admin.getByRole('tab', { name: 'Semua', exact: true }).click()
    await admin.locator('article', { hasText: code1 }).waitFor()
    check('admin /admin/pesanan lists orders', true)
    await admin.screenshot({ path: `${out}/admin-pesanan.png`, fullPage: true })
  })
} finally {
  console.log(results.join('\n'))
  console.log('page errors:', errors.length ? errors : 'none')
  await browser.close()
}
