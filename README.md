# Apotek Reza

Monorepo aplikasi Apotek Reza (Sindangkasih, Purwakarta).

```
frontend/   React + Vite + TypeScript: landing 3D, toko, panel pelanggan/apoteker/kurir/admin
backend/    Laravel 13 (PHP 8.3+), MySQL, REST API + Sanctum (SPA cookie auth)
docs/brand/ logo asli (sumber aset di frontend/public/brand)
```

## Menjalankan di lokal

Prasyarat: PHP 8.3+, Composer, Node 20+, MySQL (5.7 berjalan; MySQL 8 disarankan untuk produksi).

```bash
# Backend
cd backend
composer install
cp .env.example .env            # isi DB_* dan semua SEED_*_PASSWORD
php artisan key:generate
php artisan migrate --seed
php artisan serve --port=8010   # API di http://127.0.0.1:8010

# Frontend (terminal lain)
cd frontend
npm install
npm run dev                     # http://localhost:5173, /api dan /sanctum diteruskan ke :8010
```

Port API bisa diganti: `API_ORIGIN=http://127.0.0.1:8000 npm run dev`.

## Akun uji (seeder)

Email dan password diambil dari `backend/.env` (`SEED_*`). Nilai bawaan di `.env` lokal:

| Role | Email | Password | Panel |
| --- | --- | --- | --- |
| Admin | admin@apotekreza.test | Admin#Reza2026 | /admin |
| Apoteker | apoteker@apotekreza.test | Apoteker#Reza2026 | /apoteker |
| Kurir | kurir@apotekreza.test | Kurir#Reza2026 | /kurir |
| Pelanggan | pelanggan@apotekreza.test | Pelanggan#Reza2026 | /akun |

Jangan memakai password ini di server mana pun yang bisa diakses orang lain.
`.env.example` sengaja dibiarkan kosong: seeder berhenti dengan pesan jelas bila password belum diisi.

## Tes

```bash
cd backend && php artisan test
cd frontend && npm run build
```
