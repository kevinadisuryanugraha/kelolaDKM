# 05 — Catatan Implementasi (18 Agustus 2026)

Dokumen ini mencatat apa yang **sudah** dikerjakan dari rancangan di `00`–`04`, apa yang
**belum**, dan bukti pengukurannya. Legenda tetap: **[F]** fakta terukur · **[A]** asumsi
bertanda · **[U]** usulan.

## 1. Ringkasan

| Area | Status | Bukti |
|---|---|---|
| Skema multi-masjid | Sebagian (nullable) | 3 migration baru, `php artisan migrate:fresh --seed` hijau [F] |
| Isolasi tenant lapis aplikasi | Ada + diuji | `MultiTenantIsolationTest` 7 test [F] |
| Pemisahan dana (fund) | Ada + diuji | `FundSeparationTest` 6 test [F] |
| Saldo per dana publik | Ada + diuji | `GET /api/funds/public`, `fetchPublicFunds` [F] |
| Cache dashboard per tenant | Diperbaiki | kunci cache diberi awalan `m{id}:` [F] |
| Antrean offline berplafon | Ada + diuji | `PENDING_LIMIT = 200` [F] |
| Backend produksi | Masih mati | DNS `keloladkm.masjidnuruliman-pejaten.or.id` NXDOMAIN [F] |
| Midtrans produksi | Belum | kunci & webhook belum diisi [F] |
| PostgreSQL | Belum diuji | hanya SQLite yang dijalankan [F] |

## 2. Yang berubah di database

Tiga migration, semuanya idempoten terhadap SQLite:

1. `2026_08_18_000000_create_masjids_table` — tabel `masjids` + satu baris
   `masjid-nurul-iman-pejaten`. Baris ini harus ada sebelum FK tenant bisa dipenuhi.
2. `2026_08_18_000100_add_masjid_id_to_tenant_tables` — `masjid_id` **nullable** +
   index ke 13 tabel; unique global `financial_accounts.code` diganti composite
   `(masjid_id, code)`.
3. `2026_08_18_000200_create_funds_table` — tabel `funds` + `fund_id` di
   `financial_transactions`, `donor_records`, `budget_plans`; seed `OPS`, `INFAQ`,
   `ZAKAT`, `WAKAF`.

**Kenapa nullable, bukan NOT NULL** [A]: NOT NULL memaksa semua penulis lama dan
rewrite tabel SQLite. Nilai diisi otomatis oleh hook `creating` pada trait
`BelongsToMasjid`, jadi data baru tetap terisi. Konsekuensi jujur: baris lama yang
ditulis lewat `DB::table()` sebelum trait dipasang bisa tetap `NULL` dan tidak terlihat
oleh scope. Naik ke NOT NULL harus menjadi pekerjaan tersendiri dengan audit baris
`NULL` lebih dulu.

## 3. Isolasi tenant: tiga lapis, satu lapis belum ada

| Lapis | Isi | Status |
|---|---|---|
| 1 | Global scope + auto-fill `masjid_id` (`app/Traits/BelongsToMasjid.php`) | Ada [F] |
| 2 | Pemeriksaan pemilikan pada tulis (mis. `resolveFundId()` di `FinancialTransactionController`) | Ada [F] |
| 3 | Constraint DB (FK + NOT NULL) | **Belum** — `masjid_id` masih nullable [F] |

Batas yang harus diulang di setiap diskusi: **global scope bukan keamanan.** Query
`DB::table()` dan `withoutGlobalScopes()` melewatinya. Test hanya membuktikan lapis 1
dan 2 untuk jalur yang diuji.

`User` sengaja **tanpa** global scope: autentikasi harus bisa menemukan pengguna lintas
masjid. Konsekuensinya, `masjid_id` pengguna dipakai sebagai sumber konteks tenant —
bukan header request, karena header adalah klaim yang bisa dipalsukan klien.

## 4. Pemisahan dana: aturan yang dipilih

- Saldo dana = `Masuk` disetujui − `Keluar` disetujui dari **jurnal manual saja** [F].
- Donasi di `donor_records` dilaporkan terpisah sebagai `donations_recorded`, **tidak**
  ditambahkan ke saldo. Alasannya: donasi adalah janji sampai bendahara mencatat
  setorannya. Menjumlahkan keduanya menghitung rupiah yang sama dua kali.
- Pengeluaran dari dana terbatas (`ZAKAT`, `WAKAF`) ditolak `422` kecuali pengirim
  menyertakan `restricted_expense_ack=true`. Ini keputusan agama, bukan hanya akuntansi.
- Transaksi tanpa `fund_id` masuk ke `OPS`; `fund_id` dari masjid lain ditolak `422`.

## 5. Endpoint baru

| Metode | Path | Akses | Isi |
|---|---|---|---|
| `GET` | `/api/funds` | `super_admin`, `ketua_dkm`, `wakil_ketua`, `bendahara`, `admin_keuangan` | saldo + `donations_recorded` |
| `GET` | `/api/funds/public` | publik | `funds[]` (id, code, name, kind, restricted, balance), `note`, `generated_at` |

Endpoint publik memakai whitelist kolom: tanpa nama donatur, tanpa keterangan, tanpa
nomor rekening.

## 6. Perbaikan yang ditemukan saat implementasi

1. **Kebocoran cache dashboard.** Kunci `dashboard:financial` dan `dashboard:operational`
   tidak menyertakan masjid, jadi bendahara masjid B bisa menerima total masjid A
   selama TTL. Sekarang kunci berawalan `m{masjid_id}:`.
2. **Antrean offline tanpa plafon.** Tablet yang lama offline mengisi `localStorage`
   sampai kuota habis, lalu tulisan baru gagal tanpa pesan. Sekarang dibatasi 200 dan
   penolakan memakai kalimat yang bisa ditindaklanjuti. Entri lama tidak pernah dibuang
   untuk memberi tempat entri baru.
3. **Double tap saat offline** menggandakan baris. Sekarang `client_ref` yang sama
   tidak dimasukkan dua kali ke antrean.

## 7. Bukti pengujian [F]

```
keloladkm-api   php artisan test  → 93 passed, 324 assertions
keloladkm       npm test          → 27 file, 187 test passed
keloladkm       npm run lint      → tsc --noEmit bersih
keloladkm       npm run build     → 16 dokumen HTML + sitemap
```

Test baru: `MultiTenantIsolationTest` (7), `FundSeparationTest` (6),
`offlineQueue.test.ts` (+3), `publicFunds.test.ts` (4), `publicFinancialReport.test.tsx`
(+2).

Catatan harness: satu test yang memakai dua token berbeda harus memanggil
`$this->app['auth']->forgetGuards()` di antaranya. Tanpa itu request kedua diam-diam
memakai pengguna pertama, sehingga hasil test bisa menyesatkan.

## 8. Yang **belum** dan tidak boleh diklaim

- `masjid_id` **belum** NOT NULL, FK belum menjadi pengaman terakhir.
- PostgreSQL **belum** dijalankan; seluruh verifikasi memakai SQLite.
- Belum ada jurnal berpasangan. `journal.ts` di FE hanya menyusun dua baris tampilan
  dari satu transaksi — itu presentasi, bukan double-entry.
- Belum ada modul ZIS aktif. Modul zakat tetap nonaktif sampai `mustahik`, `ashnaf`,
  dan bukti penyaluran ada.
- Tidak ada klaim "sesuai PSAK 109" atau "tersertifikasi". Status amil menurut
  UU 23/2011 Pasal 38 belum jelas bagi proyek ini.
- Backend produksi masih NXDOMAIN; halaman publik akan menampilkan keadaan
  "belum tersedia", bukan angka.
- Harga paket di `03` masih usulan, belum ada pembeli.

## 9. Urutan kerja berikutnya

1. Audit baris `masjid_id IS NULL` → backfill → baru naikkan ke NOT NULL + FK ketat.
2. Jalankan migrasi yang sama di PostgreSQL; SQLite tidak membuktikan perilaku unique
   composite, FK, dan transaksi konkuren.
3. Hidupkan VPS + PostgreSQL + cloudflared + DNS, lalu deploy ulang (lihat `00` §6).
4. Jurnal berpasangan sebelum laporan yang menyebut "neraca".
5. Modul ZIS hanya setelah `funds` + `mustahik` + `ashnaf` + bukti penyaluran lengkap.

Pertanyaan yang masih terbuka dan tidak dijawab dokumen mana pun: **siapa pemilik data
secara kontrak setelah serah terima, dan apa yang terjadi bila orang itu keluar?**
