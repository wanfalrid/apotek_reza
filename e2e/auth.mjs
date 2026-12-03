// End-to-end auth through the Vite proxy with real Sanctum cookies.
import { chromium } from 'playwright-core'
import { CHROME, FIXTURE, prepareOutput } from './support.mjs'

const out = prepareOutput(import.meta.url)
const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
const browser = await chromium.launch({ executablePath: CHROME })
const results = []
const check = (name, ok, detail = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`)

async function login(page, email, password) {
  await page.goto(`${BASE}/masuk`)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Masuk' }).click()
}

const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

// 1. Guest opening a panel is sent to login with ?next
await page.goto(`${BASE}/admin/pengguna`)
await page.waitForURL(/\/masuk\?next=/)
check('guest /admin/pengguna -> /masuk?next', page.url().includes('next=%2Fadmin%2Fpengguna'), page.url())
await page.screenshot({ path: `${out}/login.png` })

// 2. Wrong password shows the Indonesian error
await page.getByLabel('Email').fill('admin@apotekreza.test')
await page.getByLabel('Password').fill('salah-sekali')
await page.getByRole('button', { name: 'Masuk' }).click()
await page.getByText('Email atau password salah.').waitFor({ timeout: 10000 })
check('wrong password -> Indonesian error', true)

// 3. Admin login honours ?next inside the admin area
await page.getByLabel('Password').fill('Admin#Reza2026')
await page.getByRole('button', { name: 'Masuk' }).click()
await page.waitForURL(`${BASE}/admin/pengguna`)
check('admin login -> /admin/pengguna (next)', true)
try {
  await page.getByRole('cell', { name: /Kurir Apotek Reza/ }).waitFor({ timeout: 15000 })
} catch (e) {
  await page.screenshot({ path: `${out}/FAIL-admin.png`, fullPage: true })
  console.log('URL at failure:', page.url(), 'errors:', errors)
  throw e
}
await page.screenshot({ path: `${out}/admin-users.png`, fullPage: true })

// 4. Admin opening the customer panel is bounced to their own panel
await page.goto(`${BASE}/akun`)
await page.waitForURL(`${BASE}/admin`)
check('admin /akun -> /admin', true)

// 5. Session survives a reload (cookie auth, not memory)
await page.reload()
await page.getByRole('heading', { name: 'Dasbor' }).waitFor()
check('session survives reload', true)

// 6. Logout, then /admin is protected again
await page.getByRole('button', { name: 'Keluar' }).click()
await page.waitForURL(`${BASE}/masuk`)
await page.goto(`${BASE}/admin`)
await page.waitForURL(/\/masuk\?next=/)
check('after logout /admin -> login', true)

// 7. Each role lands on its own panel; next pointing at another panel is ignored
for (const [email, pw, home] of [
  ['apoteker@apotekreza.test', 'Apoteker#Reza2026', '/apoteker'],
  ['kurir@apotekreza.test', 'Kurir#Reza2026', '/kurir'],
  ['pelanggan@apotekreza.test', 'Pelanggan#Reza2026', '/akun'],
]) {
  const c = await browser.newContext()
  const p = await c.newPage()
  await p.goto(`${BASE}/masuk?next=%2Fadmin`)
  await p.getByLabel('Email').fill(email)
  await p.getByLabel('Password').fill(pw)
  await p.getByRole('button', { name: 'Masuk' }).click()
  await p.waitForURL(`${BASE}${home}`)
  check(`${email} -> ${home} (next=/admin ignored)`, true)
  if (home === '/kurir') await p.screenshot({ path: `${out}/kurir-mobile.png` })
  await c.close()
}

// 8. Register a new customer through the UI
const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } })
const p2 = await c2.newPage()
await p2.goto(`${BASE}/daftar`)
await p2.getByLabel('Nama lengkap').fill('Pelanggan Uji E2E')
await p2.getByLabel('Email').fill(`e2e${Date.now()}@example.com`)
await p2.getByLabel('Nomor HP (WhatsApp)').fill('0812 3456 7899')
await p2.getByLabel('Password', { exact: true }).fill('rahasia123')
await p2.getByLabel('Ulangi password').fill('rahasia123')
await p2.getByRole('checkbox', { name: /Saya menyetujui/ }).check()
await p2.screenshot({ path: `${out}/register-mobile.png`, fullPage: true })
await p2.getByRole('button', { name: 'Buat akun' }).click()
await p2.waitForURL(`${BASE}/akun`)
check('register -> /akun as customer', true)
await p2.screenshot({ path: `${out}/akun-mobile.png`, fullPage: true })
await c2.close()

console.log(results.join('\n'))
console.log('page errors:', errors.length ? errors : 'none')
await browser.close()
