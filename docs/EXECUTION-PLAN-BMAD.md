# Rencana Eksekusi BMAD — KelolaDKM

Hasil round-table TIM BMAD. Eksekusi TDD (RED → GREEN → REFACTOR), berurutan.

## STATUS: FASE 1–3 SELESAI ✅ (lihat bagian Hasil di bawah)

## Baseline (terverifikasi)
- Frontend: `npm test` → 49 passed / 7 files ✅
- Backend: `php artisan test` → 24 passed, 80 assertions ✅

## Hasil Akhir (terverifikasi)
- Frontend: `npm run lint` ✅ · `npm test` → **68 passed / 11 files** ✅ · `npm run build` ✅
- Backend: `php artisan test` → **47 passed, 161 assertions** ✅

### Fase 1 — Selesai
- **1.1** `LoginPage.tsx`: mock login & demo selector digate `isDemoModeEnabled()`; produksi menolak dengan pesan "hubungi admin DKM". Test: `loginSecurity.test.tsx` (5).
- **1.2** `DashboardController.php` baru: `FINANCIAL_ROLES` (5 role finansial), `OVERSEER_ROLES` (3 role), `CACHE_TTL_SECONDS=60`; relawan/sekretaris tak lagi melihat agregat kas & audit log. Route closure inline dihapus. Test: `DashboardOverviewTest.php` (7).
- **1.3** `publicIndex` di-whitelist 7 kolom aman (field `status` dll tidak bocor); `publicDataService.ts` (Api/Cache/Unavailable, tanpa fallback mock); `PublicFinancialReport` tidak lagi membaca `useApp().transactions`, menampilkan badge provenance ("Realtime dari Server" / "Snapshot Cache" / "Data sementara tidak tersedia"). Test: `PublicFinancialApiTest.php` (3), `publicData.test.ts` (3), `publicFinancialReport.test.tsx` (3).

### Fase 2 — Selesai
- Path kanonik 13 rute publik (`/` … `/login`, `/dashboard`) di `lib/routes.ts`; `RouteSync` di `App.tsx` sinkronisasi dua arah path↔state dengan proteksi anti ping-pong (`pathAppliedRef` + `pendingNavRef`); legacy `/?tab=&sub=` dinormalisasi (replace); path tak dikenal → `/`; `/dashboard` tanpa sesi → `/login`; back button tetap di dalam situs. Per-section `<title>` + meta description + Open Graph via `hooks/usePageMeta.ts`. SPA fallback `public/_redirects` sudah tersedia di Cloudflare Pages. Test: `routing.test.tsx` (8) + `src/__tests__/setup.ts` (polyfill jsdom).

### Fase 3 — Selesai
- **Snap token**: `POST /api/payments/snap-token` (`PaymentController`, auth + `throttle:10,1`, menolak donor berstatus selain Verifikasi) → `MidtransService::createSnapToken()` (Sandbox/Production via config, order_id generatif `DON-{id}-{rand}`, simpan `snap_token` + `payment_status=pending`).
- **Webhook closed-loop**: `POST /api/midtrans/webhook` (`MidtransWebhookController`, publik + `throttle:60,1`) → verifikasi signature `sha512(order_id+status_code+gross_amount+server_key)` → `applyWebhookStatus()` idempoten: settlement/capture → status `Diterima` + increment `collected_amount` & `donor_count` (exact-once); expire/cancel/deny/refund → `Ditolak` + rollback agregat bila sebelumnya settlement; fraud `challenge` → tetap `Verifikasi`; order tak dikenal → 404; signature salah → 403.
- **Migration**: `2026_08_16_000000_add_gateway_fields_to_donor_records_table` (`order_id` unique, `snap_token`, `payment_status`).
- **RBAC donasi**: `relawan` tidak lagi bisa hapus `donor-records` (destroy kini `super_admin|ketua_dkm|wakil_ketua|bendahara|admin_keuangan`) — temuan RM review. Test: `MidtransGatewayTest.php` (8), `DonationApiTest.php` (5).
- **Belum (butuh kredensial riil + keputusan UX)**: integrasi Snap popup di FE donasi (`MIDTRANS_CLIENT_KEY`), policy layer Eloquent per-model sebagai pengganti/pendamping role middleware, env `MIDTRANS_SERVER_KEY/CLIENT_KEY/IS_PRODUCTION` di produksi.

---

## FASE 1 — 🔴 KRITIS: Keamanan Produksi

### 1.1 [FE] Tutup auth bypass di `LoginPage.tsx` — AMANAH #1
**Bukti bug:** `handleSubmit` catch-block — `if (matchedDemo || password === 'password123' || isDemoModeEnabled())`
→ di produksi (DEMO off), email demo + password APA PUN → mock login sukses. Auth bypass total.
**Fix:** mock login & demo selector hanya saat `isDemoModeEnabled()`. Produksi: error, tanpa mock.
**Test:** `loginSecurity.test.tsx` (mock `lib/demoMode` untuk kontrol DEV state).

### 1.2 [BE] `dashboard/overview` → `DashboardController` + role scoping + cache
**Bug:** closure inline di `routes/api.php` — semua user auth lihat total kas (sensitif).
**Fix:** financial aggregates hanya role `super_admin|ketua_dkm|wakil_ketua|bendahara|admin_keuangan`;
role lain dapat count non-finansial. Cache 60s.
**Test:** `DashboardOverviewTest.php`.

### 1.3 [FE+BE] Data publik tidak boleh menyamar data riil
**Bug:** `PublicFinancialReport` baca `useApp().transactions` → initial = mock `FINANCIAL_TRANSACTIONS`.
**Fix:**
- `fetchPublicData()` (tanpa auth): `kajian-events`, `donation-campaigns`, `financial-transactions/public`.
- Fallback: cache localStorage; jika kosong → state `unavailable` (UI tampil "data sementara tidak tersedia"), BUKAN mock.
- Provenance flag + badge di laporan publik.
- [BE] `publicIndex` kembalikan field aman saja (whitelist), bukan seluruh kolom.
**Test:** `publicData.test.ts` + tambahan assertion di `CrudTest`.

---

## FASE 2 — 🟠 Routing Publik Nyata (SEO + deep link)

### 2.1 Path kanonik per section publik
`/` `/jadwal-sholat` `/kajian` `/donasi` `/laporan-kas` `/tentang` `/struktur` `/pengurus` `/zakat` `/berita` `/faq-kontak` `/login` `/dashboard`
- Legacy `/?tab=public&sub=X` → redirect 301-style (replace) ke path kanonik.
- Back/forward button bekerja (popstate via Router).
- Dashboard tetap state-driven (pragmatis, keputusan Winston).
**Test:** `routing.test.tsx` (deep link render, legacy redirect).

### 2.2 `<title>` + meta description per section
Hook `usePageMeta(title, desc)`; terapkan via map section.
**Test:** `usePageMeta.test.ts`.

---

## FASE 3 — 🟡 Midtrans Closed-Loop + Kedalaman Test

### 3.1 [BE] Snap token server-side + webhook
- `POST /payments/snap-token` (throttle, validasi campaign) — butuh `MIDTRANS_SERVER_KEY`.
- `POST /midtrans/webhook` — verifikasi `signature = sha512(order_id+status_code+gross_amount+server_key)`,
  update `DonorRecord.status` idempoten, `donor_count` increment pada settlement.
- Config `services.php` + `.env.example`.
**Test:** `MidtransWebhookTest.php` (signature benar/salah, status mapping, idempoten).

### 3.2 [BE] Test CRUD + public safety
- `FinancialTransactionTest`: CRUD + field whitelist publicIndex.

## FASE 4 — ✅ Verifikasi Akhir
- `npm run lint` + `npm test` + `npm run build` (FE)
- `php artisan test` (BE)
- Semua hijau → laporan.

## 🟢 Ditunda (keputusan John)
Wakaf online, live streaming, multi-tenant — jangan sentuh sebelum Fase 1–3 tuntas.
