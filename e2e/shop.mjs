// End-to-end shop flow against the dev servers (Vite :5173 → Laravel :8010).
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

try {
  // ---- Guest catalogue ----
  const guest = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
  guest.on('pageerror', (e) => errors.push(e.message))
  await step('guest catalogue', guest, async () => {
    await guest.goto(`${BASE}/produk`)
    await guest.getByRole('heading', { name: 'Semua produk' }).waitFor()
    await guest.getByText('Paracetamol 500 mg tablet').waitFor()
    const count = await guest.locator('article').count()
    check('guest sees catalogue', count >= 20, `${count} cards`)
    await guest.screenshot({ path: `${out}/produk.png` })
    await guest.getByRole('button', { name: 'Obat resep' }).click()
    await guest.waitForURL(/kategori=obat-resep/)
    await guest.waitForFunction(() => document.querySelectorAll('article').length < 10)
    const rx = await guest.locator('article').count()
    const badges = await guest.locator('article', { hasText: 'Perlu resep' }).count()
    check('obat resep filter shows Rx badge on each', rx === 4 && badges === 4, `${rx} products, ${badges} badges`)
    const buy = await guest.getByRole('link', { name: /Masuk untuk beli/ }).count()
    check('guest gets sign-in instead of cart button', buy > 0)
  })

  // ---- Landing card → catalogue ----
  await step('landing card link', guest, async () => {
    await guest.goto(`${BASE}/`)
    const card = guest.locator('#katalog a[href="/produk?kategori=vitamin-suplemen"]')
    // Cards fade in on scroll (GSAP); scroll there like a visitor would.
    await card.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await card.waitFor({ state: 'visible' })
    await card.click()
    await guest.waitForURL(`${BASE}/produk?kategori=vitamin-suplemen`)
    await guest.getByRole('heading', { name: 'Vitamin & suplemen' }).waitFor()
    check('landing catalog card → /produk?kategori=vitamin-suplemen', true)
  })

  // ---- Customer purchase ----
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))

  await step('login', page, async () => {
    await page.goto(`${BASE}/masuk?next=%2Fproduk`)
    await page.getByLabel('Email').fill('pelanggan@apotekreza.test')
    await page.getByLabel('Password').fill('Pelanggan#Reza2026')
    await page.getByRole('button', { name: 'Masuk' }).click()
    await page.waitForURL(`${BASE}/produk`)
    check('customer login → /produk (next)', true)
    // Start from an empty cart regardless of earlier runs.
    const xsrf = (await ctx.cookies()).find((c) => c.name === 'XSRF-TOKEN')
    const cleared = await page.request.delete(`${BASE}/api/cart`, {
      headers: { Referer: `${BASE}/`, Accept: 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(xsrf.value) },
    })
    if (cleared.status() !== 204) throw new Error(`clear cart ${cleared.status()}`)
    await page.reload()
  })

  await step('add to cart', page, async () => {
    const card = page.locator('article', { hasText: 'Paracetamol 500 mg tablet' })
    await card.getByRole('button', { name: '+ Keranjang' }).click()
    await card.getByRole('button', { name: 'Masuk keranjang' }).waitFor()
    await page.goto(`${BASE}/produk/amoksisilin-500-mg-kapsul`)
    await page.getByText('Obat ini hanya diserahkan dengan resep dokter').waitFor()
    await page.screenshot({ path: `${out}/detail-rx.png` })
    await page.getByRole('button', { name: '+ Keranjang' }).click()
    await page.getByRole('link', { name: /Keranjang, 2 barang/ }).waitFor()
    check('cart badge shows 2 items', true)
  })

  await step('cart page', page, async () => {
    await page.goto(`${BASE}/keranjang`)
    await page.getByText('Keranjang berisi obat resep').waitFor()
    await page.getByRole('group', { name: /Jumlah Paracetamol/ }).first().getByRole('button', { name: 'Tambah' }).click()
    await page.getByText('3 barang').waitFor()
    check('quantity stepper updates the cart', true)
    await page.screenshot({ path: `${out}/keranjang.png` })
  })

  let code
  await step('checkout with delivery + prescription', page, async () => {
    await page.getByRole('link', { name: 'Lanjut ke checkout' }).click()
    await page.waitForURL(`${BASE}/checkout`)
    await page.getByLabel('Diantar staf apotek').check()
    // A returning customer sees their saved addresses first.
    const newAddress = page.getByRole('button', { name: '+ Alamat baru' })
    await Promise.race([newAddress.waitFor(), page.getByLabel('Nama alamat').waitFor()])
    if (await newAddress.isVisible()) await newAddress.click()
    await page.getByLabel('Nama alamat').waitFor()
    await page.getByLabel('Alamat lengkap').fill('Jl. Contoh Uji No. 12, RT 01/RW 02, Sindangkasih')
    // Drop the pin ~1 km north of the pharmacy.
    const map = page.locator('.leaflet-container')
    const box = await map.boundingBox()
    await page.mouse.click(box.x + box.width / 2 + 20, box.y + box.height / 2 - 50)
    await page.getByText(/dari apotek · ongkir/).waitFor()
    await page.screenshot({ path: `${out}/checkout-alamat.png`, fullPage: true })
    await page.getByRole('button', { name: 'Simpan alamat' }).click()
    await page.getByText('Alamat pengantaran').waitFor()
    check('address saved with distance + fee', true)

    await page.locator('input[type=file]').setInputFiles(FIXTURE)
    await page.getByRole('button', { name: 'Unggah resep', exact: true }).click()
    await page.getByText('gambar-uji.png').first().waitFor()
    await page.getByRole('button', { name: 'Unggah resep', exact: true }).waitFor({ state: 'detached' })
    check('prescription uploaded and selected', await page.locator('input[name=prescription]:checked').count() === 1)

    await page.screenshot({ path: `${out}/checkout.png`, fullPage: true })
    await page.getByRole('button', { name: 'Buat pesanan' }).click()
    await page.waitForURL(/\/pesanan\/AR-/)
    code = page.url().split('/pesanan/')[1]
    await page.getByText('Menunggu verifikasi resep').first().waitFor()
    check('order placed, held for prescription review', true, code)
    await page.screenshot({ path: `${out}/pesanan.png`, fullPage: true })
  })

  await step('cart emptied', page, async () => {
    await page.goto(`${BASE}/keranjang`)
    await page.getByText('Keranjang masih kosong').waitFor()
    check('cart emptied after order', true)
  })

  await step('prescription file opens for owner', page, async () => {
    // Click the real link (new tab), exactly as a customer would.
    await page.goto(`${BASE}/pesanan/${code}`)
    const [res, popup] = await Promise.all([
      ctx.waitForEvent('response', (r) => r.url().includes('/prescriptions/') && r.url().endsWith('/file')),
      page.waitForEvent('popup'),
      page.getByRole('link', { name: 'Lihat file resep' }).click(),
    ])
    check('owner can open prescription file from the order page', res.status() === 200, `${res.status()} ${res.headers()['content-type']}`)
    await popup.close()
  })

  await step('account lists the order', page, async () => {
    await page.goto(`${BASE}/akun`)
    await page.getByText(code).waitFor()
    check('order listed in /akun', true)
  })

  // ---- Another customer cannot see the order or the file ----
  const other = await (await browser.newContext()).newPage()
  await other.goto(`${BASE}/daftar`)
  await other.getByLabel('Nama lengkap').fill('Pelanggan Lain E2E')
  await other.getByLabel('Email').fill(`e2e${Date.now()}@example.com`)
  await other.getByLabel('Nomor HP (WhatsApp)').fill('081299998888')
  await other.getByLabel('Password', { exact: true }).fill('rahasia123')
  await other.getByLabel('Ulangi password').fill('rahasia123')
  await other.getByRole('checkbox', { name: /Saya menyetujui/ }).check()
  await other.getByRole('button', { name: 'Buat akun' }).click()
  await other.waitForURL(`${BASE}/akun`)
  const forbidden = await other.request.get(`${BASE}/api/orders/${code}`, { headers: { Referer: `${BASE}/akun`, Accept: 'application/json' } })
  check("other customer gets 403 on someone else's order", forbidden.status() === 403, String(forbidden.status()))
  await other.goto(`${BASE}/pesanan/${code}`)
  await other.getByText('Pesanan tidak ditemukan di akun Anda.').waitFor()
  check('order page shows not-found to other customer', true)

  // ---- Mobile catalogue ----
  const mobile = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage()
  await mobile.goto(`${BASE}/produk`)
  await mobile.getByText('Paracetamol 500 mg tablet').waitFor()
  await mobile.screenshot({ path: `${out}/produk-mobile.png` })
  const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  check('no horizontal overflow on mobile catalogue', overflow <= 0, `${overflow}px`)
  await mobile.goto(`${BASE}/`)
  await mobile.waitForTimeout(1500)
  const navOverflow = await mobile.evaluate(() => document.querySelector('header nav')?.scrollWidth - document.querySelector('header nav')?.clientWidth)
  check('landing navbar fits on mobile', navOverflow <= 0, `${navOverflow}px`)
  await mobile.screenshot({ path: `${out}/landing-mobile.png` })
} finally {
  console.log(results.join('\n'))
  console.log('page errors:', errors.length ? errors : 'none')
  await browser.close()
}
