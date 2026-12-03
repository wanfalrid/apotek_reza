# Apotek Reza

Aplikasi web Apotek Reza (Sindangkasih, Purwakarta): landing page 3D, toko obat online dengan verifikasi
resep, pembayaran (Midtrans, COD, bayar di apotek), pengantaran oleh staf apotek dengan lacak posisi
langsung, konsultasi apoteker, dan panel admin.

Produksi: https://apotekreza.my.id

```
frontend/   React 19 + Vite + TypeScript: landing 3D (R3F), toko, panel pelanggan/apoteker/kurir/admin
backend/    Laravel 13 (PHP 8.4+), MySQL 8, REST API + Sanctum (cookie SPA), Reverb (realtime)
deploy/     skrip dan konfigurasi server: provisioning, Nginx, Supervisor, MySQL, deploy, backup
e2e/        uji browser end-to-end (Playwright) terhadap server dev
docs/brand/ logo asli
```

## Isi aplikasi

| Peran | Halaman | Fitur |
| --- | --- | --- |
| Pengunjung | `/`, `/produk`, `/konsultasi` | Landing 3D, katalog dengan pencarian, filter kategori/golongan, penanda golongan obat |
| Pelanggan | `/akun`, `/keranjang`, `/checkout`, `/pesanan/:kode`, `/konsultasi/:id` | Keranjang, checkout ambil/antar (pin peta, radius 10 km), unggah resep, bayar, lacak kurir live, chat apoteker |
| Apoteker | `/apoteker`, `/apoteker/konsultasi` | Verifikasi resep (setujui/tolak + catatan), menyiapkan pesanan, antrean dan chat konsultasi, sisip kartu produk |
| Kurir | `/kurir` | Tugas antar (mobile), Mulai antar (GPS tiap 12 detik), telepon/WA/rute, selesai + foto + konfirmasi COD |
| Admin | `/admin/*` | Dasbor, pesanan + tugaskan kurir, produk, kategori, resep, konsultasi (baca saja), laporan + CSV, pengguna & staf, pengaturan toko |

### Aturan yang dijaga server (dan diuji)

- Obat keras / butuh resep tidak pernah muncul di beranda atau promo; hanya lewat katalog dengan badge
  "Perlu resep", dan baru bisa dibayar setelah resep disetujui apoteker.
- Narkotika dan psikotropika tidak dapat dimasukkan ke katalog.
- Harga, stok, ongkir, dan jarak dihitung ulang di server; stok dikurangi dalam transaksi dengan kunci baris.
- Alamat antar di luar radius (bawaan 10 km, haversine) ditolak.
- Resep, foto konsultasi, dan bukti antar disimpan di disk privat; hanya pihak yang berhak bisa membukanya.
- Kurir hanya melihat pesanan yang ditugaskan kepadanya; posisi GPS hanya diterima dan ditampilkan saat
  "sedang diantar", lalu dihapus otomatis setelah 30 hari.
- Pelanggan hanya melihat datanya sendiri; endpoint admin menolak non-admin.
- Tidak ada testimoni, rating, atau statistik karangan.

## Menjalankan di lokal

Prasyarat: PHP 8.4+, Composer, Node 22+, MySQL 8 (5.7 juga jalan untuk dev).

```bash
# Backend
cd backend
composer install
cp .env.example .env            # isi DB_* dan semua SEED_*_PASSWORD, REVERB_APP_ID/KEY/SECRET (bebas, acak)
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve --port=8010   # API di http://127.0.0.1:8010

# Proses latar (terminal masing-masing)
php artisan reverb:start        # WebSocket :8080
php artisan queue:work          # broadcast, email, notifikasi
php artisan schedule:work       # pembatalan pesanan tak dibayar, sinkron Midtrans, hapus GPS lama

# Frontend
cd frontend
cp .env.example .env.local      # VITE_REVERB_APP_KEY = REVERB_APP_KEY di backend/.env
npm install
npm run dev                     # http://localhost:5173 (meneruskan /api, /sanctum, /storage ke :8010)
```

Tanpa kunci Midtrans, pembayaran online berjalan dalam **mode simulasi** (tombol "Bayar berhasil / gagal")
di lingkungan lokal. Mode ini tidak pernah aktif di produksi.

### Akun uji (hanya lokal)

Diambil dari `backend/.env` (`SEED_*`). Contoh nilai yang dipakai saat pengembangan:

| Role | Email | Password | Panel |
| --- | --- | --- | --- |
| Admin | admin@apotekreza.test | Admin#Reza2026 | /admin |
| Apoteker | apoteker@apotekreza.test | Apoteker#Reza2026 | /apoteker |
| Kurir | kurir@apotekreza.test | Kurir#Reza2026 | /kurir |
| Pelanggan | pelanggan@apotekreza.test | Pelanggan#Reza2026 | /akun |

Password ini **tidak berlaku di server produksi** (di sana dibuat acak saat instalasi). `.env.example`
sengaja dibiarkan kosong: seeder berhenti dengan pesan jelas bila password belum diisi.

### Data contoh

`CatalogSeeder` mengisi 6 kategori dan 29 produk generik sebagai **data contoh**. Harga hanya perkiraan
(bukan HET) dan golongannya perlu diperiksa apoteker sebelum toko dibuka.

## Tes

```bash
cd backend && php artisan test   # Pest: 112 tes (aturan resep, radius, kepemilikan data, akses, pembayaran, ...)
cd frontend && npm run build     # tsc + build produksi

# Uji browser (server dev, Reverb, dan queue harus berjalan; sebaiknya database baru: migrate:fresh --seed)
cd e2e && npm install
node auth.mjs && node shop.mjs && node pay.mjs && node admin.mjs && node delivery.mjs && node consult.mjs
node contrast.mjs                # audit kontras WCAG (4.5:1 / 3:1) di 24 halaman
```

Skrip e2e memakai Chrome yang terpasang (`CHROME_PATH`, bawaan lokasi Windows) dan `BASE_URL`
(bawaan `http://localhost:5173`). Hasil tangkapan layar ada di `e2e/output/`. Bila menjalankan
beberapa skrip berturut-turut, kosongkan cache di antaranya (`php artisan cache:clear`) agar batas
percobaan per menit tidak terpicu.

## Konfigurasi penting

| Hal | Di mana | Catatan |
| --- | --- | --- |
| Data toko (alamat, titik peta, radius, ongkir, jam buka, WA, SIA/SIPA) | Admin → Pengaturan toko | Disimpan di database; `frontend/src/config/site.ts` hanya cadangan |
| Midtrans | `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_SIGNATURE_KEY`, `MIDTRANS_IS_PRODUCTION` | Server Key: Settings → Access Keys → Server Keys (izin *Snap Checkout: Write*, tampil sekali). Signature Secret Key memverifikasi notifikasi. URL notifikasi dikirim per transaksi (`X-Override-Notification`), dan status dicek ulang ke Status API tiap 5 menit |
| Realtime | `REVERB_*` (backend), `VITE_REVERB_APP_KEY` (frontend) | Tanpa Reverb, halaman otomatis cek ulang tiap 10 detik |
| Email | `MAIL_*` | Bawaan `log` (tidak terkirim). Isi SMTP untuk notifikasi dan reset password |
| WhatsApp | `WHATSAPP_ENABLED`, `App\Contracts\WhatsAppGateway` | Kerangka siap; ikat penyedia (Fonnte, Wablas, Cloud API, ...) di `AppServiceProvider` |

## Deploy ke VPS (Ubuntu 24.04)

Contoh di bawah sama dengan server produksi saat ini (2 vCPU, 2 GB RAM).

1. **DNS** domain mengarah ke IP server; buka port 22, 80, 443 di firewall penyedia.
2. **Ambil kode dan pasang paket** (Nginx, PHP 8.4-FPM, MySQL 8, Supervisor, Certbot, Composer, UFW, fail2ban):
   ```bash
   sudo mkdir -p /var/www && sudo chown $USER /var/www
   git clone https://github.com/wanfalrid/apotek_reza.git /var/www/apotek_reza
   cd /var/www/apotek_reza && bash deploy/provision.sh
   ```
3. **Database dan `.env` produksi**: buat database `apotek_reza` dan user khusus, salin
   `backend/.env.example` ke `backend/.env`, lalu isi minimal:
   ```
   APP_ENV=production
   APP_DEBUG=false
   APP_URL=https://domain-anda
   FRONTEND_URL=https://domain-anda
   SANCTUM_STATEFUL_DOMAINS=domain-anda
   SESSION_SECURE_COOKIE=true
   DB_USERNAME=apotek_reza / DB_PASSWORD=<acak>
   SEED_*_PASSWORD=<acak, kuat>
   PAYMENT_SIMULATION=false
   REVERB_APP_ID/KEY/SECRET=<acak>
   REVERB_HOST=127.0.0.1  REVERB_PORT=8080  REVERB_SCHEME=http   # Laravel → Reverb lewat localhost
   REVERB_ALLOWED_ORIGINS=domain-anda                            # nama host saja, tanpa port
   ```
   Lalu `composer install --no-dev -o`, `php artisan key:generate`, `php artisan migrate --seed --force`,
   `php artisan storage:link`.
4. **Frontend**: `frontend/.env.production.local` cukup berisi `VITE_REVERB_APP_KEY=<REVERB_APP_KEY>`
   (host dan port WebSocket mengikuti alamat halaman), lalu `npm ci && npm run build`.
5. **Nginx**: salin `deploy/nginx/apotek-reza.conf` ke `/etc/nginx/sites-available/`, ganti `example.com`,
   aktifkan, lalu HTTPS: `sudo certbot --nginx -d domain-anda --redirect`. Satu domain melayani SPA,
   `/api`, `/sanctum`, `/storage`, dan WebSocket `/app` (diteruskan ke Reverb), sehingga cookie sesi
   berjalan tanpa CORS.
   Domain lama (`apotekreza.duckdns.org`, `apotekreza-uji.duckdns.org`) dan `www` dialihkan 301 ke
   `apotekreza.my.id` / `uji.apotekreza.my.id` lewat `deploy/nginx/apotek-reza-redirects.conf`.
   Saat pindah domain, ubah juga `APP_URL`, `FRONTEND_URL`, `SANCTUM_STATEFUL_DOMAINS`, dan
   `REVERB_ALLOWED_ORIGINS` di `backend/.env`, lalu `php artisan config:cache` dan restart Reverb/queue.
6. **Supervisor** (queue worker + Reverb): `deploy/supervisor/apotek-reza.conf` ke
   `/etc/supervisor/conf.d/`, lalu `sudo supervisorctl reread && sudo supervisorctl update`.
7. **Scheduler**: `/etc/cron.d/apotek-reza` berisi
   `* * * * * www-data cd /var/www/apotek_reza/backend && php artisan schedule:run`.
8. **Hak akses**: `www-data` membaca kode dan menulis `storage/` serta `bootstrap/cache/` (ACL; lihat
   `deploy/deploy.sh`).

**Pembaruan berikutnya:** `cd /var/www/apotek_reza && bash deploy/deploy.sh`
(pull, composer, migrasi, cache, build frontend, restart worker).

## Situs pratinjau

Perubahan tampilan ditinjau dulu di https://uji.apotekreza.my.id (Basic Auth; kredensial di
`~/apotek-reza-pratinjau.txt` di server; `X-Robots-Tag: noindex`). Pratinjau hanya berisi frontend sebuah
branch dan memakai backend produksi yang sama (`deploy/nginx/apotek-reza-uji.conf`).

```bash
bash /var/www/apotek_reza_uji/deploy/preview.sh feat/landing-3d   # build ulang pratinjau dari branch
```

Untuk e2e terhadap pratinjau: `BASE_URL=https://uji.apotekreza.my.id PREVIEW_USER=uji PREVIEW_PASS=…`.

## Backup dan pemulihan

- `deploy/backup.sh` dijalankan root setiap hari 02.30 (`/etc/cron.d/apotek-reza-backup`): dump database
  (konsisten, tanpa mengunci), semua file unggahan, dan `.env`, diverifikasi dan disimpan 14 hari di
  `/var/backups/apotek-reza/` (hanya root). Log: `/var/log/apotek-reza-backup.log`.
- Uji pulih ke database lain tanpa menyentuh situs:
  `sudo bash deploy/restore.sh /var/backups/apotek-reza/<tanggal> nama_db_uji`
- Pulihkan situs: `sudo bash deploy/restore.sh /var/backups/apotek-reza/<tanggal>` (minta konfirmasi,
  memakai mode pemeliharaan).
- Cadangan masih di server yang sama; simpan salinan berkala di luar server.

## Operasional

| Perlu | Perintah / lokasi |
| --- | --- |
| Status proses latar | `sudo supervisorctl status` |
| Log aplikasi | `backend/storage/logs/laravel-YYYY-MM-DD.log` |
| Log worker / Reverb | `/var/log/supervisor/apotek-queue.log`, `apotek-reverb.log` |
| Jadwal | `php artisan schedule:list` |
| Cek ulang pembayaran Midtrans | `php artisan payments:sync` |
| SSH yang diblokir | `sudo fail2ban-client status sshd` |

## Sebelum melayani pelanggan

- [ ] Pengaturan toko: titik lokasi apotek (menentukan radius antar), jam buka, WhatsApp, SIA/SIPA
- [ ] Email akun staf diganti ke alamat sungguhan; password produksi disimpan di pengelola password
- [ ] Produk, harga (HET), dan golongan diperiksa apoteker; data contoh diganti
- [ ] SMTP untuk email; Midtrans production (akun merchant disetujui, nama merchant benar)
- [ ] Kebijakan Privasi dan Syarat Layanan (`/kebijakan-privasi`, `/syarat-layanan`) ditinjau, idealnya
      bersama penasihat hukum
- [ ] Perizinan apotek online sesuai ketentuan yang berlaku (PSE, Kemenkes/BPOM)
- [ ] Salinan backup di luar server
