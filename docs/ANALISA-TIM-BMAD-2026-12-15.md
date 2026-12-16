# Analisa Menyeluruh Tim BMAD — 15 Desember 2026

Dewan: **Mary** (analis bisnis), **John** (PM), **Winston** (arsitek), **Amelia** (dev), **Sally** (UX).
Mode: `session` — `_bmad/scripts/*` tidak terpasang di repo ini (`_bmad/` hanya berisi `custom/` + `render/`), jadi tanpa memlog persisten.
Cakupan: situs live `https://keloladkm.pages.dev`, frontend `keloladkm/`, backend `keloladkm-api/`, repo, pipeline CI, deploy, kepatuhan.
Waktu bukti: 2026-12-15 02:30–02:55 UTC (09:30–09:55 WIB).

Metode: `curl` header + HTML pratinjau per rute, browser nyata (network, axe, vitals), `npm test`, `tsc --noEmit`, `php artisan test`, `npm audit`, `composer audit`, `gh run view`, hitung baris/TODO, diff HTML live vs build lokal HEAD.

---

## 0. Skor jujur per domain

| Domain | 14 Des | Sekarang | Alasan |
| --- | --- | --- | --- |
| Kebenaran konten publik | 4/10 | **6/10** | Kode sudah jujur, tapi **belum ter-deploy**: live masih menjanjikan "unggah bukti". |
| Integritas data dashboard | 3/10 | **6/10** | Idempotensi tulis + `client_ref` + antrean offline sudah di kode & lulus tes; belum bisa dibuktikan live (API mati). |
| Keamanan backend | 7/10 | **8/10** | Sesi HttpOnly + CSRF ganda, signature webhook `hash_equals`, throttle, RBAC hapus donasi; `composer audit` bersih. |
| Kualitas frontend | 7/10 | **8/10** | 152 tes / 22 file, `tsc --noEmit` bersih, `npm audit` 0 vuln, tooling sudah di `devDependencies`. |
| Aksesibilitas | 9/10 | **7/10** | axe live: 1 violation `heading-order` (moderate) di beranda — perlu dipastikan apakah live lama atau regresi HEAD. |
| Performa | 7/10 | **8/10** | Live LCP 300 ms, FCP 116 ms, CLS 0; build HEAD lebih terpecah (route chunk) tapi belum ter-deploy. |
| SEO | 8/10 | **8/10** | Prerender 16 dokumen + sitemap + 404 nyata + `_redirects` benar ada di build; **live tertinggal satu versi** (sitemap tanpa `/kebijakan-privasi`). |
| Operasional/deploy | 3/10 | **4/10** | CI hijau (fix hari ini), backup DB terjadwal ada, **tapi deploy Pages manual & basi, API produksi NXDOMAIN**. |
| Kepatuhan (UU PDP) | 2/10 | **5/10** | Repo privat, halaman kebijakan privasi ada di kode — **belum tayang**, data donatur live masih tanpa pemberitahuan. |
| **Rata-rata** | 5,4 | **6,7** | Kemajuan nyata di kode; hambatan utama bukan kode, tapi pengiriman & infrastruktur. |

---

## 1. Bukti live yang dikumpulkan ulang (bukan warisan audit lama)

| Pemeriksaan | Hasil terukur |
| --- | --- |
| `GET /` | 200, CSP + HSTS preload + `X-Frame-Options: SAMEORIGIN` + `nosniff` + Permissions-Policy + `referrer-policy` |
| `GET /kajian` | 200, `<title>Jadwal Kajian Islami Nurul Iman — Masjid Jami Nurul Iman</title>` (prerender kerja) |
| `GET /laporan-kas` | 200, title kanonik; isi: "Grafik … (Belum ada data terpublikasi)" → empty state jujur |
| `GET /zakat`, `/login` | 200, title kanonik per halaman |
| `GET /nonexistent-xyz` | **404** dengan halaman 404 asli (bukan SPA shell) |
| `GET /kebijakan-privasi` | **404** → fitur ini ada di build HEAD, tidak ada di live |
| `GET /dashboard` | **308 → `/`** (build HEAD memetakan `/dashboard` → `/index.html 200`) |
| `GET /sitemap.xml` | 200, **tidak** memuat `kebijakan-privasi` (build lokal memuat) |
| `GET /faq-kontak` | masih memuat **"unggah bukti di halaman Donasi."** — klaim yang sudah dihapus di HEAD |
| axe live (beranda) | 1 violation `heading-order` (moderate), 24 passes |
| Vitals live | LCP 300 ms · FCP 116 ms · TTFB 4 ms · CLS 0 |
| Asset live | `assets/index-BvKLtx3E.js`; build HEAD dengan env produksi = `assets/index-DlqOnH79.js` |
| XHR live (beranda) | `GET /api/me`, `/api/financial-transactions/public`, `/api/donation-campaigns`, `/api/kajian-events` → **gagal semua** |
| DNS `keloladkm.masjidnuruliman-pejaten.or.id` | **NXDOMAIN**; domain induk `masjidnuruliman-pejaten.or.id` juga NXDOMAIN |
| Diff HTML live vs HEAD (`/laporan-kas`, asset dinormalisasi) | satu-satunya beda: nav live **tanpa** tautan `/kebijakan-privasi` |
| CI (`gh run view 49445844036`) | ✓ backend 35 s · ✓ frontend 47 s |
| Repo GitHub | private, `pushedAt` 2026-12-15T02:19:59Z |

---

## 2. P0 — penentu apakah sistem boleh disebut "hidup"

### P0-1. Deploy Cloudflare Pages manual dan tertinggal satu hari kerja
`keloladkm/DEPLOY.md` sendiri menyatakan Pages dipakai dalam mode **upload manual** ("build harus di lokal, Pages hanya menerima hasil upload"). Akibatnya 7 commit sejak `7b96d23` (14 Des) tidak pernah tayang: perbaikan kejujuran tulis, halaman kebijakan privasi UU PDP, klaim pembayaran terverifikasi, idempotensi tulis di sisi UI. Bukti keras: `/kebijakan-privasi` 404 di live, sitemap live tanpa rute itu, FAQ live masih menjanjikan unggah bukti.

Konsekuensi kepercayaan: seluruh kerja P0 audit 14 Des **belum dirasakan jamaah**. Repo hijau bukan produk hijau.

### P0-2. API produksi tidak ada (NXDOMAIN), jadi dashboard & laporan publik hidup tanpa data
Seluruh XHR live menuju host yang tidak ter-resolve. Frontend sudah benar berperilaku jujur (empty state, badge provenance), tapi artinya:
- halaman publik hanya menampilkan kerangka + empty state;
- `/dashboard` tidak bisa dipakai walaupun build-nya benar (dan di live malah 308 ke `/`);
- CORS, cookie `HttpOnly`, CSRF, dan webhook Midtrans **belum pernah diuji end-to-end**.

### P0-3. Jalur "dashboard mencatat uang" masih teater sampai API hidup
Perbaikan di `a52a5fd` (idempotensi `client_ref`, antrean offline, badge "belum tersinkron") hanya terbukti lewat tes, belum lewat data nyata. Tidak boleh diklaim "bendahara bisa mencatat" sebelum API menjawab.

### P0-4. Kunci Midtrans & env produksi belum ada
`MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION`, dan URL webhook belum terdaftar. Closed-loop pembayaran belum bisa menerima donasi nyata.

---

## 3. P1 — risiko yang harus dijadwalkan

1. **axe `heading-order` (moderate)** di beranda live. Audit 15 Des mengklaim 0 violation di 13 rute; live menunjukkan 1. Perlu diukur ulang pada build HEAD (kemungkinan besar live lama), lalu diperbaiki kalau terbukti regresi.
2. **CSP masih mengizinkan `unsafe-inline`** untuk `script-src` dan `style-src`, dan `connect-src` memuat host API yang tidak ada. Bisa dirapatkan: hash/nonce untuk bootstrap, `style-src` tetap inline karena Tailwind runtime, buang host mati dari `connect-src` atau ganti saat API jadi.
3. **God files**: `context/AppContext.tsx` 990 baris, `dashboard/DashboardMain.tsx` 930, `KeuanganModule.tsx` 723, `WebsiteCMSModule.tsx` 697. Ini biaya perubahan, bukan crash — tapi setiap fitur baru menambah risiko regresi.
4. **SQLite produksi** + backup terjadwal (`scripts/backup-db.sh`, `PRAGMA integrity_check`, offsite `rclone`) — aman untuk skala masjid, tapi belum pernah dibuktikan restore di lingkungan bersih.
5. **Riwayat git lama** masih memuat ledger asli (repo sudah privat, purge `git filter-repo` belum).
6. **`/dashboard` di live 308 → `/`** — aturan redirect live tidak sama dengan `dist/_redirects` HEAD; jangan disimpulkan build benar hanya dari repo.
7. **Tes E2E live tidak ada** yang menangkap "deploy basi". Butuh satu job yang membandingkan hash asset live vs build HEAD dan gagal kalau beda.

---

## 4. P2 — bernilai, tanpa urgensi

- `AppContext` dipecah per domain (auth, keuangan, donasi, kajian) supaya `re-render` tidak selebar sekarang.
- `_headers` CSP: tambahkan `require-trusted-types-for 'script'` setelah audit inline handler.
- Target sentuh 44×44 dan scroll-lock drawer (tercatat sejak 15 Des, belum dikerjakan).
- `FAQPage` schema untuk halaman FAQ; `sitemap` `lastmod` per rute.
- `composer outdated`, `npm outdated` sebagai job CI berkala (saat ini hanya audit).
- Sensor logging server untuk nama/telepon donatur (UU PDP).

---

## 5. Dialog dewan (ringkas, bukan transkrip)

**John (PM):** "Kita punya dua dunia. Di repo: 152 + 71 tes hijau, CI hijau, sortir privasi selesai. Di lapangan: FAQ masih menjanjikan unggah bukti, halaman privasi 404, dashboard 308 ke beranda. Jamaah tidak membaca repo. Definisi 'selesai' kita salah: selesai = tayang dan terukur di URL, bukan tes hijau."

**Amelia (dev):** "Setuju, dan biang keladinya bukan kode. `DEPLOY.md` bilang Pages upload manual. 7 commit sejak 14 Des menunggu. Yang bisa saya kerjakan sekarang: satu job CI yang mengambil `assets/index-*.js` live, membandingkan dengan hash build HEAD, dan gagal kalau beda — supaya 'deploy basi' jadi merah, bukan cerita."

**Winston (arsitek):** "Tambahan penting: host API tidak ada sama sekali, NXDOMAIN, domain induknya juga. Jadi masalahnya dua lapis — pengiriman dan infrastruktur. `connect-src` yang menunjuk host mati itu jujur tapi sia-sia. Pilihan realistis: hidupkan VPS + cloudflared seperti rencana `DEPLOY.md`, atau pindahkan API ke runtime serverless dan pakai Postgres/managed, karena SQLite + tunnel adalah titik tunggal kegagalan untuk data keuangan."

**Mary (analis):** "Dari sisi jamaah, angka yang penting bukan jumlah tes. Yang penting: apakah laporan kas bisa dipercaya, dan apakah donasi tercatat. Hari ini jawabannya 'belum bisa dibuktikan'. Riset kecil yang layak: 5–10 jamaah diminta menyelesaikan satu alur donasi di live, catat di mana mereka berhenti. Saya duga berhenti di 'tidak ada data'."

**Sally (UX):** "Empty state jujur itu benar, tapi jangan jadi wajah produk selamanya. `heading-order` di beranda itu contoh kecil betapa live dan HEAD bisa berbeda. Saya mau tombol 'status layanan' kecil di footer: hijau kalau API hidup, kuning kalau data belum tersinkron. Itu jujur sekaligus memberi alasan untuk memperbaiki infrastruktur."

**John:** "Urutan saya: hidupkan API → deploy build HEAD → baru bicara fitur. Sebelum itu, jangan tambah halaman."

**Winston:** "Setuju urutannya, tapi tolong catat: setelah API hidup, uji beban ringan dulu. Webhook Midtrans publik dengan throttle `60,1` — kalau jam donasi ramai, itu bisa jadi dinding."

**Amelia:** "Uji itu murah: satu tes integrasi signature + replay `order_id` yang sama, sudah ada `MidtransGatewayTest`; yang belum: bukti idempoten di bawah request paralel. Saya tambahkan."

**Mary (menutup, tanpa konsensus penuh):** "Saya tidak ikut menyimpulkan 'siap'. Skor kita 6,7 rata-rata — naik dari 5,4, dan kenaikan itu nyata di kode, tapi nol di live."

---

## 6. Backlog eksekusi G8 (pemilik jelas, urutan mengikat)

| # | Pekerjaan | Pemilik | Bukti selesai |
| --- | --- | --- | --- |
| G8-1 | Deploy build HEAD ke Pages (`VITE_SITE_URL` + `VITE_API_URL` produksi, upload `dist`) | pemilik infra | `/kebijakan-privasi` 200; hash asset live = hash build HEAD |
| G8-2 | Hidupkan API produksi (VPS + cloudflared **atau** serverless + Postgres), DNS `keloladkm.…or.id` resolve | pemilik infra | `GET /up` 200; XHR live 200; CORS + cookie `HttpOnly` terverifikasi |
| G8-3 | Job CI anti-basi: bandingkan hash asset live vs build HEAD, gagal kalau beda | Amelia | CI merah saat live tertinggal |
| G8-4 | Verifikasi ulang axe di build HEAD (13+ rute, 2 tema); perbaiki `heading-order` bila regresi | Sally + Amelia | `axe` 0 violation di build HEAD |
| G8-5 | Set env Midtrans + daftarkan URL webhook; uji signature + replay paralel | Amelia + pemilik | `MidtransGatewayTest` + tes replay paralel hijau |
| G8-6 | Uji restore `backup-db.sh` di lingkungan bersih | Winston | laporan restore + `integrity_check` |
| G8-7 | Pecah `AppContext` per domain | Amelia | tidak ada file > 500 baris |
| G8-8 | Purge riwayat ledger (`git filter-repo`) + rotasi kredensial terkait | pemilik repo | `git log -p` bersih dari ledger |

---

## 7. Perintah verifikasi ulang (jalankan kapan pun)

```bash
# 1) Kesegaran deploy (server-side, kebal cache)
curl -s -o /dev/null -w '%{http_code}\n' https://keloladkm.pages.dev/kebijakan-privasi   # harus 200
curl -s https://keloladkm.pages.dev/sitemap.xml | grep -c kebijakan-privasi              # harus >= 1
curl -s https://keloladkm.pages.dev/ | grep -o 'assets/index-[^"]*\.js'                  # bandingkan dgn dist/

# 2) API hidup
curl -s -o /dev/null -w '%{http_code}\n' https://keloladkm.masjidnuruliman-pejaten.or.id/up

# 3) Mutu repo
cd keloladkm && npx vitest run && npx tsc --noEmit
cd ../keloladkm-api && php artisan test
```

Hasil acuan 15 Des 2026: FE 152/152 (22 file), `tsc` bersih, BE 71/71 (243 assertions), `npm audit` 0 vuln, `composer audit` 0 advisory, CI ✓.

---

## 8. Yang sengaja tidak diklaim

- Tidak ada klaim bahwa dashboard menghasilkan data benar di produksi — API mati, belum dapat dibuktikan.
- Tidak ada klaim aksesibilitas sempurna di live — axe menemukan 1 violation.
- Tidak ada klaim deploy sudah terkini: bukti menunjukkan sebaliknya (hash asset beda, `/kebijakan-privasi` 404).
- Tidak ada klaim uang masuk lewat Midtrans: kunci dan webhook belum terpasang.
- Skor performa live mencerminkan bundle lama; angka HEAD belum diukur di perangkat nyata jamaah.
