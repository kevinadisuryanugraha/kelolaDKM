# 01 — Analisa Pasar & Kebutuhan Masjid Indonesia

**Penulis:** Mary (Business Analyst, BMAD)
**Tanggal:** 2026-08-20
**Ruang lingkup:** repo `C:/laragon/www/porto-apps/Masjid-Nurul-Iman` (read-only), situs `https://keloladkm.pages.dev`, riset web publik.
**Status:** draft untuk direview PM/Architect. Tidak ada klaim harga, pangsa pasar, atau statistik tanpa URL sumber.

## Cara membaca dokumen ini

Setiap klaim diberi label:

- **[F] Fakta** — ada bukti path/file di repo, hasil observasi langsung (curl, `nslookup`), atau sumber web dengan URL + tahun.
- **[A] Asumsi tim** — masuk akal tapi belum diverifikasi; ditulis eksplisit supaya bisa diuji.
- **[H] Hipotesis** — dugaan yang harus divalidasi riset lapangan sebelum jadi keputusan produk.

Satu koreksi terhadap konteks tugas: `composer.json` memuat `laravel/framework: ^13.8`, bukan 12 (`keloladkm-api/composer.json:10`). Ini [F] dan memengaruhi estimasi biaya upgrade, bukan kesimpulan pasar.

---

## 1. Ringkasan eksekutif

Lima temuan terpenting:

1. **Repo ini masih produk satu masjid, bukan platform.** Tidak ada `masjid_id`/tenant di model mana pun (`keloladkm-api/app/Models/*.php`), identitas masjid di-hardcode di `keloladkm/src/data/mockData.ts` dan `keloladkm/src/lib/routes.ts`. Roadmap repo sendiri menunda multi-tenant (`docs/EXECUTION-PLAN-BMAD.md:90`). [F]
2. **Backend belum hidup, jadi belum ada bukti operasional.** `https://keloladkm.pages.dev` balas HTTP 200, tetapi `keloladkm.masjidnuruliman-pejaten.or.id` masih NXDOMAIN (`nslookup`, 2026-08-20). Semua angka "sudah jalan" di repo adalah kode + tes, bukan pemakaian nyata. [F]
3. **Alur donasi online berhenti di WhatsApp.** `DonationCheckoutPage.tsx` hanya menulis record kalau `isAuthenticated`, lalu menyerahkan konfirmasi ke WA amil; `PaymentController::snapToken` juga butuh `auth:sanctum`. Artinya amil tetap merekonsiliasi manual — persis pekerjaan yang mau dihapus aplikasi. [F]
4. **Akuntansinya belum akuntansi.** Jurnal double-entry dihitung di browser (`keloladkm/src/components/dashboard/keuangan/journal.ts`), tidak disimpan; rekonsiliasi bank memakai baris demo `INITIAL_RECONCILE` (`keuangan/types.ts:35`); tabel transaksi tidak punya baris jurnal/COA relasional (`2026_07_25_163322_create_financial_transactions_table.php`). [F]
5. **ZISWAF belum compliance-ready.** `donor_records` tidak punya jenis zakat, porsi amil, atau mustahik (`2026_07_25_163326_create_donor_records_table.php`); role `amil` tidak ada di `RoleSeeder.php` (yang ada `admin_keuangan`), padahal UU 23/2011 Pasal 38 membatasi siapa yang boleh berstatus amil. [F]

Tiga peluang terbesar:

1. **Multi-masjid untuk yayasan/DMI/Takmir** — kebutuhan nyata dan belum dilayani repo; pesaing besar main di level masjid tunggal.
2. **"Kas masjid yang jujur"**: bukti angka, label sumber data, antrean offline, dan audit trail sudah jadi budaya teknis repo ini — sulit ditiru pesaing yang menjual dashboard cantik.
3. **ZISWAF compliance-first**: membantu masjid jadi UPZ legal + laporan asnaf, ceruk yang tidak disentuh aplikasi kas biasa.

---

## 2. Segmen masjid Indonesia

**Ukuran pasar [F]:** SIMAS Kemenag menampilkan 320.103 masjid dan 396.431 musala (total 716.534 rumah ibadah) pada data 2026 — <https://simas.kemenag.go.id/statistik>. Angka berubah tiap bulan dan sebagian masjid/musala belum terdaftar, jadi pakai sebagai orde besar, bukan basis proyeksi presisi. Kemenag juga menyatakan sekitar 100 ribu masjid/musala diduga belum tercatat ([inilah.com, 2025](https://mozaik.inilah.com/news/100-ribu-masjid-dan-musala-diduga-belum-tercatat-menag-dukung-satu-data-masjid-nasional)).

**Konteks digital [F]:** APJII 2025 mencatat penetrasi internet 80,66% (229,43 juta jiwa), dan BPS *Statistik Telekomunikasi Indonesia 2025* mencatat 77,63% penduduk 5+ mengakses internet, 70,75% memiliki/menguasai ponsel; angka perdesaan lebih rendah (akses 70,14%, ponsel 63,41%) — <https://survei.apjii.or.id>, <https://www.bps.go.id/id/publication/2026/08/31/49c6f2edbe4fdc176175d833/statistik-telekomunikasi-indonesia-2025.html>. Implikasi [H]: perangkat jamaah bukan hambatan utama di kota; yang jadi hambatan adalah **pengurus** (orang tua, waktu terbatas, literasi spreadsheet rendah).

### 2.1 Mushola / masjid kampung

- **Jumlah pengurus [A]:** 3–7 orang, rangkap jabatan (ketua sekaligus bendahara), sering tidak ada sekretaris aktif.
- **Kemampuan digital [A]:** satu orang bisa kirim WhatsApp dan buka Google Sheets; sisanya tidak. Tidak ada yang paham istilah "debit/kredit".
- **Perangkat [A]:** 1–2 Android mid-range; laptop pinjaman/keluarga; printer jarang; listrik dan Wi-Fi masjid tidak selalu ada.
- **Sumber dana [A]:** kotak amal Jumat, infaq harian, sumbangan perbaikan, sebagian proposal ke pemerintah/DPR.
- **Masalah utama [A/H]:** uang keluar tanpa bukti, laporan lisan di mimbar, pengurus berganti tanpa serah-terima, donatur luar kampung minta kepastian.
- **Fitur yang benar-benar dipakai [H]:** catat kas masuk/keluar, foto nota, rekap bulanan untuk dibacakan, broadcast WA. Bukan: multi-currency, budget vs realisasi, audit log, RBAC 11 role.
- **Fitur yang hanya terlihat bagus [H]:** approval berjenjang, rekonsiliasi bank, laporan PDF berkop, dashboard KPI.

### 2.2 Masjid kelurahan/kecamatan (masjid jami)

- **Pengurus [A]:** 10–25 orang dengan bidang (keuangan, sarpras, dakwah, sosial, remaja masjid).
- **Digital [A]:** bendahara biasanya bisa Excel; sekretaris bisa Word/Canva; ada operator media sosial.
- **Perangkat [A]:** laptop pengurus, proyektor/TV, sound system, jaringan internet rutin.
- **Dana [A]:** infaq Jumat (miliaran/tahun untuk masjid ramai), donasi program, sewa aula, kerja sama vendor, sebagian APBD hibah.
- **Masalah utama [F/H]:** tuntutan transparansi jamaah vs keengganan membuka rincian; laporan bulanan telat; panitia qurban dan panitia renovasi punya buku sendiri-sendiri; banyak aplikasi, data terpisah.
- **Dipakai vs terlihat bagus:** benar-benar dipakai — kas, donasi, jadwal kajian, pengumuman, inventaris. Terlihat bagus tapi jarang jalan — budget plan, audit log internal, ekspor dokumen resmi, booking ruang.

### 2.3 Masjid raya / masjid agung (provinsi/kabupaten/kota)

- **Pengurus [A]:** puluhan sampai ratusan orang, sekretariat tetap, staf honorer, sering berbadan hukum yayasan atau unit di bawah pemda.
- **Digital [F/A]:** ada staf IT/Sekretariat, akuntan, tim media; mampu bayar SaaS dan minta SLA, faktur, dan DPA.
- **Perangkat [A]:** server/kantor, TV display, CCTV, mesin QRIS, jaringan dedicated.
- **Dana [F/A]:** APBD/hibah, CSR, ZISWAF besar, sewa aset, umrah/travel, koperasi.
- **Masalah utama [F]:** tata kelola, audit publik, koordinasi banyak bidang, integrasi dengan SIMAS dan BAZNAS, pengadaan aset.
- **Dipakai vs terlihat bagus:** dipakai — laporan periodik, inventaris aset, jadwal khatib/imam, dokumen resmi, display TV. Terlihat bagus — aplikasi mobile jamaah, CRM donatur, integrasi akuntansi penuh (Zahir/Accurate).

### 2.4 Masjid kampus / kantor / instansi

- **Pengurus [A]:** 5–12 orang, usia muda, sering mahasiswa/karyawan; turnover cepat per tahun ajaran.
- **Digital [H]:** paling tinggi; mau pakai API, QRIS, Notion/Sheets, bahkan bikin sendiri.
- **Perangkat [A]:** laptop pribadi, ponsel flagship; internet kampus/kantor.
- **Dana [A]:** potong gaji/donasi karyawan, sponsor kampus, kas rektorat.
- **Masalah utama [A]:** dokumentasi hilang saat pengurus lulus/pindah; donasi kecil tapi sering; konten kajian harus cepat.
- **Dipakai vs terlihat bagus:** dipakai — jadwal sholat, kajian, donasi QRIS, rekap kas simpel. Terlihat bagus — audit log, RBAC, ekspor dokumen resmi.

### 2.5 Masjid komunitas perkotaan / masjid perumahan

- **Pengurus [A]:** 8–20 orang, profesional, waktu terbatas, rapat malam via WA.
- **Digital [A]:** tinggi, tapi tidak mau belajar aplikasi rumit; ekspektasi UX setara aplikasi bank.
- **Perangkat [A]:** smartphone pribadi; smart TV di masjid; internet stabil.
- **Dana [A]:** iuran warga, donasi perumahan, sponsor developer, sewa aula/tenant.
- **Masalah utama [H]:** transparansi iuran, penagihan rutin, jadwal imam/khatib, reservasi aula, pengumuman yang tenggelam di grup WA.
- **Dipakai vs terlihat bagus:** dipakai — pengumuman, jadwal, donasi QRIS, laporan kas ringkas. Terlihat bagus — fitur zakat kompleks, qurban, surat-menyurat.

### 2.6 Matriks segmen (ringkas)

| Segmen | Pengurus | Digital | Dana | Fitur inti yang layak dijual | Fitur yang menambah friksi |
|---|---|---|---|---|---|
| Mushola/kampung | 3–7 [A] | 1 orang | Kotak amal | Kas, foto nota, rekap WA | RBAC, approval, budget |
| Masjid jami kelurahan | 10–25 [A] | sedang | Infaq + program | Kas, donasi, kajian, inventaris | Audit log, booking |
| Masjid agung | 30+ [A] | tinggi | APBD/CSR/ZIS | Laporan periodik, aset, dokumen | — (mereka memang butuh) |
| Kampus/kantor | 5–12 [A] | tinggi | Sponsor/karyawan | Jadwal, kajian, QRIS, kas | Surat resmi, qurban |
| Perumahan kota | 8–20 [A] | tinggi | Iuran warga | Iuran, pengumuman, kas, aula | Zakat kompleks |

**Kesimpulan segmen [H]:** produk yang menang bukan yang fiturnya paling banyak, tapi yang **paling cepat menghasilkan laporan bulanan yang bisa dibacakan di mimbar** dalam <15 menit kerja bendahara.

---

## 3. Pemangku kepentingan & motif

| Peran | Motif utama | Bukti kebutuhan di repo | Yang membuat berhenti memakai |
|---|---|---|---|
| Takmir/DKM (ketua) | Reputasi, amanah, tidak mau disalahkan | Dashboard approval + audit log (`DashboardMain.tsx`, `AuditLogController.php`) | Harus login sering, dashboard kosong, tidak ada ringkasan 1 layar |
| Bendahara | Tutup buku cepat, tidak ada selisih | Kas + jurnal turunan (`keuangan/journal.ts`), `budgets` API | Rekonsiliasi demo, tidak bisa impor Excel, PDF harus print |
| Amil ZIS | Legalitas, pemisahan dana, laporan asnaf | `DonorRecordController.php` verifikasi transfer | Tidak ada jenis zakat/amil/mustahik; rasa takut melanggar UU 23/2011 |
| Imam/muadzin/khatib | Jadwal jelas, dihargai | `ImamMuadzinKhatib.tsx`, `KajianEventController.php` | Tidak ada penugasan/konfirmasi kehadiran; hanya direktori |
| Jamaah tetap | Tahu ke mana uangnya, kegiatan dekat | `PublicFinancialReport.tsx`, `PrayerTimesPage.tsx` | Angka "—" terus, laporan hanya 50 transaksi terakhir |
| Jamaah musiman (Ramadan) | Cepat, tidak ribet | Kalkulator zakat (`ZakatCalculatorPage.tsx`), checkout | Diminta login untuk bayar; konfirmasi manual WA |
| Donatur luar kota | Bukti, resi, dampak | `proof_url`, status verifikasi | Tidak dapat kuitansi otomatis; takut data pribadi disalahgunakan |
| Pengurus yayasan | Konsolidasi banyak masjid/unit | Tidak ada di repo (tidak ada tenant) | Harus buat akun terpisah per masjid |
| BAZNAS/LAZ mitra | Kepatuhan, rekonsiliasi UPZ | Tidak ada ekspor format UPZ | Data tidak bisa dicocokkan dengan sistem mereka |
| Kemenag/SIMAS | Registrasi & statistik | Tidak ada integrasi SIMAS | Input ganda |
| Auditor internal jamaah | Bukti, jejak, independensi | `viewer` role read-only + `audit-logs` | Tidak bisa akses tanpa akun; log tidak bisa diekspor |

**Pola berhenti [H]:** pengurus berhenti bukan karena fitur kurang, tapi karena (a) harus memasukkan ulang data yang sudah ada di Excel, (b) aplikasi menampilkan angka yang tidak cocok dengan buku, (c) satu orang pemegang akun keluar dari kepengurusan.

---

## 4. Lanskap solusi yang sudah ada

| Produk/jalur | Model bisnis | Kekuatan | Celah | Pelajaran untuk proyek ini | URL |
|---|---|---|---|---|---|
| MASAJID / Masajid.id | Freemium + langganan tahunan; pajak tampilan TV + website masjid | Display jadwal sholat TV jadi pintu masuk, lalu jual paket; harga publik transparan (Silver Rp767rb/th, Gold Rp897rb/th, lifetime Rp1,599jt) | Fokus display & website; kedalaman akuntansi/ZIS terbatas [A] | Bundling hardware/display lebih mudah dijual daripada ledger | <https://masaj.id/pricing> |
| eMasjid.id | Freemium "gratis" untuk manajemen masjid + website | Onboarding cepat, banyak modul dasar gratis, SEO kuat | Fitur lanjutan sering berbayar/kustom; data sulit keluar [A] | Gratis menang di adopsi, tapi monetisasi harus di fitur kepatuhan/laporan | <https://www.emasjid.id/aplikasi-manajemen-masjid> |
| iMasjid.id | SaaS modular + QRIS | QRIS terhubung layar, aset ber-QR, absensi jamaah | Bergantung internet; setup akuntansi tetap pekerjaan pengurus [A] | QRIS adalah fitur pembeda yang dicari masjid kota | <https://imasjid.id/> |
| Simajid.com | Freemium, monetisasi dari display/TV | "Rp 0 selamanya" untuk TV + jadwal; konten kajian otomatis | Minim tata kelola keuangan mendalam [A] | Video/TV adalah saluran akuisisi murah | <https://www.simajid.com/> |
| TAQMIR | SaaS website donasi + pembukuan (klaim ISAK 35, QRIS, BSI) | Menjual kepatuhan laporan + donasi online | Klaim kepatuhan perlu diaudit; biaya tidak transparan [A] | "ISAK 35" adalah kata kunci penjualan ke masjid besar | <https://taqmir.com/blog/aplikasi-pembukuan-keuangan-masjid-gratis-data-tetap-utuh> |
| KasMasjid.app / MasjidCloud | SaaS pembukuan kas murah | Fokus sempit: kas + ekspor Excel/PDF + teks WhatsApp | Bukan platform jamaah; integrasi ZIS terbatas [A] | Ekspor teks siap-tempel WA adalah fitur yang benar-benar dipakai | <https://www.kasmasjid.app/>, <https://masjidcloud.com/> |
| SIMAS Kemenag | Layanan pemerintah, gratis | Registry resmi, ID masjid, dasar bantuan & LPJ | Bukan alat operasional harian | Integrasi/ekspor SIMAS = alasan masjid mau isi data | <https://simas.kemenag.go.id/> |
| BAZNAS Digital + LAZ | Lembaga negara/amil resmi | Legalitas zakat, QRIS resmi, kuitansi | Bukan alat kas masjid; masjid jadi UPZ, bukan pengelola penuh | Kemitraan UPZ lebih realistis daripada menggantikan BAZNAS | <https://baznas.go.id/upz>, <https://donasi.baznas.go.id/qris> |
| Kitabisa | Platform crowdfunding, potongan platform (dilaporkan ~5% untuk kampanye sosial; verifikasi kontrak diperlukan) | Jangkauan donatur nasional, kampanye viral | Potongan biaya, dana tidak masuk kas harian masjid | Pakai untuk kampanye besar (renovasi), bukan infaq harian | <https://kitabisa.com> |
| QRIS merchant (bank/PJP) | MDR; BI menetapkan 0% untuk transaksi ≤ Rp100.000 per Okt 2026 (UMI ≤ Rp500.000) | Familiar bagi jamaah, langsung masuk rekening | Tidak otomatis jadi catatan kas; pencocokan manual | Integrasi QRIS harus berakhir di rekonsiliasi, bukan sekadar gambar QR | <https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx> |
| WhatsApp + Excel (status quo) | Gratis | Semua orang bisa; tidak perlu onboarding; fleksibel | Versi bercabang, file hilang, tidak ada audit trail | Kompetitor sebenarnya; produk harus mengimpor Excel & menghasilkan teks WA | Bukti praktik: `data_masjid/LPK BULANAN 2026.xlsx`, `data_masjid/LPK Mingguan 2026` [F] |

**Kesimpulan lanskap [H]:** pasar sudah ramai di lapisan "display + website + kas ringan". Yang masih tipis: (a) konsolidasi multi-masjid, (b) kepatuhan ZISWAF/UPZ yang bisa diaudit, (c) alur offline-first untuk masjid kampung.

---

## 5. Kebutuhan pengguna terurut (JTBD)

Format: **Ketika …, saya ingin …, supaya …**. Kolom status merujuk repo ini.

### Bendahara & kas

| # | Kebutuhan | Status | Bukti |
|---|---|---|---|
| B1 | Ketika uang kotak amal dihitung malam Jumat, saya ingin mencatat pemasukan dalam <2 menit dari HP, supaya tidak menumpuk | Ada (dasar) | `keuangan/CreateTransactionPanel.tsx`; `FinancialTransactionController.php` |
| B2 | Ketika saya menutup buku bulanan, saya ingin melihat saldo per akun dan selisihnya terhadap mutasi bank, supaya tidak salah lapor | Sebagian | Jurnal turunan `keuangan/journal.ts`; rekonsiliasi masih demo `keuangan/types.ts:35` |
| B3 | Ketika listrik mati/internet mati, saya ingin input tetap tersimpan dan tersinkron nanti, supaya tidak mencatat dua kali | Ada | Antrean `localStorage` di `keloladkm/src/api/dataService.ts:126`; retry `AppContext.tsx:425` |
| B4 | Ketika ada dua orang mencatat transaksi yang sama, saya ingin sistem menolak duplikat | Ada | `client_ref` unik: `2026_08_17_000000_add_client_ref_to_writes.php` |
| B5 | Ketika pengurus baru mengambil alih, saya ingin menyerahkan arsip setahun dalam satu ekspor, supaya tidak ada data hilang | Tidak ada | Belum ada ekspor paket/arsip; hanya CSV/print per dokumen |
| B6 | Ketika saya salah input, saya ingin memperbaiki dengan jejak siapa mengubah apa | Sebagian | `audit-logs` mencatat mutasi (`AuditLogController::log` dipanggil controller), tetapi transaksi tidak punya versi/reversal |
| B7 | Ketika anggaran tahunan disusun, saya ingin membandingkan realisasi vs rencana per kategori | Sebagian | `BudgetPlanController.php` punya `allocated_amount`/`used_amount`; tidak ada relasi ke transaksi |

### Amil ZIS & qurban

| # | Kebutuhan | Status | Bukti |
|---|---|---|---|
| Z1 | Ketika muzakki membayar zakat fitrah, saya ingin mencatat jenis zakat dan jumlah jiwa, supaya penyaluran bisa dihitung | Tidak ada | `donor_records` tanpa kolom jenis zakat (`2026_07_25_163326_create_donor_records_table.php`) |
| Z2 | Ketika saya menyalurkan ke mustahik, saya ingin mencatat 8 asnaf dan bukti terima, supaya laporan amanah | Tidak ada | Tidak ada model mustahik/penyaluran di `keloladkm-api/app/Models/` |
| Z3 | Ketika masjid jadi UPZ, saya ingin laporan bulanan sesuai format BAZNAS, supaya tidak kena masalah legalitas | Tidak ada | Tidak ada ekspor UPZ/BAZNAS; role `amil` juga tidak ada di `RoleSeeder.php` |
| Z4 | Ketika qurban musim haji/Idul Adha, saya ingin mengelola peserta, kelompok 1/7 sapi, kupon, dan status distribusi | Ada | `QurbanParticipantController.php`, `toggle-distributed`; `types/index.ts:130-134` |
| Z5 | Ketika donatur transfer, saya ingin verifikasi bukti dan kuitansi otomatis | Sebagian | `DonorRecordController.php` (verifikasi manual), kuitansi via teks WA (`whatsappGateway.ts`) |

### Pengurus, sekretaris, imam

| # | Kebutuhan | Status | Bukti |
|---|---|---|---|
| P1 | Ketika rapat pengurus memutuskan sesuatu, saya ingin surat resmi bernomor dan tersimpan | Ada | `OfficialLetterController.php`, `SuratDokumenModule.tsx` |
| P2 | Ketika jadwal imam/khatib Jumat disusun, saya ingin menugaskan dan mengingatkan, supaya tidak kosong | Sebagian | Direktori `ImamMuadzinKhatib.tsx`; tidak ada penugasan/konfirmasi |
| P3 | Ketika pengumuman penting, saya ingin mengirim ke jamaah tanpa menyalin manual satu-satu | Tidak ada | `BroadcastNotificationModule.tsx` hanya membuka `wa.me` (deep link), tanpa API/push |
| P4 | Ketika pengurus berganti, saya ingin menonaktifkan akses lama seketika | Ada | RBAC Spatie (`RoleSeeder.php`), sesi HttpOnly (`api/client.ts`) |
| P5 | Ketika aset masjid dipinjam/dipindah, saya ingin tahu lokasi dan kondisi terakhir | Sebagian | `InventoryItemController.php`, QR di `InventarisSarprasModule.tsx`; tidak ada riwayat mutasi/penyusutan |

### Jamaah & donatur

| # | Kebutuhan | Status | Bukti |
|---|---|---|---|
| J1 | Ketika saya mau sholat, saya ingin jadwal akurat untuk lokasi masjid ini | Ada | `utils/prayerTimes.ts` (astronomi + konvensi Kemenag), `PrayerTimesPage.tsx` |
| J2 | Ketika saya mau berdonasi, saya ingin selesai tanpa membuat akun | Tidak ada | `DonationCheckoutPage.tsx:93` hanya menulis jika login; `PaymentController.php` butuh `auth:sanctum` |
| J3 | Ketika saya donasi, saya ingin tahu uang saya masuk dan dipakai untuk apa | Sebagian | `publicIndex` hanya 50 transaksi `Approved` terakhir (`FinancialTransactionController.php:90-101`) |
| J4 | Ketika saya ingin mengecek laporan, saya ingin filter periode dan unduhan resmi | Tidak ada | `PublicFinancialReport.tsx` tanpa filter periode; "PDF" = `window.print` (`exportOfficialDoc.ts:25`) |
| J5 | Ketika saya ingin berzakat, saya ingin hitungan nisab yang bisa dipercaya dan diperbarui | Sebagian | `ZakatCalculatorPage.tsx` mengunci harga emas Rp1.350.000/g, beras Rp15.000/kg, fidyah Rp45.000/hari (hardcode) |
| J6 | Ketika saya mendaftar kajian, saya ingin pengingat dan lokasi | Sebagian | `KajianSchedulePage.tsx` + `KajianEventController.php`; tanpa pendaftaran/pengingat |

**Total 22 kebutuhan [F]:** 8 ada, 7 sebagian, 7 tidak ada. Yang tidak ada hampir semuanya berpusat pada **uang masuk dari luar** dan **kepatuhan ZIS**.

---

## 6. Kesenjangan repo ini terhadap kebutuhan umum

| Kebutuhan umum | Status | Bukti | Dampak kalau dibiarkan |
|---|---|---|---|
| Multi-masjid / yayasan | Tidak ada | Tidak ada `masjid_id` di `app/Models/*`; identitas hardcode `data/mockData.ts` | Tidak bisa dijual ke DMI/yayasan; tiap masjid harus deploy sendiri |
| Donasi tanpa akun + kuitansi otomatis | Tidak ada | `DonationCheckoutPage.tsx:93`, `PaymentController.php` | Konversi donasi hilang; amil tetap kerja manual |
| Pencatatan zakat per jenis & asnaf | Tidak ada | Migrasi `donor_records` | Tidak layak disebut aplikasi zakat; risiko kepatuhan |
| Peran amil & pemisahan dana ZIS | Tidak ada | `RoleSeeder.php` (11 role, tanpa `amil`); tidak ada akun dana terpisah | Dana zakat tercampur kas operasional |
| Rekonsiliasi bank nyata | Tidak ada (demo) | `keuangan/types.ts:35` `INITIAL_RECONCILE` | Klaim "rekonsiliasi" menyesatkan pengurus |
| Laporan publik lengkap & periodik | Sebagian | `publicIndex` limit 50, tanpa filter tanggal | Jamaah tidak bisa audit setahun |
| Ekspor PDF server-side & arsip | Tidak ada | `exportOfficialDoc.ts` pakai `window.open` + print | Dokumen tidak sah untuk dikirim digital; tidak ada arsip |
| Integrasi SIMAS/BAZNAS | Tidak ada | Tidak ada adapter di `app/Services/` | Input ganda, masjid malas |
| Impor Excel/CSV buku lama | Tidak ada | Tidak ada endpoint impor di `routes/api.php` | Migrasi dari status quo gagal di hari pertama |
| Notifikasi/push/WA API | Tidak ada | `BroadcastNotificationModule.tsx` hanya deep link | Pengumuman tetap manual, satu per satu |
| Database jamaah & iuran rutin | Tidak ada | Model hanya `User`, bukan jamaah; tidak ada iuran | Kehilangan ceruk masjid perumahan |
| Idempotensi & audit (kekuatan repo) | Ada | `client_ref`, `audit-logs`, `ApiStatusBanner.tsx` | Justru ini aset pembeda — jangan dilepas saat menambah fitur |
| UU PDP: dasar pemrosesan, retensi, breach | Sebagian | `PrivacyPolicyPage.tsx` menjelaskan hak & retensi; tidak ada mekanisme permintaan/hapus otomatis, tidak ada prosedur breach 3×24 jam | Risiko administratif hingga 2% pendapatan tahunan (UU 27/2022) |

---

## 7. Analisa kompetitif dan posisi

### 7.1 SWOT ringkas

| | |
|---|---|
| **Strengths** | Kejujuran data (label sumber, `—` saat kosong: `PublicFinancialReport.tsx:57`), offline queue, idempotensi, RBAC 11 role, audit trail, SEO/prerender 16 dokumen, PWA, biaya infrastruktur rendah (Cloudflare Pages + Laravel) |
| **Weaknesses** | Satu masjid, backend mati, alur donasi berakhir di WA, tidak ada zakat/mustahik, rekonsiliasi demo, PDF = print, tidak ada impor Excel, tidak ada tim dukungan |
| **Opportunities** | Multi-masjid untuk yayasan/DMI; kepatuhan UPZ; pasar masjid kota yang sudah paham QRIS; konsolidasi laporan antar-masjid; kemitraan koperasi/BMT |
| **Threats** | Pemain gratis (eMasjid, Simajid) menekan harga; SIMAS/BAZNAS bisa meluncurkan fitur serupa; kepercayaan jamaah hancur kalau angka salah; UU PDP; pengurus berganti dan berhenti |

### 7.2 Tiga positioning yang mungkin

**A. "Aplikasi kas masjid yang jujur"**
- Janji: setiap angka punya sumber, tidak ada data karangan, laporan bisa dibaca jamaah tanpa login.
- Kekuatan: sudah jadi DNA repo (`demoMode.ts` menolak mock di produksi, `ApiStatusBanner.tsx` mengukur status). [F]
- Kelemahan: sulit dijual — "jujur" bukan fitur yang dicari di Google; butuh bukti sosial (masjid referensi) yang belum ada.

**B. "ZISWAF compliance-first"**
- Janji: masjid jadi UPZ rapi — pemisahan dana, mustahik, laporan amil, siap audit BAZNAS.
- Kekuatan: ceruk mahal dan berulang; regulasi menaikkan hambatan masuk (UU 23/2011 Pasal 38); pesaing kas masjid tidak menyentuh. [F]
- Kelemahan: butuh keahlian fikih/regulasi, siklus penjualan panjang (keputusan takmir + BAZNAS), dan tanggung jawab bila salah.

**C. "Multi-masjid untuk yayasan/DMI/Takmir"**
- Janji: satu akun mengelola 5–200 masjid, laporan konsolidasi, peran per-masjid, tanpa deployment terpisah.
- Kekuatan: repo sekarang justru terhalang di sini; memaksa arsitektur tenant dari awal lebih murah daripada retrofit nanti.
- Kelemahan: menjauh dari pengguna pertama (Nurul Iman); menambah kompleksitas sebelum ada satu masjid pun yang benar-benar memakai.

**Rekomendasi [H]:** **B sebagai inti, C sebagai arsitektur, A sebagai nada komunikasi.** Urutan: pakai Nurul Iman sebagai desain mitra (design partner) → kunci alur zakat/UPZ + donasi tanpa akun → baru buka tenant kedua. Alasan: B punya kemauan bayar dan pembeda; C murah dilakukan sekarang (tambah `masjid_id`) tapi mahal dilakukan tahun depan; A menjaga kepercayaan yang sudah jadi modal teknis repo.

Yang paling bisa dibela [H]: **jejak audit + pemisahan dana ZIS yang bisa diaudit**. Pesaing bisa meniru dashboard dalam sebulan; meniru model data yang benar (dana ter-earmark, jurnal tersimpan, log mutasi) butuh migrasi dan budaya engineering.

---

## 8. Risiko pasar & operasional

| # | Risiko | Kemungkinan | Dampak | Mitigasi konkret |
|---|---|---|---|---|
| R1 | Pengurus berganti tiap 2–3 tahun, akun lama hilang | Tinggi [A] | Data mati, masjid berhenti | Serah-terima satu tombol (ekspor arsip + transfer kepemilikan), bukan hapus akun |
| R2 | Data lama tidak diserahkan (bendahara lama menahan file) | Tinggi [A] | Migrasi gagal, produk disalahkan | Impor Excel/CSV + mode "baca saja" untuk arsip lama; kontrak serah-terima di panduan |
| R3 | Keengganan transparansi (pengurus takut rincian dibuka) | Tinggi [H] | Fitur laporan publik tidak dipakai | Tingkat transparansi berjenjang: ringkas publik vs rincian internal |
| R4 | Ketergantungan satu orang melek teknologi | Tinggi [A] | Aplikasi mati saat orang itu pergi | Onboarding 2 orang per masjid, mode "cetak teks WA" agar tetap jalan tanpa login |
| R5 | Internet masjid tidak stabil | Sedang [F] | Input gagal, data ganda | Sudah dimitigasi: antrean offline + `client_ref` (`dataService.ts:126`, migrasi idempotensi) — pertahankan |
| R6 | Biaya hosting/DB membengkak seiring tenant | Sedang [A] | Margin habis | Postgres shared + object storage; kuota per masjid; arsip dingin setelah 24 bulan |
| R7 | Kepercayaan jamaah rusak karena satu angka salah | Rendah–sedang [H] | Churn tak bisa dipulihkan | Label sumber data, status verifikasi, tombol "laporkan selisih", audit log tampil ke pengurus |
| R8 | Kepatuhan UU PDP 27/2022 (Pasal 20–21, 46) | Sedang [F] | Sanksi administratif hingga 2% pendapatan tahunan; reputasi | Dasar pemrosesan tertulis, retensi eksplisit, prosedur breach 3×24 jam, DPA dengan vendor (Midtrans) |
| R9 | Legalitas ZIS (UU 23/2011 Pasal 38; amil wajib izin BAZNAS/LAZ) | Sedang [F] | Aplikasi dianggap memfasilitasi amil ilegal | Jangan klaim "amil resmi"; posisikan sebagai alat pencatatan; sertakan alur pendaftaran UPZ |
| R10 | Pesaing gratis menekan harga | Tinggi [F] | Monetisasi gagal | Jangan jual "aplikasi kas"; jual kepatuhan, konsolidasi, dan dukungan |
| R11 | Ketergantungan pada Midtrans (biaya, kebijakan, rekonsiliasi) | Sedang [A] | Donasi gagal saat gangguan | Dukung transfer manual + QRIS statis sebagai fallback; jangan satu gateway |
| R12 | Beban dukungan (WA pengurus) membunuh tim kecil | Tinggi [H] | Biaya layanan naik | Jam dukungan jelas, basis pengetahuan, komunitas antar-pengurus |

Catatan PDP: repo sudah menyediakan halaman kebijakan privasi yang menyebut hak akses/koreksi/hapus dan retensi (`PrivacyPolicyPage.tsx`), tetapi **belum ada mekanisme teknis** untuk memenuhi permintaan itu dalam 14 hari kerja seperti yang dijanjikan. Itu utang kepatuhan, bukan sekadar fitur. [F]

---

## 9. Metrik keberhasilan yang bisa diukur

Target di bawah adalah **[H] hipotesis**, bukan janji. Definisi metrik dibuat agar bisa dihitung dari data yang benar-benar mungkin dikumpulkan (log API, audit log, tabel `donor_records`, tabel `financial_transactions`).

| Horizon | Metrik | Definisi | Sumber data | Target [H] |
|---|---|---|---|---|
| 3 bulan | Masjid aktif (pilot) | Masjid dengan ≥10 transaksi kas dan ≥1 laporan bulanan terbit | `financial_transactions`, `audit_logs` | 1 (Nurul Iman) + 2 design partner |
| 3 bulan | Backend hidup & dipakai | `/up` 200 dari domain produksi; ≥1 donasi diverifikasi lewat aplikasi | Log nginx/Laravel, `donor_records.status` | 100% (saat ini 0 — NXDOMAIN) |
| 3 bulan | Waktu catat transaksi | Median waktu dari buka form ke tersimpan | Instrumentasi frontend (event) | < 60 detik |
| 6 bulan | Laporan publik rutin | Masjid yang menerbitkan laporan ≥1×/bulan | `financial_transactions.status='Approved'` per bulan; log akses `/laporan-kas` | ≥70% masjid aktif |
| 6 bulan | Waktu tutup buku | Jam kerja bendahara dari akhir bulan sampai laporan disetujui | Audit log (waktu entri terakhir → approval) | ≤3 hari kerja |
| 6 bulan | Retensi pengurus | % masjid yang masih aktif 90 hari setelah serah-terima | Log kepemilikan akun | ≥60% |
| 6 bulan | Donasi tanpa akun | % donasi yang tercatat tanpa pembuatan akun baru | `donor_records` vs jumlah `users` baru | ≥50% |
| 12 bulan | Masjid berbayar | Jumlah masjid dengan langganan aktif | Billing | 20–50 [A] |
| 12 bulan | Kepatuhan ZIS | % masjid dengan dana ZIS terpisah + mustahik tercatat | Skema dana/penyaluran | ≥50% dari masjid berbayar |
| 12 bulan | Kepercayaan | % laporan publik tanpa "laporkan selisih" dalam 30 hari | Tabel tiket/selisih | ≥95% |

Cara mengukur tanpa menambah tool mahal [H]: (1) tabel `events` ringan di Postgres untuk aksi kunci; (2) query SQL bulanan ke `audit_logs`; (3) satu dashboard internal sederhana; (4) wawancara 15 menit dengan bendahara tiap kuartal untuk metrik yang tidak bisa diukur otomatis (waktu tutup buku, alasan berhenti).

---

## 10. Yang tidak diklaim

Dokumen ini **tidak** membuktikan:

1. **Jumlah pengguna/pangsa pasar aplikasi masjid mana pun.** Tidak ada data DAU/MAU/pendapatan publik dari MASAJID, eMasjid, iMasjid, Simajid, TAQMIR, KasMasjid, atau MasjidCloud. Semua penilaian kekuatan/celah mereka adalah [A]/[H] dari materi pemasaran, bukan audit produk.
2. **Harga dan potongan platform.** Harga MASAJID diambil dari halaman publik (2026) dan bisa berubah; potongan Kitabisa (~5%) adalah laporan sekunder yang perlu diverifikasi kontrak. MDR QRIS mengacu aturan BI yang berlaku Okt 2026 — cek ulang sebelum menjual janji biaya.
3. **Kebutuhan riil pengurus.** Belum ada wawancara lapangan. Segmen, jumlah pengurus, dan "fitur yang benar-benar dipakai" adalah [A]/[H].
4. **Klaim kepatuhan syariah/akuntansi.** Repo tidak diaudit akuntan publik; jurnal double-entry dihitung di klien dan tidak disimpan. Jangan sebut "sesuai ISAK 35" sebelum ada opini/uji.
5. **Kesiapan produksi.** Backend NXDOMAIN, `DEFAULT_ADMIN_PASSWORD` wajib di produksi (`RoleSeeder.php`), dan tidak ada bukti beban/uptime.
6. **Legalitas ZIS.** Tidak ada bukti masjid mitra berstatus UPZ resmi; UU 23/2011 Pasal 38 tetap berlaku dan aplikasi tidak menggantikan izin BAZNAS.
7. **Kepatuhan PDP penuh.** Kebijakan privasi ada, tetapi mekanisme permintaan subjek data, pencatatan dasar pemrosesan, dan prosedur breach 3×24 jam belum diimplementasikan.
8. **Nilai ekonomi untuk masjid.** Belum ada studi sebelum/sesudah (waktu tutup buku, donasi naik/turun).

**Riset lapangan minimum sebelum investasi besar [H]:** 8–12 wawancara (2 masjid per segmen), 1 uji impor Excel nyata dari `data_masjid/LPK BULANAN 2026.xlsx`, dan 1 pilot donasi QRIS end-to-end bersama amil.
