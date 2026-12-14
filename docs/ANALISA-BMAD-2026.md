# Analisa BMAD & Eksekusi — KelolaDKM (Masjid Jami Nurul Iman Pejaten)

**Tanggal:** 2026-07-24
**Ruang lingkup:** situs publik `https://keloladkm.pages.dev` + `keloladkm/` (React 19 + Vite) + `keloladkm-api/` (Laravel 11)
**Tim:** Mary (Analyst) · John (PM) · Winston (Architect) · Amelia (Dev) · Sally (UX)
**Status:** Gelombang 0, 1, 2 dieksekusi. Blokir produksi tetap ada dan butuh keputusan pemilik.

---

## 1. Ringkasan

Situs ini secara teknis "hidup" tapi secara akuntansi tidak jujur: halaman publik menampilkan angka kas, jumlah donatur, dan tren kenaikan yang **tidak berasal dari API mana pun** — semuanya dari `src/data/mockData.ts`. Setiap tes hijau (FE 81, BE 49) karena tidak ada tes yang memeriksa asal-usul angka.

Keputusan tim: **berhenti berbohong dulu, baru hidupkan infrastruktur.** Situs boleh tampil kosong; tidak boleh tampil seolah-olah punya data.

---

## 2. Temuan terverifikasi

### 2.1 Kebohongan data (kritis — kepercayaan jamaah)

| Lokasi | Temuan | Dampak |
|---|---|---|
| `src/data/mockData.ts:28-34` | `stats.totalKas = 9108454`, `totalDonaturAktif = 320`, `totalProgramAktif = 12` | Angka fiktif tampil sebagai laporan kas masjid |
| `PublicFinancialReport.tsx:54` | `totalSaldo = MASJID_INFO.stats.totalKas` | Saldo laporan = mock |
| `PublicHome.tsx` §StatsGrid | 4 kartu angka dari mock | Beranda mengklaim "Rp 9.1 Jt", "320+ Donatur" |
| `PublicHome.tsx` §Kajian | `KAJIAN_EVENTS` statis | Agenda tidak pernah berubah |
| `AppContext.tsx` | `useState(DONATION_CAMPAIGNS)`, `loadFromStorage('transactions', FINANCIAL_TRANSACTIONS)` | Seluruh state dashboard disemai mock tanpa syarat |
| `dataService.ts:apiFirst` | `fallback = FINANCIAL_TRANSACTIONS` saat API gagal | API mati → dashboard menampilkan mock sebagai data nyata |
| `DashboardMain.tsx:118` | `|| MASJID_INFO.stats.totalKas` | Saldo fallback ke mock |
| `LoginPage.tsx` | `Rp 9.108.454` + "Kas Terkini Aktual" + "LIVE SYNC SYSTEM · ONLINE" | Klaim status realtime saat API NXDOMAIN |
| `prayerTimes.ts` | Konstanta 04:38 / 05:54 / 12:02 / 15:24 / 18:00 / 19:12 | Jadwal sama sepanjang tahun (Fajr Jakarta bergeser ±25 menit) |
| `AppContext.runningText` | Menyisipkan "Total Saldo Kas Tersimpan: Rp 9.108.454" | Klaim saldo di running text |

### 2.2 Infrastruktur (blokir)

- `https://keloladkm.masjidnuruliman-pejaten.or.id/api` → **NXDOMAIN** (curl exit 6, HTTP `000`). Root domain juga `000`.
- `keloladkm-api/config/cors.php` tidak memuat origin `https://keloladkm.pages.dev` → walau DNS diperbaiki, semua call lintas-origin tetap diblokir.
- Build produksi memakai `VITE_API_URL` dari `.env` lokal (`http://localhost:8000/api`) tanpa penjaga → risiko bundle produksi menunjuk localhost.

### 2.3 Aksesibilitas (axe 4.12.1)

| Halaman | Rule | Node |
|---|---|---|
| `/login` | `button-name` (critical) | tombol mata tanpa label |
| `/login` | `color-contrast` | 15 node (emerald-600 3.65:1, slate-400 2.63:1) |
| `/laporan-kas` | `select-name` (critical) | select "baris per halaman" |
| `/laporan-kas` | `svg-img-alt` | `<svg role="img">` tanpa nama |
| `/laporan-kas` | `color-contrast` | 14 node |

### 2.4 SEO & header

- `rel=canonical` menunjuk domain mati `masjidnuruliman-pejaten.or.id`.
- `/robots.txt` dan `/sitemap.xml` membalas shell SPA (HTTP 200 HTML).
- Semua rute berbagi satu `<title>` dan satu deskripsi.
- Header: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` ada; **CSP, HSTS, Permissions-Policy tidak ada**.
- CLS 0.16 (buruk), LCP 496 ms, TTFB 4 ms.

---

## 3. Keputusan tim

1. **Publish-first, dashboard-kedua** (John): situs bisa hidup tanpa dashboard, tidak bisa tanpa jujur.
2. **Mock dimatikan di build produksi** lewat `demoSeed()`, bukan sekadar "mode demo" (Winston/Amelia): fallback mock = "OS palsu" akuntansi.
3. **CORS diperbaiki lewat env** `CORS_ALLOWED_ORIGIN`, bukan hardcode (Winston) — prasyarat semua tes integrasi produksi.
4. **Jadwal sholat dihitung**, bukan konstanta; tampilkan provenance + akurasi (Sally/Mary).
5. **Metadata per rute ditulis saat build** (`scripts/prerender-seo.mjs`) sampai prarender penuh dikerjakan.

---

## 4. Eksekusi

### Gelombang 0 — Berhenti berbohong

| # | Perubahan | File |
|---|---|---|
| 0.1 | `demoSeed<T>(mock)` — seed mock hanya saat `import.meta.env.DEV` atau `VITE_DEMO_MODE=true`; produksi mulai kosong | `src/lib/demoMode.ts` (baru) |
| 0.1 | Semua slice state dashboard memakai `demoSeed` + `loadFromStorage` | `src/context/AppContext.tsx` |
| 0.1 | `apiFirst` tidak lagi memakai mock sebagai fallback produksi; endpoint opsional menolak (`Promise.reject`) alih-alih menyuntik mock | `src/api/dataService.ts` |
| 0.1 | `fetchPublicCampaigns` / `fetchPublicKajian` / `buildSummary` — API → cache → unavailable, **tidak pernah mock** | `src/api/publicDataService.ts` |
| 0.1 | Hook `usePublicData()` sebagai satu sumber data publik | `src/hooks/usePublicData.ts` (baru) |
| 0.1 | Beranda: 4 kartu statistik dari API, `—` saat tidak tersedia, badge provenance; kajian & kampanye dari API + empty state jujur | `src/components/public/PublicHome.tsx` |
| 0.1 | Laporan kas: saldo = masuk − keluar dari transaksi terpublikasi, `—` saat unavailable, label periode mengikuti data | `src/components/public/PublicFinancialReport.tsx` |
| 0.1 | Dashboard: `totalKas` tidak lagi fallback ke mock | `src/components/dashboard/DashboardMain.tsx` |
| 0.2 | Badge "LIVE SYNC SYSTEM · ONLINE" → status terukur (`checkBackendStatus` → `/up`, timeout 5 s) | `src/api/client.ts`, `src/hooks/useBackendStatus.ts` (baru), `LoginPage.tsx` |
| 0.2 | Mockup login: "Kas Terkini Aktual Rp 9.108.454" → "Rp •••••• / contoh tampilan"; label domain mati dihapus | `LoginPage.tsx` |
| 0.2 | Running text tanpa angka saldo | `AppContext.tsx` |
| 0.3 | `aria-label` + `aria-pressed` tombol mata | `LoginPage.tsx` |
| 0.3 | `aria-label="Jumlah baris per halaman"` | `DataTable.tsx:135` |
| 0.3 | `SimpleChart` menerima `ariaLabel` (default) | `SimpleChart.tsx` |
| 0.3 | Kontras: emerald-600→700, slate-400→500/600, rose-600→700 | `LoginPage.tsx` |
| 0.4 | Jadwal sholat dihitung astronomis (Fajr 20°, Isya 18°, Asr Syafi'i, Dzuhur/Maghrib +2 mnt) untuk Pejaten (−6.2758, 106.8458, WIB) | `src/utils/prayerTimes.ts` (tulis ulang) |
| 0.4 | Tabel Hari/Minggu/Bulan memakai perhitungan per tanggal, bukan offset menit karangan | `PrayerTimesPage.tsx` |
| 0.4 | Provenance + akurasi ±2 menit ditampilkan | `PrayerTimesPage.tsx` |

### Gelombang 1 — Infrastruktur

| # | Perubahan | File |
|---|---|---|
| 1.1 | `CORS_ALLOWED_ORIGIN` default memuat `https://keloladkm.pages.dev`, `localhost:3000/5173`, `127.0.0.1:3000/5173`; trim + filter array | `keloladkm-api/config/cors.php` |
| 1.1 | Dokumentasi env + peringatan wildcard vs `supports_credentials` | `keloladkm-api/.env.example` |
| 1.1 | Tes regresi CORS (origin Pages wajib ada, `*` dilarang) | `keloladkm-api/tests/Feature/CorsConfigTest.php` |
| 1.2 | Cache publik berlabel sumber (Realtime / Snapshot Cache / Belum tersedia) | `publicDataService.ts`, `PublicFinancialReport.tsx` |

### Gelombang 2 — Kualitas

| # | Perubahan | File |
|---|---|---|
| 2.1 | CSP, HSTS, Permissions-Policy; `connect-src` memuat origin API | `public/_headers` |
| 2.3 | Canonical & `og:url` → `https://keloladkm.pages.dev/`; canonical/`og:url` per rute | `index.html`, `src/hooks/usePageMeta.ts` |
| 2.3 | Build menulis 12 dokumen HTML per rute + `sitemap.xml` + `robots.txt`; `/login` & `/dashboard` `noindex` | `scripts/prerender-seo.mjs` (baru), `package.json` (`postbuild`) |
| 2.4 | Build produksi gagal bila `VITE_API_URL` kosong, localhost, atau bukan https | `vite.config.ts` |

### Tes

- FE: **81 tes / 14 file** hijau (sebelumnya 68/11). Baru: `prayerTimes.test.ts` (8), `demoMode.test.ts` (2), `publicHome.test.tsx` (3).
- BE: **49 tes / 163 assertion** hijau (termasuk `CorsConfigTest`).
- Build: `VITE_API_URL=https://…or.id/api npm run build` → 12 dokumen SEO tertulis.

---

## 5. Sisa risiko

| Tingkat | Risiko | Status |
|---|---|---|
| **Blokir** | DNS `masjidnuruliman-pejaten.or.id` mati → dashboard, Midtrans, webhook tidak jalan di produksi | **Terbuka** — keputusan pemilik domain |
| Tinggi | `dkm_token` di `localStorage` → XSS dapat mengeksfiltrasi sesi | **Selesai** — cookie `HttpOnly` + double-submit CSRF, terbukti di browser |
| Tinggi | `VITE_SITE_URL` belum di-set di Cloudflare Pages | **Terbuka** — set env build lalu deploy |
| Sedang | CLS 0.16 | **Selesai** — CLS 0 (fallback `min-h-screen` + prefetch) |
| Sedang | Belum ada prarender konten | **Sebagian** — metadata + `<noscript>` per rute; isi tetap CSR |
| Rendah | Kontras token dark-mode belum diaudit ulang | **Terbuka** — axe baru menguji tema terang |
| — | Kontras/aria 13 rute | **Selesai** — 0 violation wcag2a/aa |

---

## 6. Backlog tiket (initiative `keloladkm-v1`)

1. **[P0]** Hidupkan DNS/API produksi atau ganti `VITE_API_URL` + `CORS_ALLOWED_ORIGIN`.
2. **[P0]** Set `VITE_SITE_URL` di Cloudflare Pages; deploy ulang; verifikasi canonical live.
3. ~~**[P1]** Pindahkan sesi ke cookie `HttpOnly`.~~ **SELESAI** (§8.1–8.2).
4. ~~**[P1]** Tambah tes integrasi produksi.~~ **SELESAI** (`npm run smoke`, 17/17 lokal).
5. ~~**[P2]** Ukur ulang CLS/LCP; perbaiki penyebab pergeseran.~~ **SELESAI** lokal (CLS 0); ukur ulang setelah deploy.
6. **[P2]** Prarender konten 13 rute publik.
7. **[P3]** Audit kontras mode gelap + uji layar pembaca (NVDA/TalkBack).

---

## 7. Cara verifikasi ulang

```bash
# Frontend
cd keloladkm && npm test -- --run && npx tsc --noEmit
VITE_API_URL=https://keloladkm.masjidnuruliman-pejaten.or.id/api npm run build

# Backend
cd ../keloladkm-api && php artisan test

# Tiru Cloudflare Pages lalu smoke test (PASS/FAIL/SKIP)
cd ../keloladkm && npm run serve:dist            # http://localhost:4174
SITE=http://localhost:4174 API=http://localhost:5174/api EXPECTED_CANONICAL=https://keloladkm.pages.dev npm run smoke

# Uji sesi cookie end-to-end di browser (API lokal)
cd ../keloladkm-api && CORS_ALLOWED_ORIGIN=http://localhost:4174 php artisan serve --port=5174
cd ../keloladkm && ALLOW_LOCAL_API=true VITE_API_URL=http://localhost:5174/api npm run build

# Cek kebohongan data (harus kosong)
cd ../keloladkm && grep -rn "9\.108\.454\|320+\|14% dari\|LIVE SYNC" src
```

---

## 8. Gelombang 3 — P1 dieksekusi (sesi cookie, a11y, CLS, SEO no-JS)

Semua item P1 ditutup dan diverifikasi ulang, bukan sekadar "tes hijau".

### 8.1 Sesi `HttpOnly` (backend)

| Berkas | Isi |
|---|---|
| `keloladkm-api/app/Support/SessionCookie.php` | Cookie sesi `HttpOnly` + cookie CSRF yang sengaja bisa dibaca JS; `secure()` dipaksa `true` saat `SameSite=none` (browser membuang cookie `None` tanpa `Secure`) |
| `keloladkm-api/app/Http/Middleware/AuthenticateFromCookie.php` | Menyalin cookie ke header `Authorization: Bearer <token>` supaya guard Sanctum tidak berubah; fallback baca header mentah + `urldecode` |
| `keloladkm-api/app/Http/Middleware/VerifyApiCsrfToken.php` | Double-submit CSRF; metode aman lolos, request bercookie tanpa `X-XSRF-TOKEN` → JSON 419; `api/login` dan `api/midtrans/webhook` di-exempt |
| `keloladkm-api/config/dkm.php` | `session_cookie`, `csrf_cookie`, umur 720 menit, `path=/`, `samesite=none` |
| `keloladkm-api/app/Http/Controllers/Api/AuthController.php` | Login tidak lagi mengirim token di JSON (hanya `data.user`), logout menghapus kedua cookie, endpoint `GET /api/auth/csrf` |

Bukti end-to-end (curl, API lokal):

```
POST /api/login   → Set-Cookie: dkm_session=4%7C...; secure; httponly; samesite=none
                    Set-Cookie: XSRF-TOKEN=...; secure; samesite=none
GET  /api/me      → 200
POST /api/logout  (cookie, tanpa X-XSRF-TOKEN) → 419
POST /api/logout  (cookie + X-XSRF-TOKEN)      → 200
GET  /api/me      → 401
```

### 8.2 Sesi `HttpOnly` (frontend)

`src/api/client.ts` tidak lagi menyimpan token di `localStorage`; ia membaca
cookie `XSRF-TOKEN` dan mengirimnya sebagai `X-XSRF-TOKEN`, serta memancarkan
`dkm:session-expired` pada 401. `src/context/AppContext.tsx` memulihkan sesi
lewat `getMe()` dan mengekspos `authReady`.

> **Bug nyata yang tertangkap saat uji browser:** reload di `/dashboard` dengan
> hanya cookie `HttpOnly` melempar user ke `/login`, karena guard auth berjalan
> di paint pertama sementara `getMe()` belum selesai. Diperbaiki dengan
> `authReady` + fallback "memeriksa sesi"; dikunci oleh
> `src/__tests__/sessionRestore.test.tsx`.

Bukti browser (Chromium, `ALLOW_LOCAL_API=true` ke API lokal), satu siklus utuh:

```
POST /api/login  → 200, Set-Cookie dkm_session (HttpOnly, Secure, SameSite=None)
/halaman         → /dashboard sebagai "H. Rahmat Hidayat (Bendahara)"
localStorage     → 0 kunci berisi "token"
document.cookie  → hanya XSRF-TOKEN (dkm_session tidak terbaca JS)
reload /dashboard→ tetap /dashboard (sesi dipulihkan dari cookie)
klik Logout      → /login, kedua cookie terhapus
```

Catatan UX yang ikut diperbaiki: saat API mati, pesan galat dulu berbunyi
"Kredensial tidak valid" — menyalahkan kata sandi untuk kegagalan jaringan.
Sekarang request tanpa `response` (DNS/offline/timeout/CORS) menghasilkan
"Server tidak merespons. Periksa koneksi Anda, lalu coba lagi atau hubungi admin
DKM." Dikunci oleh `loginSecurity.test.tsx` (6 tes).

Selain itu panel pratinjau di halaman login sempat memamerkan angka karangan
("75% Terkumpul", "Rp 85.000.000", notifikasi "PAID Rp 12.500.000"). Sekarang
target/terkumpul menjadi `—`, lencana berubah jadi `CONTOH`, dan nominal jadi
`Rp ••••••`.

### 8.3 Aksesibilitas — axe bersih di 13 rute

Audit awal: 15 node kontras + `button-name` di `/login`, `select-name` +
`svg-img-alt` + 14 kontras di `/laporan-kas`. Perbaikan:

- `text-emerald-600` → `text-emerald-700` (3.65 → 5.3), `bg-emerald-600 text-white` → `bg-emerald-700`
- `text-slate-400` → `text-slate-600 dark:text-slate-300` (2.51 → 7.0)
- `text-amber-500/600` → `text-amber-700`
- Permukaan yang **selalu** gelap (top bar, kartu sholat hero, footer) memakai `text-slate-300/400` tetap, bukan pasangan light/dark
- `aria-label` pada tombol unduh, `htmlFor`/`id` pada 5 input kalkulator zakat, `aria-label` pada select & SVG chart

Dua regresi baru ketahuan saat audit ulang build final: tombol paginasi ikon
tanpa nama (`button-name`, critical) dan lencana provenance `amber-700` di atas
tint 10% (3.9:1). Keduanya diperbaiki (`aria-label` + `amber-800`), lalu seluruh
`text-slate-500` sisa (4.38:1) dinaikkan ke `slate-600`.

Hasil akhir `axe-core` (`wcag2a`, `wcag2aa`) pada **build produksi final**, 13
rute, via `agent_browser`: **0 violation** di `/`, `/jadwal-sholat`, `/kajian`,
`/donasi`, `/laporan-kas`, `/tentang`, `/struktur`, `/pengurus`, `/zakat`,
`/berita`, `/faq-kontak`, `/login`, `/dashboard`.

### 8.4 CLS 0.16 → 0

Penyebab terukur (PerformanceObserver `layout-shift`): `footer` berpindah dari
`y=523, h=101` ke `y=0` saat chunk halaman publik selesai dimuat — fallback
`min-h-[60vh]` membuat footer sempat terlihat di viewport pertama lalu terdorong.
Perbaikan: fallback jadi `min-h-screen` (footer selalu di bawah lipatan) plus
prefetch chunk halaman publik setelah paint pertama.

Verifikasi: `vitals` pada build final → **LCP 208ms, FCP 60ms, TTFB 2.7ms, CLS 0**.

### 8.5 SEO tanpa JS

`scripts/prerender-seo.mjs` sekarang juga menulis per rute:

- blok `<noscript>` berisi `h1`, ringkasan, dan tautan ke semua halaman publik
- JSON-LD `schema.org/Mosque` di beranda
- `robots.txt` + `sitemap.xml` nyata, `/login` dan `/dashboard` `noindex`

`scripts/serve-dist.mjs` (baru, `npm run serve:dist`) meniru cara Cloudflare
Pages menjawab rute — `vite preview` **tidak** melakukannya (selalu menyajikan
`dist/index.html`), sehingga metadata per rute tidak pernah teruji sebelumnya.

### 8.6 Smoke test jujur

`scripts/smoke-prod.mjs` (`npm run smoke`) punya 3 status: `PASS`, `FAIL`,
`SKIP`. Header Cloudflare dan canonical otomatis `SKIP` saat target localhost
(tidak ada `_headers` di server statis). Hasil:

```
Lokal dengan API lokal: 17/17 lulus (4 di-skip)
Lokal tanpa API:         9/14 (semua pemeriksaan frontend lulus)
Produksi (pages.dev):    2/12 — API NXDOMAIN, header belum ter-deploy
```

### 8.7 Skrip build

`vite.config.ts` menolak build produksi tanpa `VITE_API_URL` https non-localhost.
Escape hatch eksplisit `ALLOW_LOCAL_API=true` dipakai untuk uji end-to-end cookie
terhadap API lokal — tidak bisa aktif tanpa sengaja.

### 8.8 Status akhir

```
FE : 19 berkas / 118 tes lulus, tsc --noEmit bersih
BE : 61 tes / 206 assertion lulus
axe: 0 violation di 13 rute (build produksi final)
CWV: CLS 0, LCP 208ms, FCP 60ms, TTFB 2.7ms (lokal)
SMOKE: 26/26 lulus (4 di-skip) dengan SITE lokal + API lokal
```

Yang masih **tidak** bisa diselesaikan dari sisi kode:

1. DNS `keloladkm.masjidnuruliman-pejaten.or.id` tidak ada → API produksi mati.
   Tanpa keputusan pemilik (hidupkan DNS atau tunjuk host lain), dashboard,
   Midtrans, dan webhook tetap tidak jalan di produksi.
2. `VITE_SITE_URL` belum di-set di Cloudflare Pages, dan build baru belum
   dideploy, jadi smoke ke `https://keloladkm.pages.dev` masih memakai bundle
   lama (2/12).

## 9. Gelombang 4 — celah ronde 2 ditutup

Ronde 2 party mode menemukan empat celah yang tidak terlihat dari audit statis.
Semuanya sudah dieksekusi dan dibuktikan.

### 9.1 Modal tanpa focus trap (6 permukaan)

Sebelumnya 0 penanganan `Escape`, 0 focus trap: pengguna keyboard bisa Tab ke
luar dialog yang sedang terbuka, dan fokus tidak kembali ke tombol pemicu.

Satu kontrak, bukan copy-paste: `src/hooks/useDialogA11y.ts`.

```ts
const { containerRef, dialogProps, close } = useDialogA11y({
  open, onClose, labelId: 'export-modal-title', lockScroll: true,
});
```

- `dialogProps` = `{ role: 'dialog', 'aria-modal': true, 'aria-labelledby': labelId }`
- fokus masuk elemen pertama (`focus({ preventScroll: true })`), Tab/Shift+Tab wrap
- `Escape` `preventDefault()` + `stopPropagation()` lalu `onClose()`
- cleanup mengembalikan `body.style.overflow` dan fokus ke pemicu (kalau masih di DOM)
- `isFocusable()` melewati `disabled`, `aria-hidden="true"`, dan `[inert]`

Diterapkan di `ExportModal`, `LoginModal`, drawer `HeaderNavbar`, dua sheet
`DashboardMain`, form donasi + sukses `DonationPublicPage`, dan bayar zakat
`ZakatCalculatorPage`. `LoginPage` (halaman penuh) sengaja tanpa trap.

Drawer mobile bukan modal: `lockScroll: false`, tanpa `aria-modal`, tapi tetap
trap + Escape. Hamburger dapat `aria-expanded` + `aria-controls="mobile-nav-drawer"`.

Bukti browser (build lokal + API lokal, sesi bendahara):
`aria-modal="true"`, `aria-labelledby` menunjuk "Export & Download Laporan",
fokus pindah ke dalam dialog, `body` overflow `hidden`, 8 kali Tab tetap di dalam
dialog, Escape menutup dialog dan overflow balik `visible`.

### 9.2 Sesi berakhir tanpa penjelasan

`client.ts` menyiarkan `dkm:session-expired` pada 401, tapi tidak ada yang
mendengarkan: pengguna yang sedang mengisi form tiba-tiba mendarat di `/login`
tanpa sebab.

- `AppContext` menyimpan `sessionExpired`, `dismissSessionExpired()`, dan
  membersihkan sesi saat event masuk.
- `LoginPage` menampilkan banner `role="status"`: "Sesi Anda telah berakhir /
  Masuk lagi untuk melanjutkan. Perubahan yang belum tersimpan tidak dapat
  dipulihkan." + tombol "Tutup pemberitahuan".
- `LoginModal` sengaja tanpa banner: itu login sukarela, bukan sesi yang putus.

Dua bug nyata ditemukan saat menguji ini:

1. **Banner muncul untuk pengunjung anonim.** `GET /auth/me` juga menjawab 401
   saat belum login, jadi setiap kunjungan ke `/login` mengklaim "sesi berakhir".
   Perbaikan: banner hanya kalau memang ada sesi sebelumnya. Penanda dibaca
   sinkron lewat ref, bukan effect (effect kalah balapan dengan event).
2. **Reload dengan cookie mati tetap senyap.** Setelah server membuang sesi,
   reload hanya melempar ke `/login` tanpa sebab. Perbaikan: cookie `XSRF-TOKEN`
   (satu-satunya sisa sesi yang terbaca JavaScript) dipakai sebagai bukti bahwa
   pengunjung datang dengan sesi yang sudah mati.

Bukti browser: token sesi dihapus dari `personal_access_tokens`, reload
`/dashboard` → `/login` + banner "Sesi Anda telah berakhir". Pengunjung anonim
tanpa cookie: banner tidak muncul.

### 9.3 Prerender berisi konten nyata, bukan halaman kosong

`src/lib/routeContent.ts` menyimpan `intro` + `sections` untuk 12 rute publik dan
`/login`. `scripts/prerender-seo.mjs` merender `<noscript>` dari data itu, plus
tabel jadwal sholat yang dihitung saat build.

- Alamat, telepon, email, rekening BSI, metode hisab Kemenag, nisab 85 g, 8 asnaf,
  FAQ — semuanya terbaca tanpa JS.
- Angka yang bisa basi (saldo kas, jumlah donatur, persen progres) **dilarang**
  masuk prerender; `LIVE_DATA_NOTE` menyatakan angka live butuh JavaScript.
- Rute baru tanpa entri `ROUTE_CONTENT` menggagalkan build:
  `console.error('[seo] no static content for route ...')` + `process.exit(1)`.
  Halaman kosong tidak boleh lolos diam-diam.

Bukti build: `dist/jadwal-sholat/index.html` memuat "Jadwal sholat Senin, 14
Desember 2026" dan tabel `04:07 / 05:33 / 11:49 / 15:14 / 18:03 / 19:18`.

### 9.4 PWA bisa menyajikan versi basi

- `cleanupOutdatedCaches: true` — precache lama dibuang saat SW baru aktif.
- `navigateFallback: 'index.html'` + `navigateFallbackDenylist: [/^\/api\//]` —
  rute dalam aplikasi tetap resolve, API tidak pernah disajikan shell HTML.
- `runtimeCaching: []` — cache `api-cache` (NetworkFirst 5 menit) dihapus.
  Alasan: satu cache SW dipakai bersama antar sesi di perangkat yang sama, jadi
  respons terautentikasi bisa terbaca pengguna berikutnya, dan saldo kas bisa
  tampil basi. Data keuangan tidak boleh datang dari cache HTTP.

Bukti `dist/sw.js`: 0 kemunculan `api-cache`, ada `cleanupOutdatedCaches` +
`createHandlerBoundToURL`, precache 46 entri.

### 9.5 Kontras tema gelap diukur, bukan dikira

`src/__tests__/contrast.test.ts` menghitung rasio WCAG dari nilai hex Tailwind v4
dan mengunci pasangan yang dipakai. Temuan yang mengoreksi klaim lama:

| pasangan | rasio | status |
|---|---|---|
| `slate-500` / putih | 4.76 | lulus AA teks normal (bukan 4.38) |
| `slate-500` / `#f1f5f9` | < 4.5 | gagal — karena itu dihindari |
| `emerald-600` / putih | 3.65 | gagal → `emerald-700` (5.48) |
| `amber-600` / `#fffbeb` | 3.09 | gagal → `amber-700` (4.87) / `amber-800` (6.84) |
| `slate-400` / `slate-900` | 6.78 | aman di permukaan gelap permanen |

Tes juga memindai sumber: `Footer.tsx` (permukaan gelap permanen) tidak boleh
memakai `text-slate-600/700/800` atau `text-emerald-700`, dan tidak boleh ada
`dark:placeholder:text-slate-500` (diganti `slate-400` = 6.78 di `#0f172b`).

Audit axe di build produksi, `wcag2a,wcag2aa`:

```
tema terang: 12/12 rute publik + /login → 0 violation
tema gelap : 11/11 rute diuji (localStorage.dkm_darkMode='true') → 0 violation
```

Satu violation nyata tertangkap sweep gelap dan diperbaiki: header tabel
"Ref / No" di `/laporan-kas` memakai `text-slate-600` tanpa varian gelap
(1.97:1 di `#1b273b`) → `text-slate-600 dark:text-slate-300`.

### 9.6 Status akhir Gelombang 4

```
FE : 19 berkas / 118 tes lulus, tsc --noEmit bersih
axe: 12 rute terang + 11 rute gelap, 0 violation
SMOKE: 26/26 lulus (4 di-skip) — 22 cek frontend + 4 cek API
BUILD: VITE_API_URL=https://keloladkm.masjidnuruliman-pejaten.or.id/api
```

Cek smoke baru yang menahan regresi: tabel jadwal sholat di `<noscript>`, metode
hisab disebut, alamat + telepon ada di HTML statis, tidak ada `Rp 9.108.454`,
`sw.js` tanpa `api-cache`, `og:image` absolut sesuai host.

Sisa blokir tetap sama dan tetap milik pemilik, bukan kode: DNS API produksi
belum ada, `VITE_SITE_URL` belum di-set, build baru belum dideploy, dan belum ada
backup DB terjadwal.

## 10. Deploy produksi `https://keloladkm.pages.dev`

Build Gelombang 4 sudah live. Dua bug produksi ditemukan **saat** deploy, bukan
sebelumnya — keduanya tidak akan terlihat dari tes lokal.

### 10.1 `_redirects` catch-all membunuh prerender

`public/_redirects` berisi satu baris:

```
/* /index.html 200
```

Cloudflare Pages mengevaluasi aturan redirect **sebelum** aset statis, jadi
seluruh HTML hasil prerender tidak pernah dipakai. Bukti dari situs lama:

```
GET /jadwal-sholat → <title>Masjid Jami Nurul Iman — KelolaDKM | Pusat Ibadah…
```

Judul, canonical, dan `<noscript>` semuanya milik beranda. Smoke lokal tidak
menangkapnya karena `serve-dist.mjs` mencoba file dulu baru fallback.

Perbaikan: hanya rute privat yang butuh shell SPA.

```
/dashboard /index.html 200
/dashboard/* /index.html 200
```

### 10.2 Direktori `index.html` memicu 308

Setelah catch-all dibuang, Pages menjawab `/jadwal-sholat` dengan **308** ke
`/jadwal-sholat/` karena `jadwal-sholat/index.html` ada — sementara canonical,
sitemap, dan seluruh tautan internal memakai bentuk tanpa garis miring. Hasilnya
setiap kunjungan menempuh satu hop tambahan dan URL yang dilayani berbeda dari
canonical yang dideklarasikan.

Perbaikan: `prerender-seo.mjs` menulis berkas datar `dist/<rute>.html`
(`jadwal-sholat.html`, bukan `jadwal-sholat/index.html`). Pages memetakan
`/jadwal-sholat` langsung ke berkas itu. `serve-dist.mjs` ikut diperbaiki supaya
pemetaan lokal sama dengan produksi.

### 10.3 Bukti live

```
GET /jadwal-sholat   200  <title>Jadwal Sholat & Waktu Imsak — …</title>
GET /laporan-kas     200  <title>Laporan Kas Transparan — …</title>
GET /login           200  <title>Masuk KelolaDKM — BackOffice DKM</title>
canonical /jadwal-sholat → https://keloladkm.pages.dev/jadwal-sholat
11/11 URL di sitemap.xml → 200, tanpa redirect
SMOKE live: 25/30 (5 gagal = API produksi NXDOMAIN, bukan regresi FE)
```

Cek live di browser: beranda dan `/laporan-kas` menampilkan `—` (bukan
`Rp 9.108.454`), pesan jujur saat API tidak terjangkau, `/login` menyatakan
"Server Belum Terjangkau" tanpa banner sesi palsu, service worker aktif, dan
axe `wcag2a,wcag2aa` → 0 violation di `/login` dan `/laporan-kas`.

### 10.4 Yang masih tersisa setelah deploy

API produksi tetap mati (DNS `keloladkm.masjidnuruliman-pejaten.or.id` NXDOMAIN),
jadi dashboard, Midtrans, dan webhook belum bisa dipakai. Frontend kini jujur
mengatakan itu alih-alih menampilkan angka karangan.

---

## 11. Audit lanjutan — kebenaran halaman donasi & zakat (Gelombang 5)

Audit ini dipicu satu pertanyaan sederhana yang sebelumnya tidak pernah
ditanyakan: **kalau ada jamaah benar-benar ingin menyalurkan uang, ke mana
uangnya pergi?** Jawabannya ternyata tidak tunggal, dan itu bug paling mahal
di seluruh proyek ini.

### 11.1 Nomor rekening saling bertentangan (risiko dana hilang)

Tiga sumber berbeda memuat nomor rekening dan NMID QRIS yang tidak sama:

| Sumber | Rekening | QRIS NMID |
| --- | --- | --- |
| `src/data/mockData.ts` (`MASJID_INFO`) | `711-2233-445`, `788-9900-112` | `ID1023948571203` |
| `DonationPublicPage.tsx` | `718-293-8472`, `101-008-9921` (Bank Muamalat) | `ID1024398291048` |
| `ZakatCalculatorPage.tsx` | `718-293-8472` | `ID1024398291048` |

Halaman donasi memakai angka yang tidak ada di data resmi DKM, dan Bank
Muamalat tidak pernah tercatat sebagai rekening masjid. Jamaah yang mengikuti
halaman donasi bisa mentransfer ke rekening yang tidak diverifikasi siapa pun.

Perbaikan:

- `src/config/payment.ts` — satu sumber kebenaran. `PUBLIC_BANK_ACCOUNTS`
  diturunkan dari `MASJID_INFO.bankAccounts`, `ZISWAF_ACCOUNT` dan
  `OPERATIONAL_ACCOUNT` dipilih dari situ, `paymentMethodLabel()` menerjemahkan
  id (`bank-1`) menjadi kalimat.
- `sections.muamalat` dihapus, `qrisNMID` dihapus dari `MASJID_INFO` (tidak
  terverifikasi, tidak dipakai lagi), `whatsappAmil` ditambahkan.
- Kedua halaman kini merender chip metode dari daftar itu; tidak ada lagi
  literal rekening di komponen.

### 11.2 QRIS palsu

Halaman menampilkan ikon `QrCode` (gambar vektor) dengan teks "Scan QRIS Resmi",
"NMID: …", "Bebas Biaya Admin", "Bebas Potongan Pihak Ketiga (100% Masuk Kas
Masjid)". Tidak ada kode QR yang bisa dipindai, dan tidak ada merchant QRIS
terdaftar di build ini.

Perbaikan kebijakan: **QRIS hanya dirender kalau build benar-benar membawa
gambar kode pembayaran.**

- `VITE_QRIS_IMAGE_URL` (opsional) + `VITE_QRIS_NMID` → `isQrisConfigured`.
- Bila kosong: chip QRIS tidak muncul, blok QRIS diganti teks jujur "Kode QRIS
  belum dipublikasikan di situs ini. Minta QRIS resmi ke amil DKM
  ((021) 781-4920 / 0812-8888-9900) atau gunakan transfer bank."
- `<img src={QRIS.imageUrl} alt="Kode QRIS …">` menggantikan ikon.
- Klaim "Bebas Biaya Admin"/"Bebas Potongan" dibuang — biaya akuirer bukan
  kewenangan DKM untuk menjanjikan.
- `src/lib/routeContent.ts` ikut kondisional: prerender menyebut
  "QRIS: kode pembayaran resmi diminta langsung ke amil DKM" selama gambar
  belum ada, sehingga HTML statis tidak menjanjikan hal yang tidak bisa
  dilakukan tanpa JavaScript.

### 11.3 Klaim kwitansi sah & "donasi dicatat"

- `formatWhatsAppMessage('KWITANSI_DONASI')` mengirim teks
  "BUKTI PENERIMAAN RESMI (KWITANSI)" dengan `Status: LUNAS / SAH DITERIMA`
  padahal tidak ada verifikasi apa pun. Diganti menjadi
  "BUKTI KONFIRMASI SETORAN" / `Status: MENUNGGU VERIFIKASI AMIL`.
- Tombol "Cetak Kwitansi ZISWAF Sah" → "Unduh Bukti Setoran (belum diverifikasi)".
- Modal sukses donasi dulu "Alhamdulillah, Donasi Dicatat!" padahal data hanya
  masuk `addDonorRecord` di memori perangkat. Sekarang:
  "Konfirmasi Donasi Disiapkan — … belum tercatat di pembukuan DKM. Data ini
  hanya tersimpan di perangkat Anda sampai amil memverifikasi pembayaran."
- Toast zakat "pembayaran ZAKAT dicatat" diganti penjelasan yang sama.

### 11.4 WhatsApp ke nomor orang lain

`openWhatsAppDirect('081298765432', …)` dipakai di halaman donasi dan zakat, dan
`phone: donorPhone || '081298765432'` mengisi nomor pemilik situs ke setiap
record donatur yang tidak mengisi nomor. Nomor itu bukan nomor amil.

Perbaikan: `AMIL_WHATSAPP` = `MASJID_INFO.whatsappAmil` (`0812-8888-9900`);
default palsu dihapus (`phone: donorPhone.trim()`); field nomor muzakki tidak
lagi diprefill.

Bug terkait di `openWhatsAppDirect`: nomor kosong diubah menjadi `'62'` sehingga
tombol "bagikan" membuka chat ke nomor `+62` yang tidak valid. Sekarang nomor
kosong berarti "bagikan tanpa penerima" → `https://wa.me/?text=…`. Ini sekaligus
memperbaiki tombol bagikan di beranda, kajian, berita, dan agenda.

### 11.5 Domain mati di teks & dokumen

`MASJID_INFO.website` masih `https://masjidnuruliman-pejaten.or.id` (NXDOMAIN).
Nilai itu dipakai teks WhatsApp, tombol salin tautan artikel, dan kop dokumen
resmi (`exportOfficialDoc.ts`). Diganti `https://keloladkm.pages.dev`.
Tautan artikel yang dulu menulis `?tab=public&sub=news&id=…` (param `id` dibuang
router) sekarang menunjuk arsip `/berita`.

### 11.6 Panel pratinjau login mengklaim pengiriman

"WA BROADCAST / Infaq Jumat & Laporan Kas Terkirim" → "WA BROADCAST ·
PRATINJAU / Contoh tampilan pesan ke jamaah". Tidak ada pesan yang dikirim.
Modul broadcast dashboard juga: "Status: Terkirim & Terbaca" → "Pratinjau —
belum dikirim".

### 11.7 Halaman donasi buntu saat API mati

Karena `campaigns` berasal dari API yang mati, grid kampanye kosong: tidak ada
satu pun tombol donasi di `/donasi`. Jamaah yang datang dari selebaran tidak
punya jalur apa pun.

Perbaikan: dua kartu fallback tanpa angka uang (`Infaq Umum & Kas Masjid`,
`ZISWAF`) plus catatan "Data program belum dapat dimuat dari server. Donasi
umum tetap dapat disalurkan melalui rekening resmi di bawah ini." Progress bar
hanya dirender bila `targetAmount > 0` sehingga tidak muncul "Rp 0 / Target
Rp 0".

### 11.8 Soft 404

Rute tak dikenal menjawab HTTP 200 dengan shell SPA. Sekarang
`scripts/prerender-seo.mjs` menulis `dist/404.html` (judul, daftar halaman
resmi, `noindex`), `serve-dist.mjs` menirukan perilaku Pages, dan
`smoke-prod.mjs` memeriksa `HTTP 404`.

### 11.9 Copy ambigu

"Data sementara tidak tersedia" bisa dibaca "data temporer". Diganti
"Data belum dapat dimuat" di `usePublicData.ts` dan `PublicFinancialReport.tsx`
(termasuk ekspektasi tes).

### 11.10 Guard regresi

- `src/__tests__/paymentHonesty.test.ts` (9 tes): scan sumber untuk literal
  terlarang (`718-293-8472`, `101-008-9921`, `ID1024398291048`, `081298765432`),
  mewajibkan impor dari `config/payment`, melarang `<QrCode>` sebagai kode
  pembayaran, memastikan QRIS tertutup saat env kosong, dan menguji
  `openWhatsAppDirect('')` → `wa.me/?text=`.
- `scripts/smoke-prod.mjs` +5 cek: literal terlarang tidak ada di `/donasi`,
  tidak ada klaim "Scan QRIS" selama belum dikonfigurasi, rute tak dikenal
  menjawab 404, `404.html` memuat penjelasan + noindex.
- `whatsappGateway.test.ts` diperbarui: mengharuskan "MENUNGGU VERIFIKASI AMIL"
  dan melarang "SAH DITERIMA".

### 11.11 Verifikasi

```
FE   npx vitest run      → 20 berkas / 127 tes LULUS
FE   npx tsc --noEmit    → bersih
BUILD                     → 12 HTML + 404.html + sitemap + robots
SMOKE lokal (FE)          → 18/23 (5 API mati)
SMOKE live               → 29/34 (5 API mati, 0 regresi FE)
LIVE /donasi             → kartu fallback tampil, 0 literal terlarang,
                            catatan QRIS jujur, dialog metode = Transfer Kas & Infaq
                            + Transfer ZISWAF, WA amil 6281288889900
LIVE /zakat              → rekening 788-9900-112, tanpa NMID, tanpa klaim scan
LIVE /login              → "PRATINJAU", tanpa kata "Terkirim", "Server Belum Terjangkau"
LIVE /route-yang-tidak-ada → HTTP 404 + <title>Halaman tidak ditemukan …
AXE  /donasi, /zakat (terang & gelap), /login gelap, /laporan-kas gelap → 0 violation
Deploy: branch main, 47 file diunggah
```

### 11.12 Sisa pekerjaan (tidak dikerjakan di gelombang ini)

- `VITE_QRIS_IMAGE_URL` / `VITE_QRIS_NMID` harus diisi pemilik dengan kode QRIS
  merchant yang benar sebelum blok QRIS boleh tampil.
- Nomor rekening dan nomor WhatsApp di `MASJID_INFO` masih perlu konfirmasi
  tertulis dari Bendahara DKM; kode sekarang hanya menjamin **konsisten**, bukan
  menjamin **benar**.
- API produksi tetap mati (NXDOMAIN), jadi donasi masih belum tercatat di server
  dan laporan kas masih menampilkan `—`.

## 12. Gelombang 6 — semua modal dihapus, alur jadi halaman (deployment `e1c55c75`)

Keluhan pemilik: halaman donasi memakai popup. Popup itu bukan sekadar soal
selera — ia yang membuat URL tidak cocok dengan yang dilihat jamaah, membuat
tombol *back* keluar dari situs, dan membuat fokus keyboard bisa berkeliaran di
belakang lapisan overlay. Gelombang ini menghapus **seluruh** modal, bukan hanya
yang di donasi.

### 12.1 Keputusan arsitektur (Winston)

| Dulu | Sekarang |
| --- | --- |
| `DonationPublicPage` + overlay form 2 langkah | rute `/donasi/bayar` (`DonationCheckoutPage`) |
| `ZakatCalculatorPage` + overlay konfirmasi | rute `/zakat/bayar` (`ZakatPaymentPage`) |
| `ExportModal` (overlay di mana pun) | rute `/unduh` (`ExportDocumentPage` varian `public`) |
| `DashboardMain` 2 bottom-sheet (`quick`, `backoffice`) | panel inline menggantikan isi modul |
| `LoginModal` (`showLoginModal`) | sub-tab publik `login` (halaman `/login`) |
| `HeaderNavbar` drawer + backdrop `fixed inset-0` | drawer in-flow, tombol **Tutup** eksplisit |

- **Checkout tetap 2 langkah, tapi satu halaman.** Langkah 1 formulir, langkah 2
  konfirmasi. `window.scrollTo(0,0)` saat pindah langkah. Refresh = mulai ulang,
  dan itu jujur karena tidak ada yang disimpan di server.
- **Target antar-halaman lewat context**, bukan query string: `donationTarget`
  (`DonationCampaign`) dan `zakatDraft` (`{type, total}`). Query string akan
  membocorkan nominal ke histori browser dan ke log akses.
- **Satu komponen ekspor, dua tempat.** `ExportDocumentPage` dipakai sebagai rute
  publik (`/unduh`) dan sebagai panel dashboard (`variant="dashboard"`), supaya
  pemilih format dan pratinjau tabel tidak ditulis dua kali.
- **Panel dashboard menggantikan konten modul** (`{dashboardPanel === null && …}`),
  jadi tidak ada dua himpunan tombol aktif sekaligus.

### 12.2 Yang dihapus, dan guard yang mencegahnya kembali

Dihapus: `src/hooks/useDialogA11y.ts`, `src/components/common/ExportModal.tsx`,
`src/components/common/LoginModal.tsx`, `src/__tests__/dialogA11y.test.tsx`,
serta state `showLoginModal`/`exportModalData` di `AppContext`.

`src/__tests__/noModal.test.ts` (5 tes) memindai seluruh `src/**` dan gagal bila
muncul lagi:

- `role="dialog"`
- `aria-modal`
- `fixed inset-0`
- file `useDialogA11y.ts`, `ExportModal.tsx`, `LoginModal.tsx`
- rute `donation_checkout`/`zakat_payment`/`document_export` yang tidak punya
  padanan bolak-balik `SUB_TO_PATH` ↔ `PATH_TO_SUB`
- `PRIVATE_PATHS` yang tidak lagi diturunkan dari `NON_INDEXABLE_PATHS`

### 12.3 Bug kontras yang baru muncul karena dashboard akhirnya diaudit

Rute dashboard sebelumnya tidak pernah masuk sapuan axe karena butuh sesi.
Setelah login lokal (`bendahara@masjidnuruliman.or.id`) axe menemukan 2 node di
sidebar desktop: `text-slate-600 dark:text-slate-300` pada permukaan yang
**selalu gelap** (`bg-slate-900`/`dark:bg-slate-950`). Di tema terang, `dark:`
tidak aktif, jadi warnanya `#45556c` di atas `#0f172a` ≈ 2.3:1.

Diperbaiki di `DashboardMain.tsx` baris 198, 226, 254, 284, 306 → `text-slate-300`.
Dikunci tes baru di `src/__tests__/contrast.test.ts` yang memindai isi `<aside>`
dan menolak `text-slate-6xx` apa pun di dalamnya.

### 12.4 Bukti

```
VITEST                   128 tes / 20 file LULUS
TSC                      bersih
BUILD                    15 dokumen HTML + donasi/bayar.html + zakat/bayar.html
                         sitemap 11 URL (rute transaksional absen)
SITEMAP                  /donasi/bayar, /zakat/bayar, /unduh → noindex + absen
LOCAL /donasi            klik "Donasi Sekarang" → URL /donasi/bayar, isi form,
                         submit → "Langkah 2", tombol "… (belum diverifikasi)"
                         + "WA Amil"; 0 elemen role=dialog / fixed inset-0
LOCAL /zakat             "Tunaikan FITRAH Sekarang" → /zakat/bayar, total
                         Rp 150.000 terbawa, rekening 788-9900-112, refresh →
                         empty state jujur, bukan checkout Rp 0
LOCAL /laporan-kas       "Download PDF" → URL /unduh, format PDF/Excel/CSV/Cetak,
                         tombol "Kembali ke laporan kas"
LOCAL /dashboard         login bendahara → panel export inline ("Tutup pratinjau"),
                         panel quick ("Aksi Cepat Pengurus DKM", tutup
                         "Tutup aksi cepat"), panel backoffice ("Tutup menu
                         backoffice"); 0 overlay, URL tetap /dashboard
AXE lokal                /donasi/bayar, /zakat/bayar, /unduh terang & gelap → 0
AXE dashboard            terang & gelap (setelah perbaikan sidebar) → 0
SMOKE lokal              36/41 → semua pengecekan FE lulus; 5 FAIL = API mati
LIVE https://keloladkm.pages.dev (deployment e1c55c75, 52 file)
                         /donasi → klik kartu → /donasi/bayar (URL berubah)
                         /zakat → /zakat/bayar, Rp 150.000 terbawa
                         /unduh → "Unduh Dokumen & Laporan", title sendiri
                         history.back() dari /donasi/bayar → /donasi
                         AXE live /zakat/bayar, /unduh → 0 violation
LIVE SMOKE               36/41 (5 FAIL = API NXDOMAIN, tidak berubah)
```

### 12.5 Sisa pekerjaan

- API produksi masih NXDOMAIN. `/donasi/bayar` dan `/zakat/bayar` sudah jujur
  menyatakan donasi **belum tercatat** di pembukuan, tapi tetap belum ada
  pencatatan otomatis sampai DNS diputuskan pemilik.
- Drawer mobile belum diverifikasi dengan viewport ponsel sungguhan (hanya
  diperiksa di DOM). Perlu cek visual 375×667.
