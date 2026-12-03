# Ilustrasi kemasan untuk katalog produk — rancangan singkat

**Status:** menunggu persetujuan pemilik · 2026-12-04

## Maksud dan alasan
Ke-29 produk di situs utama belum punya foto, jadi kartu di `/produk` dan halaman detail hanya menampilkan ikon kategori di kotak biru muda. Pemilik ingin katalog terasa lebih hidup dan senada dengan landing 3D. Foto asli akan segera diunggah, jadi ilustrasi ini **pengganti sementara**: begitu produk punya foto, foto yang tampil.

## Tujuan
- Setiap produk tanpa foto mendapat ilustrasi kemasan yang dibuat otomatis dari datanya (`unit` → bentuk kemasan, nama produk tercetak pada kemasan).
- Kartu di `/produk` (dan keranjang) memakai gambar SVG diam yang tampak berdimensi. Tidak ada library 3D di halaman daftar.
- Di halaman detail, kemasan yang sama tampil sebagai 3D yang bisa diputar (seret, atau tombol panah). Library 3D dimuat belakangan dan hanya di halaman detail.

## Bukan tujuan
- Mengolah atau mengunggah foto produk; mengubah panel admin atau backend.
- 3D di kartu daftar, rak 3D, atau AR.

## Anti-tujuan (gagal walau "berfungsi")
- Pembeli mengira ilustrasi adalah foto asli. Setiap ilustrasi diberi keterangan "Ilustrasi kemasan".
- `/produk` jadi lebih lambat, atau memuat chunk `webgl`.
- Obat keras atau obat resep tampil lebih mencolok daripada obat bebas.

## Batasan (dari aturan proyek)
- Tanpa klaim atau angka karangan. Kemasan hanya memuat nama produk dan satuan dari data.
- Obat resep tidak dipromosikan: warna netral, tanpa putaran otomatis.
- Kontras teks ≥ 4,5:1.
- `lowPower`, browser tanpa WebGL, dan reduced motion → tetap memakai gambar diam, tanpa putaran otomatis.
- Rilis lewat pratinjau `apotekreza-uji.duckdns.org`; situs utama hanya setelah pemilik menyetujui.

## Pendekatan
- **A — dipilih pemilik.** Gambar SVG di kartu, 3D yang bisa diputar di halaman detail (dimuat belakangan). Halaman daftar tetap ringan; 3D hanya bagi yang membuka detail.
- **B — tidak dipilih.** Semua kartu memakai 3D sungguhan. `/produk` akan memuat sekitar 330 KB library 3D, lebih lambat di HP, dan melanggar aturan "3D hanya di beranda".
- **C — tidak dipilih.** SVG saja tanpa 3D. Paling ringan, tetapi tanpa interaksi.

## Rancangan
- **Pemetaan bentuk.** Fungsi murni `packagingKind(unit)`:
  - "strip …" → `blister`
  - "botol …" → `botol`
  - "tube …" → `tube`
  - "kotak …" → `kotak`
  - "sachet"/"bungkus …" → `sachet`
  - selain itu → `kotak`

  Warna diambil dari palet merek secara deterministik per slug. Produk resep atau obat keras memakai palet netral. Fungsi ini diuji dengan Vitest.
- **Gambar diam.** `<PackageArt>` adalah SVG per bentuk, dengan gradasi dan bayangan, plus nama produk (dipotong rapi) dan satuan pada label kemasan. `ProductImage` menampilkan foto bila ada `image_url`; bila tidak, `PackageArt` dengan keterangan kecil "Ilustrasi kemasan".
- **3D di detail.** `<PackageViewer>` dimuat lewat `React.lazy` hanya dari `ProductDetail` dan hanya untuk produk tanpa foto:
  - R3F dengan `frameloop="demand"`, tanpa post-processing.
  - Model prosedural per bentuk; blister dan botol memakai ulang `scene/props/desk.ts`, ditambah kotak, tube, dan sachet. Label digambar dengan `CanvasTexture`.
  - Interaksi: seret untuk memutar, tombol panah untuk keyboard. Pada obat bebas, kemasan berputar pelan saat diam; reduced motion menonaktifkannya.
  - Selama dimuat, `PackageArt` tampil di tempat yang sama sehingga tata letak tidak bergeser.
- **Penjagaan bundle.** `check:lazy` diperluas: chunk `Products` dan `ProductDetail` tidak boleh mengimpor `webgl` secara statis.
- **Uji.**
  - Vitest untuk pemetaan bentuk dan warna.
  - e2e di pratinjau:
    - kartu tanpa foto menampilkan ilustrasi dengan teks "Ilustrasi kemasan";
    - `/produk` tidak meminta chunk `webgl`;
    - detail produk menampilkan kanvas yang berputar saat diseret dan dengan tombol panah;
    - produk yang punya foto (respons API dimodifikasi) menampilkan foto, bukan ilustrasi;
    - di 390 px tidak ada overflow.
  - Audit kontras 0 masalah.

## Diserahkan ke pembangun
Detail bentuk dan bayangan SVG, ukuran huruf label, dan sudut kamera 3D. Semuanya mengikuti gaya landing (biru merek, putih, bayangan lembut).
