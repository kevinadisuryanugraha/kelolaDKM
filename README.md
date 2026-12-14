# KelolaDKM — Masjid Jami Nurul Iman

Platform digital terpadu untuk manajemen masjid (KelolaDKM) dan portal jamaah
Masjid Jami Nurul Iman, Pejaten Timur, Jakarta Selatan.

Ini adalah **monorepo** yang memuat frontend dan backend KelolaDKM.

## Struktur

```
.
├── .github/workflows/ci.yml   # CI (lint, test, build) frontend + backend
├── PRD-KelolaDKM.md           # Spesifikasi produk
├── keloladkm/                 # Frontend — React 19 + Vite + Tailwind 4 (SPA/PWA)
└── keloladkm-api/             # Backend — Laravel 13 REST API (Sanctum + Spatie)
```

> Proyek **TPQ-Nurul-Rahmanil-Achyar** dikelola di repositori terpisah
> dan sengaja dikecualikan dari repo ini.

## Menjalankan

### Backend (Laravel)

```bash
cd keloladkm-api
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve --port=8000
```

### Frontend (React)

```bash
cd keloladkm
npm install
npm run dev      # http://localhost:3000
```

Frontend memanggil API Laravel sesuai `VITE_API_URL` di `keloladkm/.env`.

**Build produksi tidak boleh memakai data mock.** `vite.config.ts` menolak build
`mode=production` bila `VITE_API_URL` kosong, memakai `localhost`, atau bukan
`https://`. Data contoh hanya hidup di `npm run dev` atau bila
`VITE_DEMO_MODE=true` di-set eksplisit (lihat `keloladkm/src/lib/demoMode.ts`).
Kalau API mati, halaman publik menampilkan `—` dan label sumber data, bukan
angka karangan.

## Testing & Build

```bash
# Frontend
cd keloladkm && npm run lint && npm test && npm run build

# Backend
cd keloladkm-api && php artisan test
```

Build produksi butuh URL API publik:

```bash
cd keloladkm
VITE_API_URL=https://<host-api>/api npm run build      # menulis dist/ + metadata per rute
npm run serve:dist                                     # tiru Cloudflare Pages untuk uji lokal
npm run smoke                                          # PASS/FAIL/SKIP terhadap situs live
```

`npm run smoke` memeriksa header keamanan, `robots.txt`/`sitemap.xml`, metadata
per rute, `noindex` pada halaman privat, CORS, kesehatan API, dan penegakan
CSRF. Target bisa diarahkan lewat env:

```bash
SITE=https://keloladkm.pages.dev \
API=https://<host-api>/api \
EXPECTED_CANONICAL=https://keloladkm.pages.dev \
node scripts/smoke-prod.mjs
```

## Sesi & CORS (wajib untuk produksi)

Sesi tidak lagi disimpan di `localStorage`. Login mengirim cookie
`dkm_session` (`HttpOnly`, `Secure`, `SameSite=None`) dan cookie `XSRF-TOKEN`
yang dibaca klien untuk header `X-XSRF-TOKEN` (double-submit CSRF).

Setel di `.env` backend:

```dotenv
CORS_ALLOWED_ORIGIN=https://keloladkm.pages.dev,https://<domain-resmi>
SESSION_COOKIE_SAMESITE=none
```

Daftar origin harus eksplisit (wildcard `*` ditolak browser saat
`supports_credentials=true`) dan dikunci oleh `tests/Feature/CorsConfigTest.php`.

## Deployment

Lihat `keloladkm/DEPLOY.md` untuk panduan deploy (Nginx + Cloudflare + aaPanel).
