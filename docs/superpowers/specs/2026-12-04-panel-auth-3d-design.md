# Panel kiri halaman login & daftar — rancangan singkat

**Status:** disetujui pemilik, 2026-12-04

## Maksud dan alasan
Panel biru di kiri halaman masuk, daftar, lupa password, dan reset password (`AuthLayout`) hanya berisi logo, slogan, dan garis kapsul samar. Pemilik merasa panel itu sepi. Panel diisi agar nyambung dengan beranda dan menjelaskan gunanya punya akun.

## Pendekatan
Ketiga opsi dibahas dengan pemilik.
- **A — dipilih, dengan tiga baris manfaat dari C.** Kapsul 3D dari beranda, melayang di panel.
- **B — tidak dipilih.** Ilustrasi kemasan tanpa 3D. Lebih ringan, tapi kurang menarik.
- **C — diambil sebagian.** Hanya daftar manfaat akun; dipakai sebagai pelengkap A.

## Rancangan
- **Kapsul 3D.** `<AuthCapsule>` di-load dengan `React.lazy` di dalam panel (hanya tampil di `lg:`).
  - Memakai kapsul prosedural, material, dan studio cahaya (`Studio`) yang sama dengan beranda.
  - Berputar pelan dan sedikit miring mengikuti mouse.
  - Butiran kecil (InstancedMesh) mengitari kapsul.
  - Lingkaran cahaya lembut di belakang kapsul agar separuh birunya tidak tenggelam di panel biru.
- **Daftar manfaat.** Tiga baris di bawah slogan: "Riwayat pesanan", "Unggah resep", "Tanya apoteker". Ikon centang putih, teks putih ≥ 4,5:1 di atas biru.

## Batasan
- **Formulir tidak boleh melambat.** Kanvas dimuat setelah halaman tampil, dan chunk `Login`/`Register` tidak boleh mengimpor `webgl` secara statis (`check:lazy`).
- **Situasi tanpa 3D.**
  - HP / di bawah `lg`: panel tidak ada, jadi tidak ada 3D.
  - Tanpa WebGL2 atau perangkat lemah: garis kapsul SVG yang sekarang tetap tampil, tanpa error (boundary).
  - Reduced motion: kapsul diam, butiran diam.
- **Frame loop.** `frameloop="demand"`. Animasi idle hanya berjalan saat panel terlihat dan tab aktif.
- **Rilis.** Lewat pratinjau, lalu situs utama setelah pemilik setuju.

## Diserahkan ke pembangun
Sudut kamera, jumlah butiran, dan kecepatan putar, mengikuti gaya beranda.
