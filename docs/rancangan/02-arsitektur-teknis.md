# 02 — Arsitektur Teknis: dari satu masjid ke platform multi-masjid

**Penulis:** Winston (System Architect, tim BMAD)
**Tanggal:** 16 Desember 2026
**Basis bukti:** kode `keloladkm/` + `keloladkm-api/` pada `d4fc25f`, build `dist/` yang ada, situs <https://keloladkm.pages.dev>, `git log`.
**Legenda:** **[F]** fakta terukur · **[A]** asumsi bertanda · **[U]** usulan.

Dokumen ini tidak mengubah kode. Semua angka diambil dari repo, bukan perkiraan, kecuali yang ditandai [A].

---

## 1. Penilaian arsitektur saat ini

### 1.1 Angka dasar

| Ukuran | Nilai | Cara ukur |
|---|---|---|
| Berkas TS/TSX di `keloladkm/src` | 120 | `find … -name "*.ts*"` |
| Baris TS/TSX | 19.483 | `cat` semua + `wc -l` |
| Berkas tes FE | 27 (178 tes) | `ls src/__tests__`, laporan terakhir |
| Tes BE | 80 tes / 273 asersi | `php artisan test` |
| Model Eloquent | 13 | `ls app/Models` |
| Migrasi | 20 | `ls database/migrations` |
| Rute API | 36 | `grep -cE "Route::" routes/api.php` |
| Ukuran `dist/` | 1,4 MB | `du -sh dist` |
| Chunk JS terbesar | `index` 360,8 kB → **115,3 kB gzip** | gzip nyata per berkas |
| Total JS semua chunk | ~287 kB gzip / 35 chunk | idem |
| CSS | 16,9 kB gzip | idem |

Waktu muat publik hari ini **[F]** (dari chunk yang benar-benar dipakai beranda): `index` 115,3 + `vendor` 16,8 + CSS 16,9 + `PublicHome` 16,9 = **≈166 kB gzip**, ditambah `motion` 41,0 kB bila animasi beranda aktif → **≈207 kB**. Ambang 250 kB gzip belum terlampaui, tetapi `index` sendirian 115 kB menandakan kode bersama sudah gemuk.

### 1.2 Tabel komponen

| Komponen | Kondisi nyata | Risiko | Bukti |
|---|---|---|---|
| Frontend | React 19 + Vite 7, code-splitting per rute, PWA workbox | `index` 115 kB gzip berisi router + provider + util bersama; sulit dipangkas tanpa memecah provider | `keloladkm/vite.config.ts`, `dist/assets/index-*.js` |
| PWA/service worker | Precache 49 entri, ~1,1 MB | Versi lama bisa tersaji sampai pengguna menutup semua tab; audit jadi menyesatkan | `vite.config.ts` (workbox), kejadian nyata saat audit |
| Lapisan API | `client.ts` (axios + interceptor, unwrap `{data}`), `dataService.ts` (antrean tulis + idempotency), `publicDataService.ts` | Semua tulis lewat satu jalur; bagus untuk konsistensi, berisiko jadi satu titik kegagalan | `src/api/*` |
| State | `AppContext` 592 baris + `context/app/{storage,hooks,useDataActions}.ts` | Sumber kebenaran ganda: state memori vs `localStorage` vs server | `src/context/AppContext.tsx` |
| Backend | Laravel 13.8, Sanctum, spatie/laravel-permission, 13 model | Satu masjid per instalasi; tidak ada kolom kepemilikan data | `keloladkm-api/app/Models/*` |
| Basis data | Postgres produksi, SQLite untuk tes | Skema uji ≠ produksi → perilaku `enum`, `json`, dan tipe tanggal bisa berbeda | `phpunit.xml`, `.env.example` |
| Auth | Sanctum token + role/permission | Belum ada 2FA; sesi panjang tanpa rotasi | `routes/api.php`, `RoleSeeder.php` |
| Gateway | Midtrans Snap + webhook bertanda tangan, transaksi + `lockForUpdate` | Hanya satu penyedia; tidak ada jalur transfer manual yang terverifikasi | `app/Services/MidtransService.php` |
| Deploy FE | Cloudflare Pages, Git build lewat shim `package.json` di root | Build bergantung pada shim; kalau root berubah, build mati | `package.json` root, `13eefe7` |
| Deploy BE | **Belum ada**; host API NXDOMAIN | Seluruh antrean tulis menumpuk di perangkat pengguna | `curl /api/up` → 000 |
| CI | GitHub Actions: lint, 178 tes, `npm audit --audit-level=high`, build, tes BE, drill restore | Audit hanya gagal pada `high`; 5 moderate lolos | `.github/workflows/ci.yml` |

### 1.3 Temuan arsitektural yang paling mahal

1. **[F] Tidak ada batas kepemilikan data.** Tidak satu pun dari 20 migrasi punya `masjid_id`, `organization_id`, atau `tenant_id`. `financial_accounts.code` bahkan `unique()` global (`2026_07_25_163323_create_financial_accounts_table.php`). Artinya, menambah masjid kedua bukan pekerjaan konfigurasi, melainkan migrasi data + perubahan setiap query + perubahan setiap policy.
2. **[F] Jurnal bukan double-entry.** `financial_transactions` menyimpan `type` Masuk/Keluar + `account_code` tunggal, tanpa pasangan lawan. Laporan `buildJournalRows()` di `src/components/dashboard/keuangan/journal.ts` membuat dua baris tampilan dari satu transaksi (kas vs bank) — itu presentasi, bukan pencatatan. Neraca tidak bisa diturunkan dari data ini.
3. **[F] Saldo akun adalah kolom yang bisa melenceng.** `financial_accounts.balance` disimpan, bukan dihitung dari jurnal. Setiap kegagalan tulis sebagian akan membuat saldo menyimpang tanpa alarm.
4. **[F] SQLite untuk tes, Postgres untuk produksi.** Perbedaan nyata: `enum` di SQLite jadi `varchar + check`, `bigInteger` → `integer` saat `AUTOINCREMENT`, `json` → `text`. Tes hijau tidak membuktikan perilaku Postgres.
5. **[F] PWA menyajikan versi lama.** Ini bukan bug kode, tetapi konsekuensi desain precache. Untuk aplikasi keuangan yang angkanya dipercaya, versi usang adalah risiko kebenaran data.
6. **[F] Tidak ada audit trail kriptografis.** `audit_logs` mencatat aksi, tetapi tidak ada rantai hash, sehingga baris bisa diubah tanpa jejak bila DB diakses langsung.
7. **[A] Tidak ada batas antrean offline.** Antrean tulis di `localStorage` tumbuh tanpa plafon; perangkat 16 GB dengan kuota penuh bisa gagal menyimpan tepat saat transaksi dicatat.

---

## 2. Kesiapan multi-masjid

### 2.1 Pilihan strategi

**[U] Shared schema + `masjid_id` wajib, dengan `masjid_id` ikut di setiap indeks unik.**

Alasan menolak alternatif:

| Strategi | Kenapa tidak dipilih sekarang |
|---|---|
| DB per tenant | 300 masjid = 300 database; biaya operasional (backup, migrasi, monitoring) meledak sebelum ada pendapatan. Cocok nanti untuk masjid raya yang minta isolasi penuh. |
| Schema per tenant (Postgres) | Migrasi harus dijalankan N kali; connection pool membengkak; Cloudflare/Hyperdrive makin rumit. Manfaat isolasi belum sepadan pada tahap 0–100 masjid. |

Ketiga strategi tetap muat di Postgres yang sama, jadi keputusan ini bisa ditinjau ulang tanpa membongkar aplikasi — asalkan `masjid_id` sudah ada sejak awal.

### 2.2 Konsekuensi skema

**[U] Tabel baru `masjids`** (bukan `organizations`, karena yayasan/DMI muncul belakangan):

```sql
create table masjids (
  id bigserial primary key,
  slug text unique not null,              -- dipakai di URL publik
  name text not null,
  legal_name text,                        -- nama di akta/sertifikat
  address text, kelurahan text, kecamatan text, kabupaten text, provinsi text, kode_pos text,
  lat numeric(9,6), lng numeric(9,6),
  timezone text not null default 'Asia/Jakarta',
  capacity int,                           -- daya tampung, untuk laporan
  status text not null default 'aktif',   -- aktif | uji | nonaktif
  parent_id bigint references masjids(id),-- untuk DMI cabang / yayasan
  created_at timestamptz, updated_at timestamptz
);
```

**[U] Setiap tabel data mendapat `masjid_id bigint not null references masjids(id)`** dan semua indeks unik diubah menjadi komposit: `unique (masjid_id, code)` untuk `financial_accounts`, `unique (masjid_id, ref_number)` untuk `financial_transactions`.

**[U] Tiga lapis penjaga**, karena satu lapis selalu bocor:

1. **Global scope Eloquent** pada trait `BelongsToMasjid` — otomatis menambah `where masjid_id = ?` untuk baca.
2. **Policy otorisasi** yang memeriksa `user->masjid_id === model->masjid_id` pada setiap `update`/`delete`.
3. **Constraint DB** — `masjid_id not null` dan foreign key. Lapis ini menangkap jalur yang lupa memakai scope (mis. `DB::table()` mentah).

**[U] Uji kebocoran lintas tenant wajib** sebelum onboarding masjid kedua. Bentuk tes: buat dua masjid, dua pengguna, dua transaksi; untuk setiap endpoint `GET/PUT/DELETE`, pengguna A tidak boleh mendapat 200 atas ID milik B. Ini tes yang paling sering dilewatkan dan paling mahal akibatnya.

### 2.3 Migrasi data

Urutan yang aman **[U]**:

1. Tambah tabel `masjids` + isi satu baris (masjid Nurul Iman).
2. Tambah kolom `masjid_id` **nullable** ke semua tabel data.
3. Backfill `masjid_id = 1` lewat satu migrasi `UPDATE`.
4. Ubah jadi `not null`, tambahkan FK, buat indeks komposit.
5. Aktifkan global scope + policy.
6. Jalankan tes kebocoran.

Jangan menggabungkan langkah 2 dan 4 dalam satu migrasi: di Postgres, `ALTER TABLE … SET NOT NULL` pada tabel besar mengunci tabel, dan rollback tidak bisa memulihkan data yang sudah terlanjur terisi salah.

---

## 3. Model data yang kurang

Tabel di bawah ini adalah **yang belum ada** dan dibutuhkan masjid umum. Yang sudah ada disebut supaya tidak dibangun dua kali.

| Tabel | Status | Kolom kunci yang perlu ada |
|---|---|---|
| `masjids` | **belum** | lihat §2.2 |
| `users.masjid_id`, `users.phone`, `users.last_login_at` | sebagian (`add_fields_to_users_table`) | periksa isi migrasi sebelum menambah |
| `periods` (periode kepengurusan) | **belum** | `masjid_id, label ('2026–2029'), starts_on, ends_on, sk_pdf_path` |
| `positions` (jabatan) | **belum** | `period_id, user_id, title, starts_on, ends_on, is_active` |
| `jamaah` (KK/warga) | **belum** | `masjid_id, nama, phone, alamat, rt/rw, kategori (tetap/musafir), consent_at` |
| `dues` (iuran/tagihan) | **belum** | `masjid_id, jamaah_id, period_month, amount, status, paid_at, receipt_ref` |
| `inventory_items` | **ada** (`2026_07_25_163328`) | perluas: `condition (baik/rusak/ hilang)`, `acquired_at`, `value`, `fund_source` |
| `asset_legality` (dokumen aset wakaf) | **belum** | `inventory_item_id, doc_type (sertifikat/AIWW/IMB), number, issued_at, file_path` |
| `budget_plans` | **ada** (`2026_07_25_163324`) | perluas `period_id`, `approved_by`, `approved_at` |
| `programs` (kegiatan beranggaran) | **belum** | `masjid_id, budget_id, name, planned_amount, starts_on, ends_on` |
| `cash_requests` (permintaan dana) | **belum** | `program_id, requested_by, amount, status, approved_by, proof_path` |
| `vendors` | **belum** | `masjid_id, name, contact, npwp, bank_account` |
| `funds` (dana terbatas) | **belum** | `masjid_id, code, name, kind (zakat/infaq/wakaf/operasional/amil), restricted bool` |
| `zis_transactions` | **sebagian** (`donor_records`) | butuh `fund_id, muzakki_id, ashnaf, penyaluran_id, receipt_number` |
| `mustahik` | **belum** | `masjid_id, nama, kategori_ashnaf, alamat, verifikasi_at, verifikator_id` |
| `disbursements` (penyaluran ZIS) | **belum** | `fund_id, mustahik_id, amount, date, proof_path, program_id` |
| `qurban_seasons` | **belum** | `masjid_id, hijri_year, year, opened_at, closed_at, price_per_share` |
| `qurban_animals` | **belum** | `season_id, kind (sapi/kambing), tag, price, shohibul_count` |
| `room_bookings` | **ada** (`2026_08_15`) | tambah `payment_id`, `approval_status` |
| `official_letters` | **ada** (`2026_07_25_163330`) | tambah `signature_hash`, `signed_by`, `signed_at`, `verify_code` |
| `attendance` (kajian/jamaah) | **belum** | `event_id, jamaah_id, checked_in_at, method (qr/manual)` |
| `notifications_log` | **belum** | `masjid_id, channel (wa/sms/email), template, target_count, sent_at, cost` |
| `backup_runs` | **belum** | `masjid_id, started_at, finished_at, size_bytes, verify_ok, path` |

### 3.1 Catatan desain

- **[U] Jangan menaruh `status` sebagai `enum` DB untuk alur yang akan berkembang** (permintaan dana, penyaluran, booking). Pakai `text` + `check` atau tabel transisi, karena `ALTER TYPE … ADD VALUE` di Postgres tidak bisa di-rollback dalam transaksi.
- **[U] Uang selalu `bigInteger` rupiah utuh**, tidak ada `float`/`decimal` untuk rupiah. Repo sudah benar di titik ini; pertahankan.
- **[U] Semua bukti berkas disimpan di object storage** (R2/S3), DB hanya menyimpan kunci objek + hash SHA-256. Tanpa hash, bukti transfer bisa diganti tanpa jejak.
- **[U] `client_ref` sudah ada untuk idempotensi tulis** (`2026_08_17_000000_add_client_ref_to_writes.php`). Pertahankan pola itu untuk semua tabel baru, dan tambahkan `unique (masjid_id, client_ref)`.

---

## 4. Akuntansi: apa yang kurang untuk masjid yang diaudit

### 4.1 Uji cepat terhadap model sekarang

| Pertanyaan auditor/DKM | Bisa dijawab sekarang? | Alasan |
|---|---|---|
| Berapa saldo kas per 31 Desember? | ya, tapi dari kolom `balance` | bukan dari jurnal; rawan menyimpang |
| Berapa penerimaan zakat, infaq, wakaf, dan operasional secara terpisah? | **tidak** | tidak ada entitas `funds`; `category` hanya teks bebas |
| Apakah dana zakat dipakai untuk operasional? | **tidak bisa dibuktikan** | tidak ada pembatasan dana (restricted fund) |
| Berapa total penyaluran per ashnaf? | **tidak** | belum ada `mustahik`, `disbursements`, `ashnaf` |
| Bisakah laporan dibuat tanpa menambah cerita di luar angka? | sebagian | jurnal tidak berpasangan, jadi laba/rugi tidak bisa diturunkan |
| Bisakah bukti transaksi dibuktikan tidak berubah? | **tidak** | `receipt_url` tanpa hash |

### 4.2 Yang perlu diubah, minimal

**[U] 1. Tambahkan jurnal berpasangan.** Tabel `journal_entries` (satu baris per transaksi) dan `journal_lines` (`entry_id, fund_id, account_id, debit, credit`). Aturan yang harus diuji, bukan sekadar ditulis:

- `sum(debit) = sum(credit)` per entry — constraint + tes.
- Setiap entry menyentuh minimal dua akun — tes.
- Saldo akun = `sum(debit) - sum(credit)` menurut sifat akun; **hapus** ketergantungan pada `financial_accounts.balance` sebagai sumber kebenaran, atau jadikan cache yang dihitung ulang oleh job.

**[U] 2. Pisahkan dana (`funds`).** Empat jenis minimum: `zakat`, `infaq-sedekah`, `wakaf`, `operasional` (+ `amil` bila masjid punya hak amil). Setiap jurnal wajib menunjuk satu `fund_id`. Laporan publik wajib menampilkan saldo **per dana**, bukan hanya total kas. Inilah yang membedakan aplikasi kas biasa dari aplikasi ZISWAF yang bisa dipertanggungjawabkan.

**[U] 3. Hak amil harus eksplisit.** Bila masjid mengambil hak amil (umumnya 12,5% untuk zakat — **[A] perlu konfirmasi kebijakan masjid dan rujukan BAZNAS**), jurnal harus mencatat pemindahan dari dana zakat ke dana amil, bukan mengurangi penerimaan zakat secara diam-diam.

**[U] 4. Bentuk ekspor yang diminta pihak luar.** Siapkan tiga ekspor, karena inilah yang benar-benar diminta:

| Penerima | Format | Isi minimum |
|---|---|---|
| Jamaah (laporan publik) | PDF 1 halaman + halaman detail | penerimaan per dana, penyaluran per ashnaf, saldo awal/akhir, nama penandatangan |
| BAZNAS/LAZ mitra | CSV/XLSX kolom tetap | tanggal, nomor kuitansi, muzakki (boleh disamarkan), nominal, ashnaf, bukti |
| Auditor internal/DKM | XLSX jurnal + neraca | seluruh jurnal periode, saldo per akun per dana, daftar bukti |

**[F] Repo sekarang tidak punya ketiganya dalam bentuk terstruktur.** `exportOfficialDoc.ts` menghasilkan dokumen tampilan dari `data: object[]`, bukan ekspor akuntansi bertipe.

### 4.3 PSAK 109 — batas klaim

PSAK 109 mengatur penyajian zakat/infaq/sedekah di entitas amil, bukan di masjid yang bertindak sebagai pengumpul tidak resmi. **[A] Sebagian besar masjid Indonesia bukan amil berizin** (UU 23/2011 Pasal 38), sehingga kewajiban penyajian formal PSAK 109 tidak otomatis melekat. Karena itu:

- **[U] Jangan memasarkan "sesuai PSAK 109"** sebelum model dana + penyaluran + bukti benar-benar ada dan diuji.
- **[U] Yang bisa diklaim sekarang:** "pemisahan dana dan jejak bukti", "laporan publik per dana". Itu klaim yang bisa dibuktikan dari data.

---

## 5. Keandalan tulis

### 5.1 Yang sudah benar

- **[F] Idempotensi lewat `client_ref`** pada tulis (`add_client_ref_to_writes`), sehingga kiriman ganda dari antrean offline tidak menggandakan transaksi.
- **[F] Webhook Midtrans dibungkus transaksi + `lockForUpdate()`** dan gagal-tertutup bila tanda tangan tidak valid (`app/Services/MidtransService.php`).
- **[F] Antrean offline dengan status yang diukur**, bukan diklaim (`useBackendStatus`, `ApiStatusBanner`).

### 5.2 Yang masih rapuh

| Masalah | Akibat nyata | Usulan |
|---|---|---|
| Antrean tanpa plafon | `localStorage` penuh → tulis gagal diam-diam | Plafon 500 item + peringatan saat 80%; tolak tulis baru dengan pesan jelas, jangan buang data |
| Tidak ada urutan jaminan | Transaksi B bisa terkirim sebelum A | Kirim berurutan per antrean, atau sertakan `depends_on` |
| Konflik versi tidak dideteksi | Dua pengurus mengubah baris sama; yang terakhir menang tanpa tahu | `version int` + `If-Match`; balas 409, tampilkan pilihan |
| Tidak ada outbox webhook | Midtrans terkirim saat DB sibuk → 500 → Midtrans ulang, bukan hilang, tetapi bisa beruntun | Catat event mentah lebih dulu (`webhook_events`), proses di job |
| Rekonsiliasi manual | Bendahara mencocokkan sendiri | Job harian: cocokkan `donor_records` berstatus `Verifikasi` dengan mutasi gateway; laporkan selisih |
| Tidak ada alarm saldo | Kolom `balance` menyimpang tanpa suara | Job malam menghitung ulang saldo dari jurnal; selisih > 0 → alarm |

### 5.3 Cara membuktikan, bukan mengklaim

**[U] Empat tes yang harus ada sebelum menyebut sistem "tahan gangguan":**

1. Kirim tulis yang sama 5× dengan `client_ref` identik → tepat 1 baris.
2. Putus jaringan di tengah antrean, hidupkan lagi → tidak ada yang hilang, tidak ada yang ganda.
3. Dua penulis bersamaan pada baris yang sama → satu 200, satu 409, data konsisten.
4. Matikan DB saat webhook → event tersimpan, diproses ulang, donasi tercatat satu kali.

---

## 6. Keamanan dan kepatuhan

### 6.1 Model ancaman ringkas

| Aktor | Kemampuan | Dampak terburuk | Kontrol wajib |
|---|---|---|---|
| Pengurus dengan akun sah | Menulis, menghapus, mengekspor | Manipulasi laporan sebelum rapat | Audit append-only bertanda tangan, larangan hapus (soft delete + alasan), ekspor tercatat |
| Akun bersama (bendahara & amil memakai 1 login) | Tidak ada atribusi | Tidak bisa menunjuk siapa mencatat | Larang akun bersama; sesi per orang, `recorded_by` dari token |
| Penyerang lewat CMS | Menyisipkan HTML/JS di artikel | XSS → token pengurus dicuri | Sanitasi di server, CSP ketat (sudah ada), larang `innerHTML` |
| Penyerang dengan DB milik | Mengubah baris langsung | Laporan palsu | Rantai hash audit log + pengiriman hash harian ke penyimpanan luar |
| Kebocoran token (mis. token Pages/CI) | Akses infrastruktur | Penggantian situs | Token berumur pendek, rotasi, pemisahan izin |
| Tenant lain (setelah multi-masjid) | Query tanpa scope | Data masjid lain terbaca | Tiga lapis penjaga §2.2 + tes kebocoran |

### 6.2 UU PDP 27/2022 — yang harus nyata, bukan hanya halaman kebijakan

**[F] Repo punya `PrivacyPolicyPage.tsx` dan rute `/kebijakan-privasi` 200.** Yang belum ada:

| Kewajiban | Status | Usulan minimum |
|---|---|---|
| Dasar pemrosesan tercatat | belum | kolom `consent_at`, `consent_source` pada `jamaah`, `donor_records` |
| Minimisasi data | sebagian | data jamaah jangan menyimpan NIK/KK penuh; simpan 4 digit terakhir bila perlu |
| Retensi | belum | kebijakan: bukti transfer 5 tahun, data kontak 2 tahun setelah tidak aktif, hapus otomatis via job |
| Hak subjek (akses, koreksi, hapus) | belum | satu layar "permintaan data" + prosedur 3×24 jam untuk breach |
| Pencatatan aktivitas | sebagian (`audit_logs`) | tambah aktor, IP, user agent, dan alasan untuk aksi sensitif |
| Enkripsi data sensitif | belum | `phone`, `email` dienkripsi di kolom (Laravel `encrypted` cast) + blind index untuk pencarian |
| Hak akses berjenjang | sebagian (`spatie/permission`) | tambah policy: data donatur hanya untuk bendahara/amil, bukan semua pengurus |

**[U] 2FA opsional untuk peran keuangan.** Bukan demi tren: satu akun bendahara yang dibajak cukup untuk memalsukan laporan bulanan. TOTP sudah cukup, tidak perlu SMS berbiaya.

### 6.3 Kontrol teknis yang belum ada dan murah dipasang

1. **[U] Rotasi token Sanctum** berdasarkan usia (mis. 90 hari) + pencabutan otomatis saat role berubah.
2. **[U] Pembatasan laju per pengguna**, bukan hanya per IP — saat ini `throttle:10,1` per IP; pengurus di satu WiFi masjid berbagi kuota itu.
3. **[U] Header keamanan untuk API**, bukan hanya FE (`X-Content-Type-Options`, `Cache-Control: no-store` untuk respons berisi data pribadi).
4. **[U] Log tanpa PII.** Jangan mencatat nomor HP/nominal ke `laravel.log`; repo sudah bersih di titik ini, jaga dengan tes yang memindai log.
5. **[U] Backup terenkripsi + uji restore** — command `dkm:restore-drill` sudah ada; jadwalkan di produksi dan simpan hasilnya.

---

## 7. Deployment dan biaya tiga tingkat

Kurs yang dipakai: **1 USD = Rp16.500 [A]**. Semua harga adalah kisaran publik, bukan penawaran.

### 7.1 Tingkat A — satu masjid, biaya serendah mungkin

| Komponen | Pilihan | Biaya/bulan | Catatan |
|---|---|---|---|
| FE | Cloudflare Pages gratis | Rp0 | Sudah berjalan; Git build lewat shim root |
| BE + DB | VPS 2 vCPU / 4 GB (Hetzner/DigitalOcean/Local Indonesia) | Rp80.000–170.000 | PHP-FPM + Nginx + Postgres di satu mesin |
| Akses API dari FE | Cloudflare Tunnel (`cloudflared`) | Rp0 | Menghindari biaya IP publik + sertifikat |
| Berkas bukti | Cloudflare R2 10 GB | Rp0–15.000 | Kelas gratis 10 GB; egress gratis |
| Backup | R2 + salinan mingguan ke Google Drive masjid | Rp0–15.000 | Uji restore bulanan wajib |
| **Total** | | **≈ Rp100.000–200.000** | Setara 2–3 kotak amal bulanan |

Batas tingkat ini: satu mesin, satu DB, tanpa replika. Mati berarti aplikasi mati. Untuk satu masjid, itu risiko yang dapat diterima **asalkan** backup harian dan uji restore berjalan — bukan sekadar dikonfigurasi.

### 7.2 Tingkat B — 10–50 masjid (DMI cabang, kelurahan, yayasan kecil)

| Komponen | Pilihan | Biaya/bulan |
|---|---|---|
| FE | Pages (custom domain per masjid atau satu domain + slug) | Rp0 |
| BE | VPS 4 vCPU / 8 GB + PHP-FPM, atau 2 instance kecil di belakang Cloudflare | Rp250.000–500.000 |
| DB | Postgres terkelola (Neon/Supabase/RDS kecil) 10–20 GB | Rp250.000–600.000 |
| Object storage | R2 50–100 GB | Rp15.000–30.000 |
| Monitoring | Uptime + Sentry free tier | Rp0–80.000 |
| Gateway notifikasi | WhatsApp Business API / penyedia lokal, 500 pesan | Rp50.000–200.000 |
| **Total** | | **≈ Rp600.000–1.400.000** |

Titik naik tingkat: saat 1 mesin BE tidak lagi muat satu kali deploy tanpa downtime, atau saat RTO yang diminta < 1 jam.

### 7.3 Tingkat C — 100+ masjid (yayasan besar, LAZ, DMI pusat)

| Komponen | Pilihan | Biaya/bulan |
|---|---|---|
| BE | Cloudflare Workers + Hyperdrive, atau 2–3 app server + load balancer | Rp800.000–2.500.000 |
| DB | Postgres terkelola dengan replika baca + PITR | Rp1.500.000–4.000.000 |
| Storage | R2 500 GB–1 TB | Rp80.000–170.000 |
| Observability | Sentry team + log agregator | Rp300.000–800.000 |
| Notifikasi | 5.000–20.000 pesan WA | Rp500.000–2.000.000 |
| **Total** | | **≈ Rp3.200.000–9.500.000** |

**[U] Jangan naik ke tingkat C sebelum ada bukti beban.** 100 masjid aktif dengan 30 transaksi/bulan/masjid ≈ 3.000 baris/bulan — itu tidak butuh replika baca. Yang menekan biaya di tahap ini adalah notifikasi dan penyimpanan bukti, bukan CPU.

### 7.4 Operasional minimum (berlaku di semua tingkat)

1. Backup harian + **uji restore terjadwal** (`dkm:restore-drill`), hasilnya disimpan.
2. Monitoring `/up` setiap menit; alarm ke WhatsApp pengelola, bukan email yang tidak dibaca.
3. Rotasi log dan batas ukuran disk.
4. Satu prosedur tertulis "apa yang dilakukan bila server mati", diuji sekali sebelum onboarding masjid kedua.
5. Kunci rahasia di secret manager (GitHub Secrets / Cloudflare Secrets), tidak pernah di repo.

---

## 8. Kinerja dan pengalaman lapangan

**[F] Kondisi terukur sekarang:** `index` 115,3 kB gzip, CSS 16,9 kB, beranda publik ≈166–207 kB gzip, `dist/` 1,4 MB. Belum ada pengukuran lapangan (3G lambat, Android kelas bawah) — lihat §10.

**[U] Anggaran kinerja yang bisa diuji:**

| Metrik | Ambang | Cara uji |
|---|---|---|
| Muat pertama beranda publik | ≤ 250 kB gzip, LCP ≤ 3,0 s pada 4G lambat (1,6 Mbps) | Lighthouse mobile throttled |
| Muat pertama dashboard | ≤ 350 kB gzip | idem |
| Aksi catat transaksi | umpan balik ≤ 200 ms (optimistic), tulis server ≤ 2 s | uji manual + log |
| Laporan publik | halaman jadi ≤ 2 s pada 3G | idem |
| Antrean offline | kirim otomatis < 5 s setelah online | uji putus-sambung |

**[U] Strategi teknis yang relevan untuk masjid:**

1. **Data publik di-cache di CDN dengan ETag**, bukan dirender ulang tiap kunjungan. Laporan keuangan berubah bulanan, bukan per menit.
2. **Antrean tulis disimpan di IndexedDB, bukan `localStorage`**: batas 5 MB localStorage terlalu kecil untuk riwayat antrean + bukti.
3. **Gambar bukti dikompres di perangkat sebelum diunggah** (target ≤ 300 kB). Bukti transfer 4 MB dari kamera HP adalah penyebab utama antrean macet di kuota terbatas.
4. **Mode hemat data**: muat tabel 20 baris per halaman, bukan 5 (lihat 04-ux).
5. **Prefetch rute hanya saat idle** dan hanya untuk rute yang dituju, bukan seluruh dashboard.

---

## 9. Rekomendasi berurutan

Usaha dalam hari-orang untuk satu pengembang yang sudah mengenal repo. Rasio = dampak/usaha.

| # | Rekomendasi | Dampak | Usaha | Ketergantungan | Definisi selesai |
|---|---|---|---|---|---|
| 1 | Hidupkan API produksi (VPS/tunnel, DB, backup, monitoring) | Sangat tinggi | 3–5 | Domain + akses | `/api/up` 200; antrean dashboard kosong sendiri; backup harian ada |
| 2 | Pemantauan nyata: uptime + alarm WA + error tracking | Tinggi | 1 | #1 | Alarm terbukti berbunyi saat API dimatikan sengaja |
| 3 | Uji restore terjadwal di produksi | Tinggi | 1 | #1 | Laporan drill tersimpan 3 bulan berturut |
| 4 | `funds` + jurnal berpasangan + saldo dihitung dari jurnal | Sangat tinggi | 8–12 | #1 | 4 tes §5.3 hijau; laporan publik menampilkan saldo per dana |
| 5 | `masjids` + `masjid_id` + tiga lapis penjaga + tes kebocoran | Sangat tinggi | 10–15 | #4 | Tes kebocoran lintas tenant hijau; dua masjid berjalan di satu DB |
| 6 | Plafon antrean + urutan + konflik versi | Tinggi | 4–6 | — | 4 skenario §5.3 terbukti |
| 7 | Ekspor ZIS (BAZNAS/LAZ) + kuitansi bernomor | Tinggi | 5–7 | #4 | Berkas contoh lolos pemeriksaan bendahara + 1 LAZ mitra |
| 8 | 2FA untuk peran keuangan + rotasi token | Sedang-tinggi | 3–4 | #1 | Login tanpa TOTP ditolak untuk bendahara/amil |
| 9 | Pemisahan data pribadi: enkripsi kolom + blind index | Sedang-tinggi | 3–5 | #5 | Nomor HP tidak terbaca di dump DB |
| 10 | Kinerja: IndexedDB antrean + kompres bukti + cache laporan | Sedang | 4–6 | — | Ambang §8 terukur |
| 11 | Rantai hash audit log + ekspor hash harian | Sedang | 3–4 | #1 | Mengubah satu baris log membuat rantai tidak valid |
| 12 | Multi-masjid onboarding: pendaftaran, verifikasi, template akun | Tinggi | 6–10 | #5 | Masjid baru beroperasi tanpa akses DB |
| 13 | Dukungan offline penuh untuk dashboard (baca + tulis) | Sedang | 5–8 | #6 | Dashboard berguna 1 hari tanpa internet |
| 14 | ZISWAF lengkap (mustahik, penyaluran, ashnaf, kuintansi) | Tinggi | 10–15 | #4, #7 | Satu siklus zakat tahunan selesai di sistem, bukan di Excel |

**Wajib sebelum masjid kedua onboarding:** #1, #4, #5, #6, #7, #12. Tanpa #4/#5, masjid kedua akan memaksa menulis ulang skema sambil membawa data masjid pertama.

---

## 10. Yang tidak diklaim

1. **Belum ada pengukuran lapangan.** Semua angka kinerja §8 dari artefak build, bukan dari HP pengurus di masjid dengan sinyal lemah.
2. **Belum ada uji beban.** Tidak tahu pada jumlah transaksi/pengguna berapa Postgres tunggal mulai melambat.
3. **Belum ada keputusan pemilik produk** soal: satu instalasi per masjid atau satu platform multi-masjid, dan siapa yang melakukan onboarding.
4. **Angka biaya adalah kisaran harga publik**, bukan penawaran; harga VPS/DB/gateway berubah dan kurs bergerak.
5. **Kepatuhan PSAK 109 dan UU PDP belum diaudit pihak ketiga.** Daftar di §4.3 dan §6.2 adalah rencana, bukan sertifikasi.
6. **Belum diketahui** apakah masjid sasaran memakai HP Android dengan RAM ≤ 3 GB; asumsi itu memengaruhi keputusan IndexedDB vs localStorage.
7. **Tidak ada klaim keamanan absolut.** Kontrol di §6 mengurangi risiko yang teridentifikasi; tidak menghilangkannya.


