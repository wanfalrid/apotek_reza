// Phase 7: pharmacist consultation, realtime both ways.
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

try {
  // ---- Guest + navbar ----
  const guest = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage()
  await step('guest', guest, async () => {
    await guest.goto(`${BASE}/`)
    await guest.locator('header').getByRole('link', { name: 'Konsultasi' }).first().click()
    await guest.waitForURL(`${BASE}/konsultasi`)
    await guest.getByText('Masuk untuk mulai bertanya').waitFor()
    const disclaimer = await guest.getByRole('note').innerText()
    check('guest: /konsultasi via navbar, with IGD/119 disclaimer', disclaimer.includes('119') && disclaimer.includes('IGD'))
    for (const w of [768, 1024, 1280]) {
      await guest.setViewportSize({ width: w, height: 800 })
      await guest.goto(`${BASE}/`)
      await guest.waitForTimeout(800)
      const o = await guest.evaluate(() => document.querySelector('header nav').scrollWidth - document.querySelector('header nav').clientWidth)
      check(`landing navbar fits at ${w}px with the new link`, o <= 0, `${o}px`)
    }
  })

  // ---- Customer opens a question ----
  const custCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const cust = await login(custCtx, 'pelanggan@apotekreza.test', 'Pelanggan#Reza2026', '/akun')
  let id
  await step('customer opens', cust, async () => {
    await cust.goto(`${BASE}/konsultasi`)
    await cust.getByLabel(/^Dosis/).check()
    await cust.getByLabel('Judul singkat').fill('Dosis paracetamol sirup anak 15 kg')
    await cust.getByLabel('Pertanyaan', { exact: true }).fill('Anak saya 3 tahun, berat 15 kg, demam 38,5. Berapa ml paracetamol sirup 120 mg/5 mL?')
    await cust.getByLabel(/^Foto/).setInputFiles(FIXTURE)
    await cust.screenshot({ path: `${out}/konsul-form.png`, fullPage: true })
    await cust.getByRole('button', { name: 'Kirim ke apoteker' }).click()
    await cust.waitForURL(/\/konsultasi\/[0-9a-z]{26}$/i)
    id = cust.url().split('/').pop()
    await cust.getByText('Menunggu apoteker').first().waitFor()
    await cust.getByAltText('Foto yang dikirim').waitFor()
    check('customer question sent with photo', true, id)
  })

  // ---- Pharmacist takes it ----
  const phCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const ph = await login(phCtx, 'apoteker@apotekreza.test', 'Apoteker#Reza2026', '/apoteker')
  await step('pharmacist claims', ph, async () => {
    await ph.getByRole('link', { name: 'Konsultasi' }).click()
    const card = ph.locator('li', { hasText: 'Dosis paracetamol sirup anak 15 kg' })
    await card.waitFor()
    await ph.screenshot({ path: `${out}/apoteker-antrean.png` })
    await card.getByRole('button', { name: 'Ambil & balas' }).click()
    await ph.waitForURL(`${BASE}/apoteker/konsultasi/${id}`)
    await ph.getByText('Anak saya 3 tahun').waitFor()
    check('pharmacist takes the session and reads it', true)
  })

  await step('customer sees pharmacist join live', cust, async () => {
    await cust.getByText(/bergabung dan akan menjawab/).waitFor({ timeout: 15000 })
    check('customer sees "bergabung" without reload', true)
  })

  await step('chat both ways', ph, async () => {
    const t0 = Date.now()
    await ph.getByLabel('Tulis pesan').fill('Untuk 15 kg: 7,5 ml (setara 180 mg) tiap 6 jam bila demam, maksimal 4 kali sehari.')
    await ph.getByRole('button', { name: 'Kirim' }).click()
    await cust.getByText('Untuk 15 kg: 7,5 ml').waitFor({ timeout: 15000 })
    check('pharmacist → customer message arrives live', true, `${Date.now() - t0} ms`)

    await ph.getByRole('button', { name: 'Sisipkan produk' }).click()
    await ph.getByLabel('Sisipkan produk dari katalog').fill('sirup')
    await ph.getByRole('button', { name: /Paracetamol sirup anak/ }).click()
    await cust.getByRole('link', { name: /Paracetamol sirup anak/ }).waitFor({ timeout: 15000 })
    const href = await cust.getByRole('link', { name: /Paracetamol sirup anak/ }).getAttribute('href')
    check('product card reaches the customer, links to the product', href?.startsWith('/produk/'), href)

    await cust.getByLabel('Tulis pesan').fill('Baik, terima kasih. Boleh diminum setelah makan?')
    await cust.getByRole('button', { name: 'Kirim' }).click()
    await ph.getByText('Boleh diminum setelah makan?').waitFor({ timeout: 15000 })
    check('customer → pharmacist message arrives live', true)
    await ph.screenshot({ path: `${out}/apoteker-chat.png`, fullPage: true })
  })

  await step('pharmacist closes', ph, async () => {
    await ph.getByRole('button', { name: 'Tutup sesi dengan ringkasan' }).click()
    await ph.getByLabel('Ringkasan untuk pembeli').fill('Paracetamol sirup 7,5 ml tiap 6 jam bila demam, boleh sebelum atau sesudah makan. Ke dokter bila demam lebih dari 3 hari.')
    await ph.getByRole('button', { name: 'Tutup sesi', exact: true }).click()
    await cust.getByText('Ringkasan apoteker').waitFor({ timeout: 15000 })
    await cust.getByText('Sesi ini sudah selesai.').waitFor()
    check('closing with summary updates the customer page live; composer gone', (await cust.getByLabel('Tulis pesan').count()) === 0)
    await cust.screenshot({ path: `${out}/konsul-selesai.png`, fullPage: true })
    await cust.getByRole('button', { name: /Notifikasi, \d+ belum dibaca/ }).click()
    await cust.locator('#notif-panel').getByText('Konsultasi selesai').waitFor()
    check('customer gets "Konsultasi selesai" notification', true)
  })

  // ---- Privacy ----
  const other = await (await browser.newContext()).newPage()
  await other.goto(`${BASE}/daftar`)
  await other.getByLabel('Nama lengkap').fill('Pembeli Lain Konsul')
  await other.getByLabel('Email').fill(`konsul${Date.now()}@example.com`)
  await other.getByLabel('Nomor HP (WhatsApp)').fill('081277776666')
  await other.getByLabel('Password', { exact: true }).fill('rahasia123')
  await other.getByLabel('Ulangi password').fill('rahasia123')
  await other.getByRole('checkbox', { name: /Saya menyetujui/ }).check()
  await other.getByRole('button', { name: 'Buat akun' }).click()
  await other.waitForURL(`${BASE}/akun`)
  await other.goto(`${BASE}/konsultasi/${id}`)
  await other.getByText('Konsultasi tidak ditemukan atau bukan milik Anda.').waitFor()
  check('another customer cannot open the session', true)

  // ---- Admin reads only ----
  const admin = await login(await browser.newContext({ viewport: { width: 1366, height: 900 } }), 'admin@apotekreza.test', 'Admin#Reza2026', '/admin')
  await step('admin read-only', admin, async () => {
    await admin.goto(`${BASE}/admin/konsultasi`)
    await admin.getByRole('link', { name: /Dosis paracetamol sirup anak/ }).click()
    await admin.getByText('Admin hanya dapat membaca percakapan.').waitFor()
    await admin.getByText('Anak saya 3 tahun').waitFor()
    check('admin can read, cannot write', (await admin.getByLabel('Tulis pesan').count()) === 0)
  })

  // ---- Mobile ----
  const mob = await login(await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }), 'pelanggan@apotekreza.test', 'Pelanggan#Reza2026', '/akun')
  await step('mobile', mob, async () => {
    await mob.goto(`${BASE}/konsultasi/${id}`)
    await mob.getByText('Ringkasan apoteker').waitFor()
    const o = await mob.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    check('chat page fits 390px', o <= 0, `${o}px`)
    await mob.screenshot({ path: `${out}/konsul-mobile.png`, fullPage: true })
    await mob.goto(`${BASE}/akun`)
    await mob.getByRole('link', { name: /Dosis paracetamol sirup anak/ }).waitFor()
    check('/akun lists consultation history', true)
  })
} finally {
  console.log(results.join('\n'))
  console.log('page errors:', errors.length ? errors : 'none')
  await browser.close()
}
