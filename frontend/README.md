# Apotek Reza: landing page

Landing page 3D sinematik untuk Apotek Reza (Sindangkasih, Purwakarta). Satu kapsul prosedural
dirender di kanvas WebGL tetap di belakang halaman; posisi scroll menggerakkan kamera dan kapsul
lewat satu timeline GSAP.

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:5173 (butuh backend di :8010, lihat README root)
npm run build    # hasil statis di dist/
```

Produksi: `dist/` disajikan Nginx di domain yang sama dengan API (lihat README root).

## Sebelum dipublikasikan: isi data usaha

Semua fakta usaha ada di `src/config/site.ts`. Yang masih kosong:

| Kolom | Dampak bila kosong |
| --- | --- |
| `whatsapp` | Tombol WhatsApp membuka pilihan kontak (pesan sudah terisi), bukan langsung ke apotek |
| `streetAddress` | Hanya "Sindangkasih, Purwakarta, Jawa Barat" yang tampil |
| `mapsUrl` | Tombol peta membuka pencarian Google Maps "Apotek Reza Sindangkasih…" |
| `openingHours` | Baris jam buka disembunyikan |
| `licenses.sia`, `licenses.sipa` | Nomor izin tidak tampil di footer |

Periksa juga kebijakan yang tertulis di bagian Resep (`src/sections/Prescription.tsx`): resep asli
saat penyerahan, dan narkotika/psikotropika tidak dilayani online. Sesuaikan dengan SOP apotek.

## Struktur

```
src/
  config/site.ts          data usaha + tautan WhatsApp/Maps
  lib/store.ts            state bersama DOM ↔ WebGL (scroll, drag, layout)
  lib/scroll.ts           Lenis + ScrollTrigger → nilai chapter 0..5
  scene/timeline.ts       timeline GSAP: semua keyframe adegan per chapter
  scene/Director.tsx      inersia scroll, seek timeline, posisi kamera
  scene/Capsule.tsx       kapsul (prosedural atau .glb), drag, buka/tutup
  scene/capsuleGeometry.ts  cangkang lathe berdinding tebal
  scene/Granules.tsx      260 butiran (InstancedMesh): di dalam → awan/terowongan → cincin
  scene/Studio.tsx        lampu studio (Lightformer, tanpa unduhan HDR)
  scene/Effects.tsx       DOF, bloom, grain, vignette, tone mapping
  sections/*              konten HTML per chapter
```

### Alur scroll

Tiap section punya titik "jangkar" (posisi scroll saat section berada di tengah layar). Posisi scroll
dipetakan ke nilai chapter 0..5, lalu diperhalus tiap frame (inersia) sebelum menggerakkan timeline.
Mengubah koreografi cukup di `scene/timeline.ts`; satu satuan waktu = satu chapter.

### Mengganti kapsul dengan file .glb

1. Simpan file di `public/models/kapsul.glb`. File berisi dua objek bernama `top` (atau `cap`) dan
   `bottom` (atau `body`), dimodelkan tertutup, berpusat di titik asal, sumbu panjang searah +Y,
   panjang sekitar 3,4 unit.
2. Di `src/App.tsx`, ubah `CAPSULE_GLTF` menjadi `'/models/kapsul.glb'`.

Butiran, buka/tutup, dan semua gerak kamera tetap bekerja tanpa perubahan lain.

## Aksesibilitas & performa

- `prefers-reduced-motion`: tanpa smooth scroll, tanpa gerak idle, transisi adegan langsung.
- Layar sentuh / lebar < 768 px: tanpa depth of field, pixel ratio maks 1,5, butiran lebih sedikit.
- Tanpa WebGL: gambar kapsul statis (SVG).
- Kode three.js dimuat terpisah (lazy) setelah HTML tampil.
