# 03 — Roadmap Produk: dari aplikasi satu masjid ke alat DKM yang dipakai banyak masjid

**Penulis:** John (Product Manager, tim BMAD)
**Tanggal:** 16 Desember 2026
**Basis:** kode `keloladkm/` + `keloladkm-api/` pada `d4fc25f`, situs <https://keloladkm.pages.dev>, `docs/rancangan/01-analisa-pasar-dan-kebutuhan.md` (Mary), `02-arsitektur-teknis.md` (Winston).
**Status:** rancangan untuk diputuskan. Bukan komitmen tanggal.

---

## 1. Pernyataan produk

**KelolaDKM adalah alat operasional takmir, bukan aplikasi jamaah dan bukan marketplace donasi.**

Yang dikerjakan: mencatat uang masuk dan keluar masjid dengan bukti, menutup buku bulanan dalam hitungan menit, dan menerbitkan laporan yang bisa diperiksa jamaah tanpa perlu menjelaskan apa pun secara lisan.

Yang **tidak** dikerjakan (sengaja):

| Tidak dikerjakan | Alasan |
|---|---|
| Feed sosial, konten dakwah konsumen | Bersaing dengan Instagram/YouTube tanpa peluang menang; bukan masalah takmir |
| Marketplace donasi nasional | Butuh izin penggalangan dana, tim moderasi, dan kepercayaan publik bertahun-tahun |
| Aplikasi mobile native | PWA cukup untuk hampir semua kebutuhan; biaya dua app store tidak sepadan |
| Sistem akuntansi penuh untuk yayasan besar | Butuh kepatuhan PSAK penuh dan auditor; itu produk berbeda |
| Fitur "AI" yang tidak menyelesaikan tugas takmir | Menambah biaya tanpa mengurangi pekerjaan bendahara |

---

## 2. Pelanggan pertama

Tiga masjid percontohan, dipilih karena mewakili mayoritas, bukan karena paling mudah:

| # | Profil | Ukuran | Kenapa dipilih | Ukuran keberhasilan 30 hari |
|---|---|---|---|---|
| P1 | Masjid kampung/mushola, 1 kas, bendahara pedagang | Kas Rp5–20 jt/bulan | Kasus paling umum; menguji kesederhanaan | 20 transaksi tercatat, 1 laporan publik terbit, bendahara mandiri tanpa didampingi |
| P2 | Masjid jami kelurahan, bendahara guru/pensiunan, 2 kas (masjid + sosial) | Kas Rp30–100 jt/bulan | Menguji pemisahan dana dan persetujuan berjenjang | Tutup buku < 60 menit, saldo per dana cocok dengan rekening |
| P3 | Masjid raya/kecamatan, sekretariat aktif, ada amil ZIS | Kas > Rp150 jt/bulan | Menguji beban dan kebutuhan laporan ZIS | Laporan ZIS per ashnaf tercetak, bukti penyaluran lengkap |

**Kriteria menolak masjid calon pengguna (awal):**

- Tidak ada bendahara aktif, atau bendahara menolak memakai komputer/HP (jangan dipaksa; bantu manual dulu).
- Kas dikelola satu orang tanpa pencatatan dan pemilik menolak transparansi — risiko reputasi lebih besar dari manfaat.
- Yayasan menuntut server sendiri sebelum ada bukti pemakaian (tunda, kecuali membayar biaya isolasi).
- Ingin menggalang donasi publik berskala besar sebelum status amil jelas (lihat §6).

---

## 3. Peta masalah terurut

| # | Masalah | Bukti/frekuensi | Yang menanggung | Kalau tidak diselesaikan |
|---|---|---|---|---|
| M1 | Tutup buku bulanan lambat, sering > 1 minggu | Keluhan umum DKM; laporan sering terbit 1–2 bulan terlambat **[A]** | Bendahara, ketua | Laporan basi, kepercayaan turun, pengurus mundur |
| M2 | Kas kecil tidak tercatat | Nota warung, konsumsi rapat, honor marbot | Bendahara (sering menalangi) | Selisih kas, tuduhan, uang pribadi hilang |
| M3 | Donasi via rekening/QRIS tidak terlacak | Transfer tanpa berita, QRIS ke rekening pribadi | Amil, donatur | Donatur merasa tidak tercatat, berhenti |
| M4 | Laporan tidak pernah terbit ke jamaah | Papan pengumuman kosong | Ketua DKM | Gosip, tuduhan, sumbangan turun |
| M5 | Aset tidak jelas statusnya | Kursi, sound, tenda, AC tanpa daftar | Sekretaris | Beli ulang, sengketa |
| M6 | Jadwal imam/khatib bentrok | WA grup dan catatan terpisah | Sekretaris, imam | Jamaah kecewa, khotbah kosong |
| M7 | Data pengurus hilang saat ganti periode | Buku dan HP pribadi | Pengurus baru | Mulai dari nol tiap 3 tahun |
| M8 | Zakat terkumpul, penyaluran tidak terdokumentasi | Kuitansi hilang | Amil, mustahik | Tuduhan, masalah syariah |
| M9 | Qurban: shohibul, hewan, distribusi tercampur | Buku panitia | Panitia qurban | Sengketa distribusi, salah catat |
| M10 | Surat/berita acara dibuat ulang tiap kali | File Word di laptop pribadi | Sekretaris | Salah nomor, hilang |
| M11 | Tidak ada rekap iuran/kehadiran kegiatan | Tidak ada daftar hadir | Dakwah | Program tidak terukur |
| M12 | Laporan ke BAZNAS/LAZ disusun manual | Excel buatan sendiri | Amil | Ditolak mitra, tidak bisa jadi UPZ |
| M13 | Antrean tulis hilang saat internet mati | Antrean di perangkat | Bendahara | Data hilang, harus ulang |
| M14 | Pengurus tidak tahu data sudah tersimpan di server | Sudah diukur lewat `ApiStatusBanner` | Semua | Ragu, kembali ke Excel |
| M15 | Biaya per program tidak terlihat | Kas tunggal | Ketua | Program jalan tanpa evaluasi |
| M16 | Bukti transfer tidak bisa diverifikasi ulang | Foto di galeri HP | Bendahara | Tidak bisa menjawab pertanyaan 3 bulan kemudian |
| M17 | Semua pengurus bisa melihat data donatur | Permission ada, policy data pribadi belum | Donatur | Risiko UU PDP |
| M18 | Beban administrasi membuat calon bendahara menolak jabatan | Keluhan umum **[A]** | Seluruh DKM | Kursi kosong, kas tidak terkontrol |

**Sudah diselesaikan repo ini (jangan dibangun lagi):** M13/M14 (antrean + status terukur), M4 (laporan publik), M5 (modul inventaris `InventarisSarprasModule.tsx`), M6 (`ImamMuadzinKhatib.tsx`), M10 (`official_letters`), sebagian M1 (jurnal + ekspor) dan M15 (`budget_plans`).

---

## 4. Backlog berprioritas (RICE ringkas)

Skor = `(nilai × 10) / usaha`. Nilai 1–5 dari dampak pada tiga hal: waktu tutup buku, kepercayaan jamaah, kepatuhan. Usaha dalam hari-orang.

| ID | Fitur | Peran | Masalah | Nilai | Usaha | Skor | Fase |
|---|---|---|---|---|---|---|---|
| B1 | Hidupkan API produksi + monitoring + backup terjadwal | Infra | M14 | 5 | 4 | 12,5 | F1 |
| B2 | Pemisahan dana (zakat/infaq/wakaf/operasional) + saldo per dana | Bendahara | M8, M15 | 5 | 6 | 8,3 | F1 |
| B3 | Jurnal berpasangan + neraca per dana | Bendahara | M1 | 5 | 8 | 6,3 | F1 |
| B4 | Tutup buku bulanan satu layar (checklist, selisih, kunci periode) | Bendahara | M1 | 5 | 5 | 10,0 | F1 |
| B5 | Kuitansi bernomor + bukti ber-hash | Amil | M3, M16 | 4 | 4 | 10,0 | F1 |
| B6 | Ekspor BAZNAS/LAZ (kolom tetap) | Amil | M12 | 4 | 4 | 10,0 | F1 |
| B7 | Laporan publik per dana + periode + penandatangan | Ketua | M4 | 5 | 3 | 16,7 | F1 |
| B8 | Plafon + urutan antrean + konflik versi | Bendahara | M13 | 4 | 4 | 10,0 | F1 |
| B9 | Catat transaksi cepat (form + template, < 60 detik) | Bendahara | M18 | 5 | 3 | 16,7 | F1 |
| B10 | Daftar jamaah/KK dengan persetujuan data | Sekretaris | M7, M17 | 4 | 5 | 8,0 | F2 |
| B11 | Iuran bulanan + tagihan + pengingat WA | Bendahara | M11 | 3 | 6 | 5,0 | F2 |
| B12 | Multi-masjid (`masjids`, undangan, template akun) | Pengelola | — | 5 | 10 | 5,0 | F2 |
| B13 | Onboarding mandiri: daftar → verifikasi → siap pakai | Pengelola | — | 5 | 8 | 6,3 | F2 |
| B14 | Inventaris + dokumen legalitas (sertifikat/AIWW) | Sekretaris | M5 | 4 | 4 | 10,0 | F2 |
| B15 | Mustahik + penyaluran + ashnaf + laporan penyaluran | Amil | M8 | 5 | 8 | 6,3 | F3 |
| B16 | Qurban per musim: shohibul, hewan, distribusi | Panitia | M9 | 4 | 6 | 6,7 | F3 |
| B17 | Program & anggaran + realisasi per program | Ketua | M15 | 4 | 5 | 8,0 | F3 |
| B18 | Surat + berita acara + tanda tangan + kode verifikasi | Sekretaris | M10 | 4 | 5 | 8,0 | F3 |
| B19 | Kehadiran kajian via QR | Dakwah | M11 | 3 | 4 | 7,5 | F3 |
| B20 | Dasbor agregat DMI/yayasan (read-only) | Yayasan | — | 4 | 7 | 5,7 | F4 |
| B21 | Mode luring penuh untuk dashboard | Bendahara | M13 | 3 | 6 | 5,0 | F4 |
| B22 | 2FA untuk peran keuangan | Keamanan | M17 | 4 | 3 | 13,3 | F1 |
| B23 | Rantai hash audit log + ekspor hash harian | Keamanan | — | 3 | 3 | 10,0 | F2 |

**Penanda fase:**

- **Wajib masjid pertama (F1):** B1, B2, B4, B5, B7, B9, B22 — ini yang membuat satu masjid benar-benar bekerja.
- **Penting untuk 10 masjid (F2):** B3, B6, B8, B10, B12, B13, B14, B23.
- **Pembeda untuk 100 masjid (F3–F4):** B15, B16, B17, B18, B19, B20, B11, B21.

B3 nilainya besar tetapi usahanya juga besar; ia boleh menyusul B2 karena pemisahan dana memberi manfaat lebih cepat dan tetap berguna walau jurnal masih sederhana.

---

## 5. Rencana rilis 4 fase

### F1 — "Jujur dan bisa diperiksa" (1 masjid, 6–8 minggu)

**Tujuan:** satu masjid memakai sistem ini penuh untuk kas, dengan bukti dan laporan publik, tanpa didampingi setiap hari.

| Isi | Kriteria keluar terukur |
|---|---|
| B1 API hidup + monitoring + backup | `/api/up` 200 selama 14 hari; 14 backup harian; 1 uji restore sukses |
| B2 pemisahan dana | Laporan publik menampilkan ≥ 3 dana dengan saldo masing-masing |
| B4 tutup buku | Bendahara menutup 1 bulan < 15 menit dalam uji tercatat |
| B5 kuitansi + hash bukti | 20 kuitansi bernomor; hash bukti bisa dicek ulang |
| B7 laporan publik | 2 laporan bulanan terbit dan benar-benar diakses jamaah |
| B9 form cepat | 20 transaksi berturut-turut, rata-rata < 60 detik |
| B22 2FA bendahara | Login tanpa TOTP ditolak |

**Tidak dikerjakan di F1:** multi-masjid, iuran jamaah, qurban, penyaluran ZIS, mode luring penuh, tanda tangan digital.

**Risiko utama:** API tidak kunjung hidup karena menunggu keputusan hosting/domain. Mitigasi: jadikan pekerjaan hari pertama.

### F2 — "Bisa dipakai masjid lain" (10 masjid, 8–12 minggu)

| Isi | Kriteria keluar |
|---|---|
| B12 multi-masjid + B13 onboarding | 3 masjid onboarding tanpa akses DB; tes kebocoran lintas tenant hijau |
| B8 antrean tahan gangguan | 4 skenario gangguan terbukti (02 §5.3) |
| B10 jamaah + persetujuan | Data jamaah hanya untuk peran berwenang; ada catatan persetujuan |
| B14 inventaris + legalitas | 10 aset terdaftar dengan dokumen |
| B6 ekspor BAZNAS | Berkas contoh diterima 1 LAZ mitra |
| B23 audit hash | Mengubah 1 baris log membuat rantai tidak valid |

**Tidak dikerjakan:** penyaluran ZIS lengkap, qurban, agregasi yayasan, iuran.

**Risiko utama:** tiap masjid menuntut penyesuaian. Mitigasi: hanya nama akun, dana, dan template laporan yang bisa dikonfigurasi; sisanya satu alur untuk semua.

### F3 — "ZISWAF yang bisa dipertanggungjawabkan" (10–30 masjid, 10–14 minggu)

| Isi | Kriteria keluar |
|---|---|
| B15 mustahik + penyaluran + ashnaf | Satu siklus zakat tahunan selesai di sistem; laporan per ashnaf tercetak |
| B16 qurban per musim | Satu Idul Adha: sapi + kambing, shohibul dan distribusi tercatat |
| B17 program + anggaran | Realisasi vs anggaran per program terlihat tanpa Excel |
| B18 surat + tanda tangan | Surat bisa diverifikasi publik lewat kode |
| B19 kehadiran kajian | 1 kajian dengan ≥ 50 kehadiran tercatat |

**Risiko utama:** klaim syariah yang salah. Mitigasi: setiap fitur ZIS ditinjau satu orang yang paham fikih zakat dan satu amil berpengalaman sebelum rilis; jangan menyebut "sesuai syariah" tanpa itu.

### F4 — "Jejaring" (30+ masjid, berkelanjutan)

| Isi | Kriteria keluar |
|---|---|
| B20 dasbor agregat | Pengurus cabang melihat ringkasan 10 masjid tanpa membuka data mentah |
| B11 iuran + pengingat | 1 masjid mengumpulkan iuran rutin lewat sistem selama 3 bulan |
| B21 mode luring penuh | Dashboard berguna 1 hari tanpa internet |

**Risiko utama:** fitur yayasan mengaburkan fokus alat takmir. Mitigasi: dasbor agregat read-only; data mentah tetap milik masjid.

---

## 6. Aturan produk untuk ZISWAF

Sebelum fitur zakat dijual ke masjid lain, lima hal ini harus benar — bukan "sudah ada halamannya":

1. **Dana terpisah.** Zakat tidak boleh bercampur dengan infaq atau kas operasional. Tanpa `funds` (02 §4.2), fitur zakat hanya kosmetik.
2. **Ashnaf tercatat.** Setiap penyaluran menunjuk satu dari delapan ashnaf. Laporan yang tidak bisa memisahkan ashnaf tidak akan diterima mitra mana pun.
3. **Bukti penyaluran.** Nama mustahik boleh disamarkan, tetapi bukti terima (tanda tangan/foto) harus ada dan ber-hash.
4. **Status amil jelas.** UU 23/2011 Pasal 38: pengelolaan zakat wajib oleh amil berizin/UPZ. Aplikasi tidak boleh membuat masjid terlihat seperti amil resmi bila belum.
5. **Larangan klaim berlebih.** Jangan menulis "sesuai PSAK 109" atau "tersertifikasi BAZNAS" tanpa audit. Yang boleh diklaim: "pemisahan dana", "jejak bukti", "laporan per ashnaf".

**Kontrak minimum dengan masjid:** sebelum mengaktifkan modul ZIS, masjid menandatangani pernyataan bahwa penyaluran menjadi tanggung jawab mereka, dan bahwa aplikasi tidak menggantikan kewajiban pelaporan ke BAZNAS.

---

## 7. Model paket dan harga

| Paket | Untuk | Isi | Harga **[A]** |
|---|---|---|---|
| **Gratis** | Mushola/masjid kecil, 1 pengguna keuangan | Kas masuk/keluar, 2 laporan/bulan, laporan publik, 1 GB bukti | Rp0 |
| **Masjid Mandiri** | Masjid jami, 3–5 pengurus | Semua F1+F2, dana tak terbatas, ekspor BAZNAS, 10 GB bukti, dukungan WA | Rp25.000–50.000/bulan atau Rp250.000–500.000/tahun |
| **Yayasan/DMI** | 10+ masjid di bawah satu pengelola | Multi-masjid, dasbor agregat, template, pendampingan onboarding, 100 GB | Rp5.000–15.000/masjid/bulan (minimum 10 masjid) |

Alasan angka: biaya langsung per masjid kecil (hosting, storage), biaya terbesar adalah **pendampingan dan dukungan**. Harga harus menutup ± 30 menit bantuan/bulan per masjid.

**Kalau masjid tidak mau membayar:**

- **Sponsor:** satu donatur menanggung 12 masjid selama setahun (lazim di masjid perkotaan).
- **Dikelola DMI/kecamatan:** satu pihak membayar untuk semua masjid di wilayahnya.
- **Jasa lain:** pelatihan bendahara berbayar, pendampingan tutup buku akhir tahun, migrasi data dari Excel.

**Yang tidak dijual:** iklan, penjualan data donatur, bagi hasil donasi. Itu menghancurkan alasan masjid mempercayakan keuangannya.

---

## 8. Onboarding dan pendampingan (0–30 hari)

| Hari | Kegiatan | Bukti selesai |
|---|---|---|
| 0 | Panggilan 30 menit: profil masjid, jumlah kas, siapa saja yang akan mencatat | Formulir terisi |
| 1 | Buat akun masjid, 3 akun pengurus, TOTP untuk bendahara | 3 pengurus bisa login |
| 2 | Impor COA awal + saldo awal dari buku kas terakhir | Saldo awal cocok dengan buku |
| 3–7 | Catat 1 minggu transaksi bersama (dampingi 2× panggilan 20 menit) | ≥ 10 transaksi, 0 selisih |
| 10 | Tutup buku minggu pertama, cetak laporan | 1 laporan PDF |
| 14 | Terbitkan laporan publik pertama, minta 3 jamaah membuka | 3 konfirmasi jamaah |
| 21 | Tinjau: apa yang menyulitkan | Daftar perbaikan prioritas |
| 30 | Serah terima: bendahara mandiri, dokumen prosedur diserahkan | Bendahara menutup buku sendiri tanpa bantuan |

**Dokumen yang harus diserahkan masjid:** buku kas terakhir, daftar akun/dana yang biasa dipakai, daftar pengurus aktif, nomor rekening/QRIS resmi, dan satu orang penanggung jawab data.

**Skrip pendampingan pertama (ringkas):**

> "Bapak/Ibu, kita mulai dari yang paling sering: uang masuk hari Jumat. Saya minta Bapak/Ibu yang mengetik, saya yang menunjukkan. Kalau salah, kita perbaiki di sini, bukan nanti. Setelah 10 transaksi, aplikasi ini akan menunjukkan saldo yang harus sama dengan uang di kotak amal. Kalau tidak sama, itu informasi penting, bukan kesalahan Bapak/Ibu."

**Menangani pergantian pengurus:** sebelum periode berakhir, lakukan "serah terima digital" — ekspor penuh (jurnal + bukti + daftar aset), buat akun pengurus baru, nonaktifkan akun lama pada hari yang sama, dan simpan berita acara serah terima di sistem.

---

## 9. Rencana bukti sebelum membangun fitur besar

| # | Eksperimen | Hipotesis | Cara ukur | Ambang lulus |
|---|---|---|---|---|
| E1 | Laporan publik manual untuk 3 masjid (tanpa fitur baru) | Jamaah benar-benar membuka laporan | Hitungan kunjungan + 5 wawancara jamaah | ≥ 30% jamaah aktif membuka 1×/bulan |
| E2 | Wawancara 10 bendahara | Masalah utama adalah tutup buku, bukan donasi | Catatan terstruktur | ≥ 6/10 menyebut tutup buku sebagai beban terbesar |
| E3 | Uji form catat transaksi pada 3 bendahara (purwarupa) | < 60 detik per transaksi bisa dicapai | Stopwatch, 20 transaksi | Median < 60 detik, 0 bantuan |
| E4 | Pendampingan 1 masjid penuh 30 hari | Pendampingan 30 menit/bulan cukup | Log waktu bantuan | ≤ 90 menit total/bulan |
| E5 | Tanya 5 masjid: mau bayar Rp25–50 rb/bulan? | Masjid mau membayar untuk hemat waktu | Jawaban + transfer nyata | ≥ 2 dari 5 membayar |
| E6 | Uji ekspor BAZNAS ke 1 LAZ mitra | Format kita diterima | Umpan balik tertulis LAZ | Diterima dengan ≤ 3 perbaikan kolom |

**Aturan:** jangan membangun B12/B13 (multi-masjid) sebelum E1 dan E4 lulus. Jangan membangun B15/B16 (ZIS/qurban) sebelum E5 dan E6 lulus.

---

## 10. Risiko produk dan mitigasi

| # | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| R1 | Salah lapor keuangan masjid | Reputasi hancur, potensi masalah hukum | Mode "draf" wajib sebelum publikasi; penandatangan wajib pengurus; setiap laporan menyebut sumber data & tanggal |
| R2 | Data hilang saat ganti pengurus | Kepercayaan hilang total | Serah terima digital wajib; ekspor penuh sebelum akun lama dinonaktifkan |
| R3 | Fitur zakat salah secara syariah | Tuduhan, izin dicabut | Tinjauan ahli + amil; larangan klaim berlebih; modul ZIS nonaktif secara bawaan |
| R4 | Ketergantungan satu orang melek teknologi | Masjid berhenti saat orang itu pergi | Minimal 2 pengurus terlatih per masjid; prosedur tercetak di sekretariat |
| R5 | Server mati saat rapat/akhir tahun | Momen paling sensitif | Ekspor bulanan otomatis ke berkas lokal; mode luring baca |
| R6 | Biaya hosting membengkak sebelum ada pendapatan | Proyek berhenti | Batas paket gratis; pemantauan biaya bulanan; tingkat A dulu (02 §7) |
| R7 | Pesaing besar (aplikasi masjid berbayar) menyalip | Kehilangan momentum | Fokus pada kejujuran data dan pendampingan, bukan jumlah fitur |
| R8 | UU PDP: kebocoran data jamaah | Sanksi + kepercayaan | Minimisasi data, enkripsi kolom, hak akses ketat, prosedur breach 3×24 jam |
| R9 | Fitur bertambah, alur makin rumit | Bendahara berhenti | Aturan: fitur baru tidak boleh menambah langkah pada alur tutup buku |

---

## 11. Yang tidak diklaim

1. Angka pasar, harga pesaing, dan statistik masjid mengacu dokumen 01; angka di dokumen ini adalah **usulan**, bukan hasil riset lapangan.
2. Estimasi usaha dalam hari-orang adalah **perkiraan satu pengembang yang sudah mengenal repo**, tanpa jaminan.
3. Belum ada satu pun masjid yang benar-benar memakai sistem ini selain Nurul Iman, dan backend-nya belum hidup — klaim "sudah dipakai masjid" belum boleh dibuat.
4. Harga paket adalah hipotesis yang harus diuji lewat E5, bukan keputusan final.
5. Dokumen ini tidak menjanjikan tanggal rilis.
