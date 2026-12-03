# Landing 3D Interaktif Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ubah landing Apotek Reza menjadi 7 bab "satu kapsul, banyak panggung": tiap bab punya panggung 3D, satu interaksi, dan penjelasan layanan dengan data asli; dirilis lewat situs pratinjau.

**Architecture:** Satu `<Canvas>` tetap di belakang DOM (seperti sekarang). `sceneState` + GSAP timeline ter-pause (diseek dari scroll) mengatur kapsul, kamera, dan bobot tiap panggung (`scene/stages/*`). Interaksi lewat elemen DOM yang menulis `interactState`; panggung membacanya per frame. Label HUD memakai titik jangkar 3D yang diproyeksikan ke layar oleh `Director` dan diposisikan oleh `<HudLayer>` lewat ref (tanpa re-render per frame). Logika murni (jam buka, tata letak orbit, jarak & ongkir) dipisah ke `lib/landing/*` dan diuji dengan Vitest.

**Tech Stack:** React 19, R3F 9, drei 10, @react-three/postprocessing 3, three 0.187, GSAP 3 + ScrollTrigger, Lenis, Tailwind v4, TanStack Query 5, Vitest (baru, dev), Playwright-core (e2e yang ada).

**Spec:** `docs/superpowers/specs/2026-12-03-landing-3d-interaktif-design.md`

## Global Constraints

- Urutan bab: `hero`, `katalog`, `resep`, `layanan`, `cara-pesan`, `konsultasi`, `kunjungi`.
- Tidak ada angka/klaim/testimoni karangan. Angka di HUD hanya dari `/api/store`, `/api/categories`, atau fakta umum yang benar.
- Lembar resep 3D tanpa nama obat/dosis sungguhan. Orbit "Obat resep" berlabel "Hanya dengan resep dokter", tanpa jumlah produk. Kategori ber-`icon === 'prescription'` atau slug `obat-resep` dianggap kategori resep.
- Status buka/tutup hanya bila `opening_hours_confirmed === true`; selain itu teks netral "Kirim pertanyaan kapan saja; apoteker menjawab pada jam operasional." Jam dihitung dalam zona `Asia/Jakarta`.
- Ongkir = `shipping_flat + ceil(km) × shipping_per_km`, di dalam jangkauan bila `km ≤ delivery_radius_km` (sama dengan `backend/app/Services/DeliveryCalculator.php`).
- Semua objek prosedural (lathe/extrude/instanced/`CanvasTexture`); tanpa file .glb/gambar baru; tanpa library 3D baru. Tambahan chunk `webgl` ≤ 60 KB gzip (sekarang ±329 KB gzip).
- Canvas tetap `pointer-events-none`; semua interaksi bisa dengan mouse, sentuh, dan keyboard; konten tetap ada sebagai teks DOM.
- Brand: biru `#00019c` utama, merah `#ee0100` hanya aksen, latar `#e8ebf3`. Kontras teks ≥ 4.5:1 (`e2e/contrast.mjs` tetap 0 masalah).
- Hormati `device.lowPower` (tanpa DOF, properti disederhanakan) dan `motion.reduced` (pose statis, tanpa terbang kamera, hasil akhir langsung).
- Performa: ≥ 30 fps saat scroll di HP Android kelas menengah, ≥ 55 fps di desktop ber-GPU; loop render berhenti bila diam 2 detik atau tab tersembunyi; `PerformanceMonitor` menurunkan DPR.
- Contoh percakapan berlabel "Contoh percakapan", tanpa nama orang sungguhan, tanpa saran dosis spesifik; disclaimer IGD/119 wajib di bab Konsultasi.
- Kerja di branch `feat/landing-3d`; situs utama baru diperbarui setelah pemilik menyetujui pratinjau.

## Review Focus

1. **API gagal/lambat saat landing dibuka**: kartu kategori memakai 6 kartu cadangan, HUD ongkir memakai nilai cadangan `config/site.ts` (radius 10) dengan teks "estimasi", tidak ada `undefined`/`NaN` di layar. → tes di Task 1 (`shippingEstimate` dengan nilai cadangan) dan Task 11 (e2e dengan `/api/*` diblokir).
2. **Ukuran layar berubah / rotasi HP** di tengah bab yang di-pin: anchor dan label HUD tetap menempel, tidak ada overflow. → Task 11 (`setViewportSize` 1440→390 di bab `layanan`, cek overflow 0 dan label di dalam viewport).
3. **Keyboard saja**: buka kapsul, pindai resep, gerakkan pin (panah), pilih stasiun, ganti topik chat bisa tanpa mouse; fokus terlihat. → Task 11 (urutan Tab + Enter/panah, cek efek pada `aria-live`).
4. **Scroll cepat / lompat lewat navbar** ke bab jauh: panggung lain tidak "nyangkut" terlihat, interaksi bab sebelumnya direset. → Task 2 (`stageVisibility` diuji) dan Task 11 (lompat `#kunjungi` dari atas, cek tidak ada label HUD bab lain yang terlihat).
5. **0 kategori aktif atau > 8 kategori**: orbit tidak crash; > 8 digabung "Lainnya". → Task 1 (`orbitLayout` untuk 0, 6, 11 kategori).

---

### Task 1: Logika murni landing + Vitest

**Files:**
- Modify: `frontend/package.json` (devDependency `vitest`, script `"test": "vitest run"`)
- Create: `frontend/src/lib/landing/hours.ts`, `frontend/src/lib/landing/orbits.ts`, `frontend/src/lib/landing/delivery.ts`
- Test: `frontend/src/lib/landing/hours.test.ts`, `orbits.test.ts`, `delivery.test.ts`

**Interfaces:**
- Produces:
  - `type OpenStatus = { state: 'unknown' } | { state: 'open'; closesAt: string } | { state: 'closed'; nextOpening: string | null }`
  - `openStatus(hours: ({ open: string; close: string } | null)[], confirmed: boolean, now: Date): OpenStatus` — `closesAt` "21.00"; `nextOpening` "hari ini pukul 08.00" | "besok pukul 08.00" | "Senin pukul 08.00".
  - `type OrbitCategory = { slug: string; name: string; icon: string | null; products_count?: number }`
  - `type Orbit = { slug: string; name: string; icon: string | null; count: number | null; prescription: boolean; radius: number; tilt: number; phase: number; colorIndex: number; share: number }`
  - `orbitLayout(categories: OrbitCategory[], max = 8): Orbit[]` — radius 1.6 + i·0.42; tilt bergantian ±(0.18 + 0.06·i); `share` = proporsi butiran (jumlah = 1); `count = null` untuk kategori resep dan kategori dengan 0 produk; kategori ke-8 dst. digabung `{ slug: 'lainnya', name: 'Lainnya' }`.
  - `MAP_KM_PER_UNIT = 1.25`; `pinDistanceKm(pin: { x: number; z: number }): number` (jarak ke titik asal × skala, 2 desimal).
  - `shippingEstimate(km: number, s: { radiusKm: number; flat: number; perKm: number }): { within: boolean; fee: number | null }`

- [ ] **Step 1: Tulis tes yang gagal**

```ts
// hours.test.ts  (2026-12-02 = Rabu)
const H = [null, ...Array(5).fill({ open: '08:00', close: '21:00' }), { open: '08:00', close: '15:00' }]
const wib = (s: string) => new Date(`${s}+07:00`)
it('unknown until confirmed', () => expect(openStatus(H, false, wib('2026-12-02T10:00'))).toEqual({ state: 'unknown' }))
it('open now', () => expect(openStatus(H, true, wib('2026-12-02T10:00'))).toEqual({ state: 'open', closesAt: '21.00' }))
it('closed tonight → besok', () => expect(openStatus(H, true, wib('2026-12-02T22:30'))).toEqual({ state: 'closed', nextOpening: 'besok pukul 08.00' }))
it('early morning → hari ini', () => expect(openStatus(H, true, wib('2026-12-02T06:00'))).toEqual({ state: 'closed', nextOpening: 'hari ini pukul 08.00' }))
it('Saturday after 15:00 skips closed Sunday', () => expect(openStatus(H, true, wib('2026-12-05T16:00'))).toEqual({ state: 'closed', nextOpening: 'Senin pukul 08.00' }))
it('never open', () => expect(openStatus(Array(7).fill(null), true, wib('2026-12-02T10:00'))).toEqual({ state: 'closed', nextOpening: null }))

// orbits.test.ts
const cat = (slug: string, icon = 'tablet', n = 3) => ({ slug, name: slug, icon, products_count: n })
it('empty', () => expect(orbitLayout([])).toEqual([]))
it('six orbits, shares sum to 1, rx has no count', () => {
  const o = orbitLayout([cat('obat-bebas'), cat('obat-resep', 'prescription', 4), cat('a'), cat('b'), cat('c'), cat('d')])
  expect(o).toHaveLength(6)
  expect(o.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1)
  expect(o[1]).toMatchObject({ prescription: true, count: null })
  expect(o[0]).toMatchObject({ prescription: false, count: 3, radius: 1.6 })
})
it('zero products shows no number', () => expect(orbitLayout([cat('x', 'tablet', 0)])[0].count).toBeNull())
it('more than max folds into Lainnya', () => {
  const o = orbitLayout(Array.from({ length: 11 }, (_, i) => cat(`k${i}`)))
  expect(o).toHaveLength(8)
  expect(o[7]).toMatchObject({ slug: 'lainnya', name: 'Lainnya', count: 12 })
})

// delivery.test.ts
const S = { radiusKm: 10, flat: 5000, perKm: 1500 }
it('fee rounds km up', () => expect(shippingEstimate(3.2, S)).toEqual({ within: true, fee: 11000 }))
it('edge of radius is within', () => expect(shippingEstimate(10, S)).toEqual({ within: true, fee: 20000 }))
it('outside radius', () => expect(shippingEstimate(10.01, S)).toEqual({ within: false, fee: null }))
it('pin distance uses map scale', () => expect(pinDistanceKm({ x: 3, z: 4 })).toBe(6.25))
```

- [ ] **Step 2:** `cd frontend && npm i -D vitest && npx vitest run` → FAIL (modul belum ada).
- [ ] **Step 3:** Implementasikan ketiga modul. `openStatus` memakai `Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', weekday/hour/minute })` untuk hari & jam WIB; nama hari Indonesia `['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu']`; jam ditulis dengan titik (`08.00`).
- [ ] **Step 4:** `npx vitest run` → PASS (14 tes). `npx tsc -b` bersih.
- [ ] **Step 5:** Commit `feat(landing): logika jam buka, orbit kategori, estimasi ongkir + vitest`.

---

### Task 2: Kerangka 7 bab, state interaksi, jangkar HUD, render hemat daya

**Files:**
- Modify: `frontend/src/lib/store.ts` (CHAPTERS 7 bab; `interactState`)
- Create: `frontend/src/scene/anchors.ts`, `frontend/src/scene/frameloop.ts`, `frontend/src/components/landing/HudLayer.tsx`, `frontend/src/sections/Consultation.tsx` (teks DOM final, lihat Task 9 untuk 3D), `frontend/src/scene/stages/visibility.ts` + `visibility.test.ts`
- Modify: `frontend/src/scene/timeline.ts` (field bobot panggung; segmen 7 bab), `frontend/src/scene/Director.tsx` (proyeksi jangkar; panggil `keepAlive` saat scroll bergerak), `frontend/src/scene/Experience.tsx` (`frameloop="demand"`, `PerformanceMonitor`), `frontend/src/pages/Home.tsx` (section Konsultasi + `<HudLayer/>`), `frontend/src/sections/HowToOrder.tsx` (nomor bab), `frontend/src/sections/Visit.tsx` (nomor bab 07)

**Interfaces:**
- Produces:
  - `interactState: { openPulse: number; hoverCategory: string | null; scanAt: number; homePin: { x: number; z: number }; activeStation: number | null; chatTopic: 'penggunaan_obat' | 'dosis' | 'efek_samping' | 'interaksi' }` (waktu dalam `performance.now()` ms; `homePin` awal `{ x: 2.4, z: 1.6 }`)
  - `sceneState` tambahan: `deskVis, orbitsVis, rxVis, mapVis, stationsVis, chatVis` (0..1), `scan` (0..1, progres pindai dari scroll), `station` (0..3), `chatT` (0..1)
  - `stageVisibility(chapter: number): Record<'desk'|'orbits'|'rx'|'map'|'stations'|'chat', number>` — bobot dari posisi bab (panggung bab k penuh di k, 0 di k±0.75); dipakai timeline dan untuk mengeluarkan panggung lebih awal (bobot < 0.01 → `visible=false`).
  - `registerAnchor(id: string, world: (out: Vector3) => Vector3 | null): () => void`; `projectAnchors(camera: Camera, w: number, h: number): void`; `readAnchor(id: string): { x: number; y: number; visible: boolean } | undefined`
  - `keepAlive(ms = 2000): void` (memanggil `invalidate()` tiap frame sampai tenggat); `useKeepAlive()` hook untuk komponen yang beranimasi
  - `<HudLabel anchor: string; show: boolean; tone?: 'ink' | 'primary' | 'accent'; children: ReactNode />` (garis penunjuk + teks; posisi via ref di rAF; `aria-hidden` karena isinya juga ada di DOM bab)

- [ ] **Step 1:** Tes `visibility.test.ts`: `stageVisibility(1).orbits === 1`, `stageVisibility(1).desk === 0`, `stageVisibility(0.5).desk` dan `.orbits` keduanya di (0,1), `stageVisibility(6)` semua 0 kecuali tidak ada panggung bab 7 (semua 0).
- [ ] **Step 2:** `npx vitest run` → FAIL.
- [ ] **Step 3:** Implementasi semua file di atas; segmen timeline lama dipetakan ulang ke 7 bab (posisi kamera bab 0–4 dipertahankan dulu; bab 5 `konsultasi` = pose kapsul di tengah, sedikit miring; bab 6 = pose `kunjungi` lama). Section Konsultasi: judul "Ragu soal obat? Tanya apoteker.", 3 poin (topik konsultasi, foto boleh dilampirkan, dijawab apoteker), CTA "Tanya apoteker" → `/konsultasi`, disclaimer IGD/119 (komponen `ConsultDisclaimer` yang ada).
- [ ] **Step 4:** `npx vitest run` PASS; `npm run build` lolos; buka `/` di dev: 7 section, scroll mulus, `window.__scroll.current` mencapai 6 di bawah.
- [ ] **Step 5:** Commit `feat(landing): kerangka 7 bab, state interaksi, jangkar HUD, render on-demand`.

---

### Task 3: Bab 1 — panggung "Meja racik" + buka kapsul

**Files:**
- Create: `frontend/src/scene/stages/DeskStage.tsx`, `frontend/src/scene/props/{mortar,blister,bottle,spoon}.ts` (fungsi pembuat geometri)
- Modify: `frontend/src/scene/Capsule.tsx` (respon `interactState.openPulse`: buka 0→1 dalam 0.6 s, tahan 1.6 s, tutup 0.8 s; jangkar `capsule.shell`, `capsule.fill`), `frontend/src/scene/Granules.tsx` (semburan singkat saat pulse), `frontend/src/sections/Hero.tsx` (tombol "Buka kapsul" + klik/Enter pada area drag), `frontend/src/scene/Studio.tsx` (alas kerja bergrid sebagai `CanvasTexture`)

**Interfaces:**
- Consumes: `interactState.openPulse`, `sceneState.deskVis`, `registerAnchor`, `<HudLabel>`, `keepAlive`
- Produces: `DeskStage` (props: none); `makeMortar(): BufferGeometry[]`, `makeBlister(): { tray: BufferGeometry; domes: InstancedMesh args }`, `makeBottle(): BufferGeometry`, `makeSpoon(): BufferGeometry`

- [ ] **Step 1:** Tambah `e2e/landing.mjs` (kerangka; dijalankan per tugas) dengan cek: klik "Buka kapsul" → label HUD "Cangkang" dan "Isi" terlihat ≤ 1 s lalu hilang ≤ 4 s; `Enter` pada area kapsul melakukan hal yang sama.
- [ ] **Step 2:** Jalankan → FAIL.
- [ ] **Step 3:** Implementasi. Properti `lowPower`: tanpa `MeshPhysicalMaterial` transmisi (pakai `MeshStandardMaterial` transparan). Parallax kursor ±0.06 rad pada grup properti, dimatikan bila `motion.reduced`.
- [ ] **Step 4:** `node e2e/landing.mjs` → PASS bagian bab 1; tangkapan layar 1440×900 dan 390×844 ditinjau.
- [ ] **Step 5:** Commit `feat(landing): bab 1 meja racik dan buka kapsul`.

---

### Task 4: Bab 2 — orbit kategori dari API

**Files:**
- Create: `frontend/src/scene/stages/OrbitsStage.tsx`
- Modify: `frontend/src/scene/Granules.tsx` (tujuan butiran ke orbit sesuai `share` dan `orbitsVis`), `frontend/src/sections/Catalog.tsx` (kartu dari `useCategories()`; 6 kartu sekarang jadi cadangan; `onPointerEnter/onFocus` → `interactState.hoverCategory`)

**Interfaces:**
- Consumes: `orbitLayout`, `useCategories()` (`lib/shop.ts`), `interactState.hoverCategory`, `<HudLabel>`
- Produces: jangkar `orbit.<slug>` (titik teratas tiap orbit)

- [ ] **Step 1:** Tambah ke `e2e/landing.mjs`: jumlah kartu = jumlah dari `/api/categories`; hover/fokus kartu "Vitamin & suplemen" → label HUD berisi nama + `products_count` dari API; kartu "Obat resep" → label "Hanya dengan resep dokter" tanpa angka; klik kartu → `/produk?kategori=<slug>`.
- [ ] **Step 2:** Jalankan → FAIL.
- [ ] **Step 3:** Implementasi. Warna orbit dari palet brand (`#00019c`, `#3d4fe0`, `#7f8cf0`, `#0b6b2f`, `#c10000` hanya untuk orbit resep, `#5f6788`, …).
- [ ] **Step 4:** PASS; kontras label HUD dicek oleh `e2e/contrast.mjs`.
- [ ] **Step 5:** Commit `feat(landing): bab 2 orbit kategori`.

---

### Task 5: Bab 3 — lembar resep dan pindai

**Files:**
- Create: `frontend/src/scene/stages/RxSheetStage.tsx`, `frontend/src/scene/textures/prescriptionTexture.ts`
- Modify: `frontend/src/sections/Prescription.tsx` (tombol "Pindai resep", daftar 5 tahap pemeriksaan sebagai teks DOM, `aria-live` saat tahap aktif)

**Interfaces:**
- Consumes: `sceneState.rxVis`, `sceneState.scan`, `interactState.scanAt`, `<HudLabel>`
- Produces: `drawPrescription(ctx: CanvasRenderingContext2D, w: number, h: number): void` (kop "Dokter", baris R/ abstrak, coretan tanda tangan; tidak ada teks nama obat); jangkar `rx.doctor`, `rx.date`, `rx.items`, `rx.usage`, `rx.sign`, `rx.stamp`
- Tahap (urut, persis): "Identitas & SIP dokter", "Tanggal resep", "Nama, kekuatan, dan jumlah obat", "Aturan pakai", "Paraf/tanda tangan dokter"; stempel: "Disetujui apoteker".

- [ ] **Step 1:** e2e: tombol "Pindai resep" → 5 label tampil berurutan lalu "Disetujui apoteker" ≤ 4 s; tanpa klik, scroll ke tengah bab juga memicu pindai; `motion.reduced` (emulasi) → semua tahap langsung tampil.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi (sinar pindai = bidang tipis aditif bergerak; stempel turun dengan pegas pendek).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(landing): bab 3 pindai resep`.

---

### Task 6: Bab 4 — peta jangkauan dan pin rumah

**Files:**
- Create: `frontend/src/scene/stages/MapStage.tsx`, `frontend/src/scene/textures/mapTexture.ts`, `frontend/src/components/landing/PinControl.tsx`
- Modify: `frontend/src/sections/Services.tsx` (HUD ringkasan DOM: jarak, ongkir/di luar jangkauan, catatan "Ilustrasi. Jarak sebenarnya dihitung dari titik peta saat checkout.")
- Modify: `frontend/src/scene/anchors.ts` (ekspor `screenToGround(x: number, y: number): { x: number; z: number } | null` memakai kamera aktif, raycast ke bidang y = 0)

**Interfaces:**
- Consumes: `pinDistanceKm`, `shippingEstimate`, `MAP_KM_PER_UNIT`, `useStore()`/`useSiteInfo()` (radius, `shipping_flat`, `shipping_per_km`; cadangan radius 10, 5000, 1500), `interactState.homePin`
- Produces: `<PinControl>` (overlay DOM; drag pointer/touch; panah ±0.25 unit, Shift ±1; `role="slider"`-like dengan `aria-valuetext` "x km dari apotek, ongkir Rp y")

- [ ] **Step 1:** e2e: drag pin ke titik ±3 km → teks "± 3,… km" dan ongkir = `shipping_flat + ceil(km)·shipping_per_km` dari `/api/store`; drag melewati cincin → "Di luar jangkauan antar"; panah kanan ×4 menggeser pin dan memperbarui teks.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi. Cincin radius = `radiusKm / MAP_KM_PER_UNIT` unit; peta abstrak (jalan, blok, sungai) digambar sekali ke `CanvasTexture` 1024².
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(landing): bab 4 peta jangkauan`.

---

### Task 7: Bab 5 — empat stasiun

**Files:**
- Create: `frontend/src/scene/stages/StationsStage.tsx`
- Modify: `frontend/src/sections/HowToOrder.tsx` (section di-pin 200svh; chip langkah 1–4 → `interactState.activeStation`; langkah aktif ber-`aria-current="step"`)

**Interfaces:**
- Consumes: `sceneState.stationsVis`, `sceneState.station`, `interactState.activeStation`, `scrollToChapter`
- Produces: jangkar `station.0`..`station.3`

- [ ] **Step 1:** e2e: scroll melalui bab → `aria-current` berpindah 1→4; klik chip 3 → stasiun 3 aktif dan label HUD langkah 3 terlihat.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi (lintasan `CatmullRomCurve3`; kapsul menempel di kurva sesuai `station`; ikon stasiun sederhana dari primitive).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(landing): bab 5 empat stasiun`.

---

### Task 8: Bab 6 — gelembung chat konsultasi

**Files:**
- Create: `frontend/src/scene/stages/ChatStage.tsx`, `frontend/src/lib/landing/chatExamples.ts`
- Modify: `frontend/src/sections/Consultation.tsx` (label "Contoh percakapan", tombol "Lihat contoh lain", status jam dari `openStatus`)

**Interfaces:**
- Consumes: `openStatus`, `useStore()`, `interactState.chatTopic`, `sceneState.chatVis`, `sceneState.chatT`
- Produces: `CHAT_EXAMPLES: Record<ChatTopic, { from: 'pembeli' | 'apoteker'; text: string }[]>` (3–4 pesan per topik; tanpa nama orang; tanpa dosis spesifik — mis. arahkan membaca aturan pakai dan konsultasi bila hamil/menyusui)

- [ ] **Step 1:** e2e: bab terlihat → gelembung pertama muncul, indikator mengetik, pesan berikutnya; "Lihat contoh lain" mengganti topik; status: dengan jam belum dikonfirmasi tampil teks netral; disclaimer berisi "119".
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementasi (gelembung = `RoundedBox` tipis + teks dari `CanvasTexture` per pesan; maksimal 4 gelembung sekaligus; `lowPower` maksimal 3).
- [ ] **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(landing): bab 6 konsultasi`.

---

### Task 9: Bab 7 + penyelarasan timeline, HP, dan reduced motion

**Files:**
- Modify: `frontend/src/sections/Visit.tsx` (status buka dari `openStatus`), `frontend/src/scene/timeline.ts` (penyetelan akhir kamera & transisi seluruh 7 bab), `frontend/src/scene/Effects.tsx` (DOF fokus per panggung), `frontend/src/scene/Experience.tsx`

- [ ] **Step 1:** e2e: `emulateMedia({ reducedMotion: 'reduce' })` → setiap bab menampilkan pose akhirnya tanpa transisi panjang; 390×844 dan 1024×768 tanpa overflow; lompat dari atas ke `#kunjungi` → tidak ada label HUD bab lain yang terlihat.
- [ ] **Step 2:** FAIL bila ada yang belum.
- [ ] **Step 3:** Penyetelan; catat draw call (`renderer.info.render.calls`, tampil di `window.__scene` saat DEV) per bab sebelum/sesudah.
- [ ] **Step 4:** PASS; `node e2e/contrast.mjs` 0 masalah; `npm run build` dan ukuran chunk `webgl` naik ≤ 60 KB gzip.
- [ ] **Step 5:** Commit `feat(landing): bab 7, penyelarasan dan aksesibilitas gerak`.

---

### Task 10: Situs pratinjau `apotekreza-uji.duckdns.org`

**Files:**
- Create: `deploy/nginx/apotek-reza-uji.conf` (seperti `apotek-reza.conf`, `root /var/www/apotek_reza_uji/frontend/dist`, API/WebSocket ke backend produksi yang sama, `auth_basic` di seluruh vhost, `X-Robots-Tag: noindex`), `deploy/preview.sh <branch>` (clone/fetch ke `/var/www/apotek_reza_uji`, checkout branch, `npm ci && npm run build` dengan `VITE_REVERB_APP_KEY` produksi)
- Modify: `README.md` (bagian Pratinjau)

- [ ] **Step 1:** Di server: `htpasswd` pengguna `uji` dengan password acak tersimpan di `~/apotek-reza-pratinjau.txt` (chmod 600); tambah `apotekreza-uji.duckdns.org` ke `SANCTUM_STATEFUL_DOMAINS` dan `REVERB_ALLOWED_ORIGINS`; `config:cache`.
- [ ] **Step 2:** Pasang vhost, `certbot --nginx -d apotekreza-uji.duckdns.org --redirect`, `bash deploy/preview.sh feat/landing-3d`.
- [ ] **Step 3:** Verifikasi dari luar: tanpa kredensial → 401; dengan kredensial → 200 dan landing baru; `https://apotekreza.duckdns.org/` masih landing lama; `X-Robots-Tag: noindex` ada.
- [ ] **Step 4:** Jalankan `e2e/landing.mjs` dengan `BASE_URL=https://apotekreza-uji.duckdns.org` (kredensial Basic lewat `httpCredentials`).
- [ ] **Step 5:** Commit `deploy: situs pratinjau`; serahkan ke pemilik untuk ditinjau (tampilan + teks bab Konsultasi + contoh percakapan).

---

### Task 11: Rilis ke situs utama (setelah pemilik setuju)

- [ ] **Step 1:** Seluruh suite: `php artisan test`, `npx vitest run`, `npm run build`, e2e `auth/shop/pay/admin/delivery/consult/landing/contrast` di lokal.
- [ ] **Step 2:** Uji Review Focus 1–3 di `e2e/landing.mjs`: `/api/*` diblokir (kartu cadangan, tanpa `NaN`/`undefined`), rotasi 1440→390 di bab `layanan`, navigasi keyboard penuh.
- [ ] **Step 3:** Merge `feat/landing-3d` ke `main`, push, `bash deploy/deploy.sh` di server.
- [ ] **Step 4:** Smoke produksi (landing tampil, 7 bab, tanpa `pageerror`).
