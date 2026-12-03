# Landing 3D interaktif: "Satu kapsul, banyak panggung"

Tanggal: 3 Desember 2026 · Status: menunggu persetujuan dokumen oleh pemilik

## 1. Maksud dan alasan

Pemilik ingin landing Apotek Reza terasa **modern sebagai tontonan** (rujukan gaya: oryzo.ai) **sekaligus
membuat orang paham layanannya**. Kesepakatan: setiap bab scroll menjadi satu "panggung" yang punya momen
visual sendiri dan satu interaksi yang *memperagakan* satu layanan nyata memakai data asli dari sistem.
Tontonan dipakai untuk menjelaskan, bukan sebagai hiasan.

Dari oryzo.ai yang diambil hanya **cara bercerita**: satu objek utama sepanjang halaman, suasana yang berganti
per bab, bab yang tertahan (pinned) selama di-scroll, anotasi bergaya HUD (titik, garis penunjuk, kartu data
kecil), dan interaksi langsung pada objek. Tidak ada aset, model, teks, warna, atau merek oryzo/Lusion yang
dipakai.

## 2. Tujuan, bukan tujuan, dan yang membuatnya gagal

**Tujuan**
- 7 bab, masing-masing: panggung 3D sendiri + satu interaksi + penjelasan layanan dengan data nyata.
- Kapsul tetap tokoh utama dan berkesinambungan antar bab (tidak "putus" seperti galeri).
- Setiap interaksi berujung pada tindakan nyata (katalog, checkout, konsultasi, arah ke apotek).

**Bukan tujuan**
- Bukan menyalin oryzo.ai atau membuat halaman sepanjang 55 layar.
- Tidak mengganti halaman lain (toko, panel) dan tidak menambah fitur backend baru kecuali endpoint baca kecil
  bila diperlukan (lihat 6.3).
- Tidak memakai model 3D berat (.glb besar) atau video.

**Gagal walaupun "jalan"**, bila:
- Ada angka, klaim, testimoni, atau rating karangan (aturan wajib proyek). Semua angka di HUD berasal dari
  data sistem atau fakta umum yang benar (mis. tahapan verifikasi resep).
- Obat keras/resep tampil sebagai promosi. Panggung resep menampilkan **lembar resep generik tanpa nama obat
  sungguhan**; katalog menampilkan **kategori**, bukan produk resep.
- Informasi hanya bisa didapat lewat interaksi 3D. Semua isi tetap ada sebagai teks DOM yang terbaca pembaca
  layar dan mesin pencari; 3D adalah lapisan tambahan.
- Halaman terasa berat di HP kelas menengah atau baterai cepat habis.
- Kontras teks turun di bawah 4.5:1 (audit `e2e/contrast.mjs` harus tetap 0 masalah).

## 3. Batasan

- Stack yang ada: R3F 9 + drei 10 + postprocessing, GSAP timeline ter-pause yang di-*seek* dari
  `scrollState.current`, Lenis + ScrollTrigger, satu `<Canvas>` tetap (`fixed inset-0`, `pointer-events-none`)
  di belakang section DOM. Landing 3D tetap hanya dimuat di Beranda (lazy).
- Semua objek baru **prosedural** (lathe/extrude/instanced + `CanvasTexture` buatan sendiri). Tekstur peta
  dan lembar resep digambar dengan Canvas 2D di runtime, bukan file gambar.
- Anggaran: chunk `webgl` sekarang ±329 KB gzip; tambahan kode scene ≤ ±60 KB gzip. Tidak ada library 3D baru.
- Satu canvas, satu render loop. Panggung yang tidak terlihat tidak dirender (`visible=false`, tidak dihitung di
  `useFrame`).
- Warna brand: biru `#00019c` utama, merah `#ee0100` hanya aksen, latar `#e8ebf3`.
- `device.lowPower` (HP/tablet) dan `motion.reduced` (prefers-reduced-motion) sudah ada dan wajib dihormati.

## 4. Pendekatan yang dipertimbangkan

| | Pendekatan | Untung | Rugi |
|---|---|---|---|
| **A (dipilih)** | Satu kapsul, banyak panggung dalam canvas yang sama | Paling sinematik, satu cerita utuh, sesuai rujukan | Pekerjaan terbesar; perlu disiplin performa |
| B | Galeri bab mandiri, tiap bab canvas/objek sendiri dimuat saat terlihat | Modular, ringan per bagian | Terasa terpotong-potong, kurang "wow" |
| C | Upgrade ringan: HUD + interaksi kecil di scene sekarang | Cepat, risiko kecil | Lompatannya kecil, tidak mencapai rasa yang diminta |

Pemilik memilih **A** karena hanya pendekatan ini yang memenuhi tontonan dan pemahaman sekaligus.

## 5. Alur bab (7 bab)

Urutan `CHAPTERS` menjadi: `hero`, `katalog`, `resep`, `layanan`, `cara-pesan`, `konsultasi`, `kunjungi`
(bab `konsultasi` baru; section DOM baru `sections/Consultation.tsx`). Panjang tiap bab ±150–200 svh,
bab berinteraksi berat (resep, layanan, cara-pesan) di-*pin* sehingga ada ruang scroll untuk animasi di dalamnya.

### Bab 1 — Pembuka: "Meja racik"
- **Panggung**: kapsul di atas alas kerja (cutting mat bergrid, warna surface), dengan 3–4 properti prosedural:
  lumpang & alu (lathe), blister kemasan (box + kubah instanced), botol kaca kecil (lathe, material transmisi
  ringan), sendok takar. Cahaya studio lembut; kamera sedikit dari atas, mirip pembuka oryzo, lalu turun ke
  sudut produk.
- **Interaksi**: drag memutar kapsul (sudah ada); **klik/ketuk kapsul atau tombol "Buka kapsul"** membuka dua
  cangkang dan menyemburkan butiran sebentar, lalu menutup. Kursor yang bergerak memiringkan properti sedikit
  (parallax).
- **HUD**: garis penunjuk tipis ke bagian kapsul ("Cangkang", "Isi"), muncul setelah dibuka.
- **Layanan**: apotek modern dengan apoteker penanggung jawab (nama dari Pengaturan toko).

### Bab 2 — Katalog: "Orbit kategori"
- **Panggung**: alas memudar; latar bergeser ke ruang kosong bergradien. Kapsul terbuka, butiran menyusun
  **6 orbit** (satu per kategori) dengan warna aksen berbeda yang tetap dalam palet brand.
- **Interaksi**: hover/fokus kartu kategori (DOM yang sudah ada) → orbit yang sesuai menyala dan butirannya
  berputar lebih cepat; label HUD di orbit menampilkan **nama kategori + jumlah produk aktif** (data nyata dari
  `/api/categories`). Klik → `/produk?kategori=…` (sudah ada).
- **Aturan**: tidak ada nama atau gambar produk resep di bab ini.

### Bab 3 — Resep: "Pindai resep"
- **Panggung**: kamera menyelam melewati celah kapsul (sudah ada) dan keluar di depan **lembar resep 3D**
  (bidang kertas sedikit melengkung, tekstur Canvas 2D: kop "Dokter …", baris R/ berupa garis-garis abstrak,
  tanda tangan coretan; **tanpa nama obat atau dosis sungguhan**).
- **Interaksi**: tombol **"Pindai resep"** (dan otomatis saat bab di-scroll sampai tengah) → sinar pindai
  menyapu kertas; penanda HUD muncul berurutan pada bagian kertas: *Identitas & SIP dokter*, *Tanggal resep*,
  *Nama, kekuatan, jumlah obat*, *Aturan pakai*, *Paraf/tanda tangan*; lalu **stempel "Disetujui apoteker"**
  turun ke kertas. Tahapan ini sesuai skrining resep yang memang dilakukan apoteker.
- **Teks**: "Obat resep baru bisa dibayar setelah apoteker menyetujui resep Anda." CTA "Pesan obat resep".

### Bab 4 — Layanan (ambil atau antar): "Peta jangkauan"
- **Panggung**: kamera naik; di bawahnya **peta 3D bergaya** (bidang dengan jalan, blok, dan sungai abstrak
  yang digambar prosedural; bukan peta sungguhan), pin apotek di tengah, **cincin radius** dengan nilai dari
  Pengaturan toko (bawaan 10 km). Kapsul melayang di atas pin apotek; butiran membentuk cincin (sudah ada).
- **Interaksi**: **geser pin rumah** di peta (pointer/touch; juga tombol panah untuk keyboard). HUD menampilkan
  jarak skematik dan **estimasi ongkir** memakai rumus asli (`shipping_flat + ceil(km) × shipping_per_km` dari
  `/api/store`), atau "di luar jangkauan antar" bila di luar radius. Catatan kecil: "Ilustrasi. Jarak sebenarnya
  dihitung dari titik peta saat checkout." CTA "Pesan sekarang".
- Pilihan "ambil di apotek" ditampilkan sebagai kartu DOM yang sudah ada.

### Bab 5 — Cara pesan: "Empat stasiun"
- **Panggung**: kapsul menutup lalu bergerak di sepanjang lintasan melengkung melewati **4 stasiun** (ikon 3D
  sederhana: keranjang, lembar resep, kartu bayar, kurir/rumah). Bab di-*pin*; progres scroll di dalam bab
  menggerakkan kapsul dari stasiun ke stasiun.
- **Interaksi**: chip langkah 1–4 (DOM) bisa diklik untuk melompat ke stasiun; stasiun aktif menyala dan
  HUD-nya menjelaskan langkah tersebut (teks dari section `HowToOrder` yang ada).

### Bab 6 — Konsultasi (baru): "Tanya apoteker"
- **Panggung**: beberapa **gelembung chat 3D** (bidang membulat tipis dengan sedikit tebal) melayang di sekitar
  kapsul, bergantian pembeli/apoteker, dengan indikator mengetik.
- **Interaksi**: percakapan **contoh** berjalan saat bab terlihat (diberi label jelas "Contoh percakapan", bukan
  testimoni); tombol "Lihat contoh lain" mengganti topik (penggunaan obat, dosis, efek samping, interaksi) sesuai
  topik konsultasi di aplikasi. CTA "Tanya apoteker" → `/konsultasi`.
- **Teks**: status jam buka nyata ("Apoteker menjawab sekarang" / "Dijawab mulai Senin 08.00") dari
  `/api/consultations/availability` atau dari jam di `/api/store`; disclaimer IGD/119 wajib tampil.

### Bab 7 — Kunjungi
- Kapsul menutup dan mundur ke latar (sudah ada); HUD menampilkan **alamat, status buka sekarang, dan jam
  buka** dari Pengaturan toko. Footer muncul.

## 6. Arsitektur

### 6.1 Panggung dan transisi
- `CHAPTERS` jadi 7; `buildSceneTimeline` ditulis ulang dengan field baru di `sceneState` untuk bobot tiap
  panggung (`deskVis`, `orbitsVis`, `rxVis`, `mapVis`, `stationsVis`, `chatVis`), pose kapsul, dan progres
  internal bab (`scanProgress`, `stationProgress`, `chatProgress`).
- Tiap panggung satu komponen di `scene/stages/` (mis. `DeskStage`, `OrbitsStage`, `RxSheetStage`,
  `MapStage`, `StationsStage`, `ChatStage`). Komponen membaca bobotnya sendiri; di bawah ambang tertentu
  objeknya disembunyikan dan `useFrame`-nya keluar lebih awal.
- Transisi antarpanggung memakai crossfade material/opacity, perubahan latar di `Studio`, dan gerak kamera
  pada timeline yang sama.

### 6.2 Interaksi: lapisan DOM, bukan raycast pada canvas
Canvas tetap `pointer-events-none`. Semua interaksi lewat elemen DOM di section masing-masing yang menulis ke
state bersama (pola `dragState` yang sudah ada), sehingga bisa diakses keyboard dan pembaca layar:
- `interactState` (modul di `lib/store.ts`): `capsuleOpenPulse`, `hoverCategory`, `scanRequested`,
  `homePin {x, z}`, `activeStation`, `chatTopic`.
- **Titik jangkar HUD**: panggung mendaftarkan titik 3D bernama; `Director` memproyeksikannya ke koordinat layar
  tiap frame dan menulis ke `anchors` (objek biasa). Lapisan `<HudLayer>` di DOM memosisikan label/garis lewat
  `transform` (tanpa re-render React per frame; ditulis langsung ke elemen via ref).
- Drag pin rumah: overlay DOM transparan di area peta; posisi pointer diubah ke bidang peta dengan raycast
  terhadap bidang `y = 0` memakai kamera aktif (fungsi utilitas di scene yang diekspos lewat modul state).

### 6.3 Data
- `/api/store`: radius, ongkir, jam buka, alamat, nama apoteker (sudah ada, lewat `useSiteInfo`/`useStore`).
- `/api/categories`: nama + `products_count` aktif. Bila belum mengembalikan hitungan produk aktif untuk publik,
  ditambahkan `withCount` produk aktif (perubahan backend kecil, dengan tes).
- Ketersediaan konsultasi: endpoint `availability` saat ini butuh login; untuk landing dihitung di frontend dari
  `opening_hours` di `/api/store` (fungsi kecil, WIB), atau endpoint dibuat publik. Pilihan dibiarkan ke builder.

### 6.4 HP, hemat daya, dan reduced motion
- `device.lowPower`: tanpa DOF/postprocessing berat, butiran 170 (sudah), properti meja disederhanakan (tanpa
  material transmisi), peta tanpa detail kecil, gelembung chat lebih sedikit. Interaksi sama (tap/drag).
- Portrait: subjek di tengah atas, teks di bawah (pola `lift` yang ada); HUD memakai label ringkas.
- `motion.reduced`: kamera tidak terbang; tiap bab memakai pose statis dengan crossfade; pindai, stasiun, dan
  chat langsung ke keadaan akhir; interaksi tetap berfungsi tanpa animasi panjang.
- Tanpa WebGL: `StaticCapsule` + semua konten DOM (sudah ada).

## 7. Kriteria selesai dan pengujian

- Semua 7 bab tampil benar di 1440×900, 1024×768, 390×844; tidak ada overflow horizontal.
- Setiap interaksi bisa dilakukan dengan mouse, sentuh, dan keyboard; punya label yang jelas.
- Uji e2e baru (`e2e/landing.mjs`): scroll melewati 7 bab dengan tangkapan layar, buka kapsul, hover kategori
  (label HUD menampilkan jumlah produk sama dengan API), pindai resep sampai stempel, geser pin (ongkir sesuai
  rumus dari `/api/store`, "di luar jangkauan" di luar radius), lompat stasiun, ganti topik chat, tidak ada
  `pageerror`.
- `e2e/contrast.mjs` tetap 0 masalah; `npm run build` lolos; tambahan chunk `webgl` ≤ ±60 KB gzip.
- Performa: di Chrome desktop dengan GPU, scroll penuh tanpa jank yang terlihat; jumlah draw call per frame
  dicatat sebelum/sesudah (target ≤ 2× sekarang).
- Teks DOM bab baru (Konsultasi) dan perubahan teks bab lain ditinjau pemilik.

## 7a. Keputusan builder setelah peninjauan (dapat dikoreksi pemilik)

1. **Jam buka belum dikonfirmasi admin** (`opening_hours_confirmed = false`): bab 6 dan 7 **tidak** menampilkan
   status buka/tutup atau "dijawab mulai …". Teks netral: "Kirim pertanyaan kapan saja; apoteker menjawab pada
   jam operasional." Status dihitung di frontend dari `opening_hours` di `/api/store` (WIB) hanya bila sudah
   dikonfirmasi; endpoint `availability` tetap privat. (Konsisten dengan `lib/siteInfo.ts`, yang juga tidak
   pernah menampilkan jam contoh.)
2. **Orbit mengikuti `/api/categories`** (dikelola admin): jumlah orbit = jumlah kategori aktif (maks. 8,
   sisanya digabung "Lainnya"), tata letak dan pembagian butiran dihitung, bukan ditempatkan manual. Kartu
   kategori di section Katalog juga mengambil nama, deskripsi, dan ikon dari API; 6 kartu statis yang sekarang
   menjadi cadangan bila API gagal. Kategori dengan 0 produk aktif tetap tampil tanpa angka.
   **Orbit "Obat resep"**: menyala saat hover seperti yang lain, tetapi labelnya "Hanya dengan resep dokter"
   **tanpa jumlah produk** (agar tidak terbaca sebagai promosi).
3. **Ukuran "terlalu berat di HP"**: acuan HP Android kelas menengah (± Snapdragon 6-series / Helio G9x, 4 GB
   RAM). Target ≥ 30 fps saat scroll di HP acuan dan ≥ 55 fps di desktop dengan GPU. Mekanisme:
   - `PerformanceMonitor` (drei) menurunkan pixel ratio bertahap bila fps turun;
   - render hanya saat perlu: loop berhenti bila tidak ada scroll, interaksi, atau animasi aktif selama 2 detik,
     dan saat tab tidak terlihat;
   - `lowPower` tanpa postprocessing berat (seperti di 6.4); HP tetap mendapat 3D penuh (bukan pose statis),
     karena tontonan adalah tujuan.
   Uji di perangkat sungguhan dilakukan pemilik di HP-nya sebelum rilis; di CI dicatat draw call dan waktu
   frame lewat Chrome dengan throttling CPU 4×.

## 8. Diputuskan pemilik
- Pendekatan A; tontonan + pemahaman; interaksi di setiap bab.
- **Rilis lewat situs pratinjau**: versi baru dipasang dulu di subdomain terpisah (`apotekreza-uji.duckdns.org`,
  dibuat pemilik di DuckDNS, IP sama 43.134.166.162), di server yang sama: folder kode terpisah
  (`/var/www/apotek_reza_uji`) memakai **API dan database produksi yang sama** hanya untuk dibaca oleh landing
  (landing tidak menulis data). Situs utama baru diperbarui setelah pemilik menyetujui tampilan dan semua teks
  baru (bab Konsultasi, contoh percakapan, perubahan teks bab lain). Pratinjau dilindungi Basic Auth agar
  tidak terindeks atau dipakai pelanggan.

## 9. Diserahkan ke builder
- Bentuk detail properti meja, palet warna orbit (tetap dalam brand), gaya peta abstrak, desain gelembung chat.
- Durasi dan easing tiap animasi; panjang pasti (svh) tiap bab.
- Isi contoh percakapan (wajar, tanpa nama orang sungguhan, diberi label contoh, tidak berisi saran dosis
  spesifik yang bisa disalahpahami).
- Struktur file di dalam `scene/stages/` dan cara pemangkasan render panggung tak terlihat.
