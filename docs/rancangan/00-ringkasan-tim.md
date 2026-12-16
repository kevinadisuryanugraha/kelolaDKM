# 00 — Ringkasan Tim BMAD: KelolaDKM untuk masjid Indonesia

**Tanggal:** 16 Desember 2026
**Basis kode:** `d4fc25f` (branch `main`), FE `keloladkm/`, BE `keloladkm-api/`, live <https://keloladkm.pages.dev>
**Dokumen sumber:** `01-analisa-pasar-dan-kebutuhan.md` (Mary), `02-arsitektur-teknis.md` (Winston), `03-roadmap-produk.md` (John), `04-ux-operasional.md` (Sally). Dokumen ini merangkum, **tidak menggantikan** keempatnya.

---

## 1. Satu paragraf

KelolaDKM sudah melewati tahap "purwarupa portofolio". Frontend-nya berjalan di produksi, laporan publiknya bisa dibuka, dan sejak awal Desember status koneksi diukur, bukan diklaim. Yang belum ada bukan fitur, melainkan **tiga fondasi**: backend yang benar-benar hidup, pemisahan dana (zakat/infaq/wakaf/operasional), dan batas kepemilikan data bila masjid lain ikut memakai. Selama tiga hal itu belum ada, menambah fitur hanya menambah jarak antara tampilan dan kenyataan. Urutan yang direkomendasikan tim: **API hidup → dana terpisah + tutup buku → multi-masjid**. Semua yang lain menyusul.

---

## 2. Tiga kesimpulan yang disepakati keempat dokumen

### 2.1 Masalah utama takmir adalah tutup buku, bukan donasi

Mary menempatkan "tutup buku cepat" dan "laporan yang dipercaya" sebagai pekerjaan utama (JTBD bendahara, 01 §5). John menaruh B4 (tutup buku satu layar) dan B9 (catat < 60 detik) di fase pertama dengan skor tertinggi (03 §4). Winston menunjukkan bahwa tanpa jurnal berpasangan dan saldo per dana, tutup buku tetap tidak bisa dipertanggungjawabkan (02 §4). Sally merancang alurnya sebagai satu layar, bukan wizard (04 §2.2).

**Konsekuensi:** fitur donasi, CMS, dan agenda bukan prioritas pengembangan berikutnya. Semuanya sudah ada dan cukup.

### 2.2 Kejujuran data adalah pembeda, bukan jumlah fitur

Repo ini sudah punya `ApiStatusBanner` dan `DashboardStatusBar` yang mengukur keadaan (commit `376793b`, `a3d3b7f`). Ini aset yang jarang dimiliki aplikasi masjid lain. Tetapi aset itu rapuh: satu banner "Terhubung" yang dipasang kembali akan menghapus seluruh nilainya. Sally menuliskannya sebagai aturan desain (04 §7), John sebagai kriteria keluar fase (03 §5), Winston sebagai kebutuhan teknis (02 §5).

**Konsekuensi:** setiap rilis wajib punya pemeriksaan "apakah ada klaim status yang tidak terukur". Ini pekerjaan kecil yang harus dipertahankan selamanya.

### 2.3 Multi-masjid bukan fitur, melainkan perubahan skema

Winston menghitung: 0 dari 20 migrasi punya kolom kepemilikan; `financial_accounts.code` unik global (02 §1.3, §2.2). John memberi usaha 10–15 hari-orang untuk hal yang tampak seperti "tambah kolom" (03 §4, B12). Mary mencatat masjid kampung dan masjid raya punya kebutuhan berbeda yang tidak bisa dilayani satu alur kaku (01 §2).

**Konsekuensi:** keputusan "satu instalasi per masjid" vs "satu platform multi-masjid" harus diambil **sebelum** masjid kedua memakai sistem, bukan sesudahnya.

---

## 3. Kesenjangan terpadu (satu tabel, bukan empat)

| # | Kesenjangan | Bukti | Dokumen | Dampak bila dibiarkan | Usaha |
|---|---|---|---|---|---|
| G1 | Backend API tidak hidup (`/api/up` → `000`, NXDOMAIN) | `curl` langsung | 02 §1.2, 03 §5 | Semua tulis menumpuk di HP; sistem belum benar-benar dipakai | 3–5 hari |
| G2 | Tidak ada pemisahan dana | 20 migrasi tanpa entitas `funds` | 02 §4, 03 B2 | Zakat tercampur operasional; laporan tidak bisa dipercaya | 6 hari |
| G3 | Jurnal tidak berpasangan; saldo dari kolom `balance` | `journal.ts`, `financial_accounts.balance` | 02 §1.3, §4.2 | Neraca tidak bisa diturunkan; saldo bisa menyimpang tanpa alarm | 8 hari |
| G4 | Tidak ada batas kepemilikan data (multi-masjid) | grep `masjid_id` → 0 | 02 §2.2, 03 B12 | Masjid kedua memaksa tulis ulang skema | 10–15 hari |
| G5 | Antrean tulis tanpa plafon/urutan/konflik versi | `dataService.ts` | 02 §5.2, 03 B8 | Data bisa hilang atau ganda saat jaringan buruk | 4 hari |
| G6 | Test pakai SQLite, produksi Postgres | `phpunit.xml`, `.env.example` | 02 §1.3 | Tes hijau tidak membuktikan perilaku produksi | 2 hari |
| G7 | Tidak ada 2FA / policy data donatur | `RoleSeeder.php`, tidak ada policy PII | 02 §6, 03 B22 | Satu akun bendahara dibajak = laporan bisa dipalsukan | 3 hari |
| G8 | Ekspor ZIS (BAZNAS/LAZ) belum terstruktur | `exportOfficialDoc.ts` hanya tampilan | 02 §4.2, 03 B6 | Tidak bisa jadi UPZ / ditolak mitra | 4 hari |
| G9 | Audit log tanpa rantai hash | `AuditLog` tanpa `prev_hash` | 02 §6.1, 03 B23 | Baris log bisa diubah tanpa jejak | 3 hari |
| G10 | PWA bisa menyajikan versi lama | workbox precache 49 entri | 02 §1.3 | Angka lama terlihat sebagai angka baru | 1–2 hari |
| G11 | Belum ada pengukuran lapangan (3G, HP lambat, pengguna nyata) | Tidak ada data | 02 §10, 03 §9, 04 §10 | Semua ambang kinerja/UX hanya target | 3 hari |
| G12 | Nilai MIDTRANS belum terpasang di `.env` | `grep -c MIDTRANS` → 0 | 02 §1.2 | Donasi online tidak bisa diuji ujung-ke-ujung | 1 hari (+ kunci dari masjid) |

---

## 4. Putaran dewan: apa yang disetujui dan apa yang ditolak

### 4.1 Yang disetujui tanpa perdebatan

1. **API hidup lebih dulu, sebelum fitur apa pun.** Tidak ada dokumen yang membantah.
2. **Pemisahan dana sebelum jurnal berpasangan.** B2 mendahului B3: manfaatnya lebih cepat, dan tetap berguna walau jurnal masih sederhana (John), dan tanpa `funds` jurnal berpasangan tidak punya dimensi yang dibutuhkan laporan ZIS (Winston).
3. **Jangan menyebut "sesuai PSAK 109"/"tersertifikasi"** sampai ada model dana, penyaluran, dan bukti yang diuji (Winston 02 §4.3, John 03 §6).
4. **Kejujuran status dipertahankan sebagai aturan rilis**, bukan sekadar fitur (Sally 04 §7).
5. **Kontrol aksesibilitas terukur (kontras, target sentuh, ukuran font) masuk definisi selesai** setiap layar baru (Sally 04 §6).

### 4.2 Yang diperdebatkan

| Topik | Usulan | Bantahan | Putusan |
|---|---|---|---|
| Kapan multi-masjid dibangun | John: F2, setelah 10 masjid | Winston: skema harus disiapkan **sekarang**, walau fiturnya nanti; menambah `masjid_id` setelah ada data nyata jauh lebih mahal | **Skema dulu (kolom + scope + tes), fitur onboarding nanti.** Dua keputusan terpisah. |
| Zakat: lengkap atau bertahap | Mary: kebutuhan amil besar | Winston: tanpa `funds` + `mustahik` + `ashnaf`, modul zakat hanya kosmetik dan berisiko klaim syariah | **Bertahap, tapi jangan rilis setengah.** Modul ZIS nonaktif secara bawaan sampai §6 di 03 terpenuhi. |
| Mode luring penuh | Sally: pengguna sering tanpa sinyal | Winston: IndexedDB + resolusi konflik = 6 hari, dan konflik versi belum ada | **Tunda ke F4.** Yang wajib sekarang: antrean tidak kehilangan data, dan status jujur. |
| Harga | John: Rp25–50 rb/bulan | Tidak ada bukti mau bayar | **Hipotesis, diuji lewat E5** (03 §9). Jangan dipakai untuk proyeksi pendapatan. |
| Mobile native | — | Tidak ada yang mendukung | **Ditolak.** PWA cukup. |

### 4.3 Satu hal yang diminta Amelia (dev) tapi belum dijawab dokumen mana pun

Siapa yang menjadi **penanggung jawab data** di sisi masjid setelah serah terima, dan apa yang terjadi bila orang itu berhenti? Sally menulis prosedur serah terima (04, 03 §8), tetapi tidak ada kewajiban kontraktual. Ini harus diputuskan pemilik produk sebelum masjid kedua onboarding.

---

## 5. Keputusan yang menunggu pemilik produk

| # | Keputusan | Pilihan | Rekomendasi tim | Kenapa sekarang |
|---|---|---|---|---|
| D1 | Satu instalasi per masjid, atau satu platform multi-masjid? | (a) per instalasi, (b) multi-tenant | **(b)**, dengan skema disiapkan sekarang | Mengubah pilihan setelah ada data masjid kedua = migrasi berisiko |
| D2 | Siapa yang meng-host backend? | (a) VPS sendiri, (b) terkelola (Neon/Fly/Laravel Cloud) | **(a) untuk 1 masjid** (02 §7.1), pindah ke (b) saat >10 masjid | Biaya dan kendali; keputusan ini memblokir G1 |
| D3 | Apakah masjid akan membayar? | (a) gratis selamanya, (b) berbayar, (c) sponsor | **Uji dulu (E5)**, jangan putuskan sekarang | Menentukan apakah ini produk atau layanan sosial |
| D4 | Modul ZIS diaktifkan sekarang atau menunggu? | (a) aktif, (b) nonaktif bawaan | **(b)** | Klaim syariah yang salah lebih mahal daripada fitur yang tertunda |
| D5 | Domain produksi backend | `keloladkm.masjidnuruliman-pejaten.or.id` atau subdomain baru | Pakai yang sudah ada di `.env.example` bila DNS bisa diatur | Memblokir D2 dan G1 |

---

## 6. Urutan 14 hari ke depan (usulan, bukan komitmen)

| Hari | Pekerjaan | Selesai bila |
|---|---|---|
| 1 | Putuskan D1, D2, D5 | Tercatat di repo (ADR singkat) |
| 1–2 | Siapkan VPS + Postgres + `cloudflared` + DNS | `curl https://<host>/api/up` → 200 |
| 3 | Deploy BE, jalankan migrasi, seed peran | Login pengurus berhasil di domain produksi |
| 3 | Isi `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, URL webhook | `grep -c MIDTRANS .env` > 0; 1 transaksi uji sukses |
| 4 | Monitoring uptime + alarm WhatsApp + backup harian | Alarm terbukti berbunyi saat API sengaja dimatikan |
| 5 | Uji restore (`dkm:restore-drill`) di produksi | Laporan drill tersimpan |
| 6–9 | Skema `masjids` + `masjid_id` (nullable → backfill → not null) + `BelongsToMasjid` + policy | Tes kebocoran lintas tenant hijau (2 masjid, 2 user) |
| 10–12 | `funds` + laporan publik per dana | 3 dana tampil dengan saldo masing-masing |
| 13 | Plafon antrean + peringatan 80% | Uji 500 item: tulis baru ditolak dengan pesan jelas, data lama utuh |
| 14 | Audit rilis: klaim status, kontras, judul, `npm audit`, backup | Daftar periksa terisi; tidak ada klaim tak terukur baru |

**Yang sengaja tidak masuk 14 hari:** jurnal berpasangan, mustahik/penyaluran, qurban, ekspor BAZNAS, PWA offline penuh, 2FA. Semuanya penting, tidak semuanya urgent.

---

## 7. Indikator bahwa arah ini benar

| Waktu | Indikator | Ambang |
|---|---|---|
| 2 minggu | API produksi stabil | `/api/up` 200 ≥ 99% selama 7 hari |
| 1 bulan | Dipakai nyata, bukan demo | 1 masjid mencatat ≥ 20 transaksi nyata; antrean kosong tanpa intervensi |
| 1 bulan | Tutup buku | Bendahara menutup 1 bulan < 15 menit, tanpa bantuan |
| 2 bulan | Laporan publik dibaca | ≥ 30% jamaah aktif membuka 1×/bulan |
| 3 bulan | Bukti mau bayar | ≥ 2 dari 5 masjid menanyakan/membayar paket |
| 3 bulan | Kesalahan laporan | 0 insiden laporan salah yang dipublikasikan |
| 6 bulan | Skala | 3 masjid memakai tanpa pendampingan harian |

Bila indikator 1 bulan tidak tercapai, jangan lanjut ke multi-masjid — perbaiki dulu pemakaian di satu masjid.

---

## 8. Peringatan keamanan yang harus dikerjakan manusia, sekarang

Bagian ini ditulis lengkap dan tidak disingkat, karena menyangkut kredensial yang sudah terlanjur terekspos di riwayat percakapan:

1. **Token Cloudflare Pages** `cfat_DwMy…` (nama token: `shiny-frog-3971`) harus **dihapus sekarang** di Cloudflare → Manage Account → API Tokens. Setelah dihapus, buat token baru dan simpan hanya di GitHub Secrets dengan nama `CLOUDFLARE_API_TOKEN`.
2. **Pasangan kunci R2** `b8632d…` dan `37f002a1…` harus **di-rotate** di Cloudflare → R2 → Manage R2 API Tokens. Hapus yang lama.
3. **Kunci LLM di `~/.pi/agent/auth.json`** (deepseek, openai, zai, antigravity) terekspos di transkrip. Rotasi masing-masing di penyedia.
4. **Jangan pernah menyimpan token di repo**, termasuk di dokumen `docs/`, komentar, atau file `.env` yang di-commit. Semua rahasia lewat secret manager.
5. Setelah rotasi, verifikasi: build Pages berikutnya sukses memakai token baru, dan `wrangler whoami` menampilkan token yang benar.

Ini bukan pekerjaan opsional; token yang beredar di transkrip harus dianggap sudah bocor.

---

## 9. Yang tidak diklaim seluruh tim

1. **Belum ada satu pun masjid selain Nurul Iman yang memakai sistem ini**, dan backend-nya belum hidup. Klaim "dipakai masjid-masjid" belum boleh dibuat.
2. **Belum ada riset lapangan.** Dokumen 01 memakai pola umum dan sumber publik; angka seperti "berapa masjid di Indonesia" bergantung sumber resmi yang bisa berubah.
3. **Belum ada uji pengguna.** Ambang waktu (45 detik, 15 menit) adalah target, bukan hasil.
4. **Belum ada audit keamanan pihak ketiga**, dan tidak ada klaim "aman". Kontrol di 02 §6 mengurangi risiko yang teridentifikasi.
5. **Belum ada kepatuhan PSAK 109 / sertifikasi amil.** Semua yang menyangkut zakat masih rencana.
6. **Estimasi usaha (hari-orang) adalah perkiraan** satu pengembang yang mengenal repo, bukan penawaran.
7. **Harga dan model bisnis adalah hipotesis** yang belum diuji ke masjid mana pun.
8. **Belum diketahui** apakah pengguna sasaran memakai pembaca layar atau pembesaran sistem; bila ya, prioritas aksesibilitas berubah.

---

## 10. Cara membaca keempat dokumen

| Dokumen | Isi | Dibaca oleh |
|---|---|---|
| `01-analisa-pasar-dan-kebutuhan.md` | Segmen masjid, pemangku kepentingan, JTBD, lanskap solusi, SWOT, metrik | Pemilik produk, calon mitra, penentu arah |
| `02-arsitektur-teknis.md` | Penilaian arsitektur, skema multi-masjid, model data, akuntansi, keandalan, keamanan, biaya, kinerja | Pengembang, orang yang akan memelihara sistem |
| `03-roadmap-produk.md` | Pernyataan produk, pelanggan pertama, backlog RICE, 4 fase rilis, harga, onboarding, eksperimen, risiko | Pemilik produk, pengelola program |
| `04-ux-operasional.md` | Persona, perjalanan kunci, IA, tata letak, mikro-teks, aksesibilitas, status jujur, keadaan, metrik UX | Desainer dan pengembang UI |

Rujukan silang memakai format `02 §4.2`. Angka di dokumen ini merujuk kode pada `d4fc25f`; setelah commit besar, periksa ulang §1 dan §3 sebelum dikutip.
