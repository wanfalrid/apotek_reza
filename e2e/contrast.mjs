// WCAG contrast audit: every visible text node vs. its effective background (opaque ancestors, alpha blended).
import { chromium } from 'playwright-core'
import { CHROME, FIXTURE, prepareOutput } from './support.mjs'
const BASE = process.env.BASE_URL ?? 'http://localhost:5173'
// Against the preview: PREVIEW_USER/PREVIEW_PASS (Basic Auth), RESOLVE_IP, and ROLES=guest (staff
// fixtures only exist locally).
const host = new URL(BASE).host
const b = await chromium.launch({
  executablePath: CHROME,
  args: process.env.RESOLVE_IP ? [`--host-resolver-rules=MAP ${host} ${process.env.RESOLVE_IP}`] : [],
})
const httpCredentials = process.env.PREVIEW_USER ? { username: process.env.PREVIEW_USER, password: process.env.PREVIEW_PASS } : undefined
const roles = process.env.ROLES?.split(',')

const audit = () => {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a } }
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const blend = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 })
  const bgOf = (el) => {
    const layers = []
    for (let n = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n)
      if (cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('url')) return null // gradient: skip
      const c = parse(cs.backgroundColor)
      if (c && c.a > 0) { layers.push(c); if (c.a >= 1) break }
    }
    let base = { r: 255, g: 255, b: 255, a: 1 }
    for (const l of layers.reverse()) base = blend(l, base)
    return base
  }
  const out = []
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const seen = new Set()
  while (walker.nextNode()) {
    const t = walker.currentNode; const el = t.parentElement
    if (!el || seen.has(el) || !t.textContent.trim()) continue
    seen.add(el)
    const cs = getComputedStyle(el)
    const rect = el.getBoundingClientRect()
    if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0 || rect.width === 0 || el.closest('[aria-hidden="true"], .sr-only, canvas, .leaflet-container, iframe')) continue
    let opacity = 1; for (let n = el; n; n = n.parentElement) opacity *= +getComputedStyle(n).opacity
    if (opacity < 0.95) continue // still animating in
    const fg = parse(cs.color); const bg = bgOf(el); if (!fg || !bg) continue
    const f = fg.a < 1 ? blend(fg, bg) : fg
    const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)
    const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700
    const large = size >= 24 || (bold && size >= 18.66)
    const need = large ? 3 : 4.5
    if (ratio < need) out.push(`${ratio.toFixed(2)} < ${need}  "${t.textContent.trim().slice(0, 50)}"  ${cs.color} on rgb(${bg.r|0},${bg.g|0},${bg.b|0})`)
  }
  return [...new Set(out)]
}

async function login(email, pw) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 900 }, httpCredentials })
  const p = await ctx.newPage()
  await p.goto(`${BASE}/masuk`); await p.getByLabel('Email').fill(email); await p.getByLabel('Password').fill(pw)
  await p.getByRole('button', { name: 'Masuk' }).click(); await p.waitForURL((u) => !u.pathname.startsWith('/masuk'))
  return p
}

const pages = {
  guest: [null, ['/', '/produk', '/produk/amoksisilin-500-mg-kapsul', '/konsultasi', '/masuk', '/daftar', '/kebijakan-privasi']],
  pelanggan: [['pelanggan@apotekreza.test', 'Pelanggan#Reza2026'], ['/akun', '/keranjang', '/checkout', '/konsultasi']],
  apoteker: [['apoteker@apotekreza.test', 'Apoteker#Reza2026'], ['/apoteker', '/apoteker/konsultasi']],
  kurir: [['kurir@apotekreza.test', 'Kurir#Reza2026'], ['/kurir']],
  admin: [['admin@apotekreza.test', 'Admin#Reza2026'], ['/admin', '/admin/pesanan', '/admin/produk', '/admin/produk/1', '/admin/kategori', '/admin/resep', '/admin/konsultasi', '/admin/laporan', '/admin/pengguna', '/admin/pengaturan']],
}
let total = 0
for (const [who, [cred, paths]] of Object.entries(pages)) {
  if (roles && !roles.includes(who)) continue
  const p = cred ? await login(...cred) : await (await b.newContext({ viewport: { width: 1366, height: 900 }, httpCredentials })).newPage()
  for (const path of paths) {
    await p.goto(BASE + path); await p.waitForLoadState('networkidle').catch(() => {}); await p.waitForTimeout(path === '/' ? 1500 : 800)
    if (path === '/') { // landing: scroll through so reveal animations finish
      const end = await p.evaluate(() => document.documentElement.scrollHeight)
      for (let y = 0; y < end; y += 700) { await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(250) }
    }
    const issues = await p.evaluate(audit)
    total += issues.length
    console.log(`${issues.length ? 'FAIL' : 'ok  '} ${who.padEnd(9)} ${path}${issues.length ? '\n     ' + issues.slice(0, 8).join('\n     ') : ''}`)
  }
}
console.log('total issues:', total)
await b.close()
