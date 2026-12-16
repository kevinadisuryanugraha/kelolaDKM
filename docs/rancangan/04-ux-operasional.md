# 04 — UX Operasional: antarmuka yang dipakai orang lelah, di HP, sambil berdiri

**Penulis:** Sally (UX Designer, tim BMAD)
**Tanggal:** 16 Desember 2026
**Basis:** `keloladkm/src` pada `d4fc25f`, build `dist/`, situs <https://keloladkm.pages.dev>, tes `a11y-headings.test.tsx` + `contrast.test.ts`, `docs/rancangan/02-arsitektur-teknis.md`.
**Asumsi desain [A]:** bendahara memakai HP Android kelas menengah, sinyal tidak stabil, sering mencatat sambil berdiri setelah selesai shalat, tidak sempat membaca.

Dokumen ini soal **alur dan keputusan desain**, bukan soal selera visual. Yang bisa diukur ditulis sebagai ambang.

---

## 1. Siapa yang memakai, dan dalam kondisi apa

| Peran | Usia | Perangkat | Waktu & tempat | Energi | Yang paling ditakuti |
|---|---|---|---|---|---|
| Bendahara (Pak Yanto) | 45–65 | Android 1–3 tahun, layar 6", kuota terbatas | Setelah shalat, malam di rumah, kadang di serambi | Lelah, kadang terburu | "Salah input lalu saldo tidak cocok" |
| Amil ZIS (Bu Sri) | 35–55 | Android, sering pakai dua akun | Hari penerimaan zakat, musim qurban | Sibuk, banyak orang menunggu | "Lupa mencatat satu donatur" |
| Sekretaris (Mas Dimas) | 25–40 | Laptop + HP | Malam, sekretariat | Bisa fokus | "Surat salah nomor, file hilang" |
| Ketua DKM (Pak Hartono) | 50–70 | HP, kadang minta dicetak | Rapat bulanan | Ingin ringkas | "Ditanya jamaah, tidak bisa jawab" |
| Jamaah/donatur | 20–70 | HP apa saja | Kapan saja, sambil lalu | Sangat sedikit | "Tidak tahu uang saya ke mana" |

**Konsekuensi langsung:**

1. **Ukuran sentuh minimum 44×44 px**, font isi minimum 16 px, kontras ≥ 4,5:1 (7:1 untuk teks kecil di laporan). Tidak boleh negosiasi.
2. **Satu tugas = satu layar utama.** Tidak ada wizard 4 langkah untuk mencatat Rp50.000.
3. **Angka besar, label kecil.** Saldo adalah raja; label hanya keterangan.
4. **Tidak ada istilah akuntansi di jalur utama.** "Masuk"/"Keluar", bukan "debit"/"kredit". Neraca tetap ada, tapi di menu laporan, bukan di form.
5. **Mode satu tangan.** Aksi utama di sepertiga bawah layar, karena itu jangkauan jempol.

---

## 2. Perjalanan pengguna yang menentukan segalanya

### 2.1 Bendahara mencatat uang masuk di serambi (30–60 detik)

| Langkah | Yang terjadi di layar | Keputusan desain | Kegagalan yang harus ditangani |
|---|---|---|---|
| 1 | Buka aplikasi → langsung "Catat" besar | Jangan taruh di balik menu | PWA belum siap → tampilkan kerangka, bukan layar putih |
| 2 | Pilih **Masuk** (tombol dominan) | Hanya 2 pilihan; warna beda, ikon beda | Salah tekan → mudah dibatalkan |
| 3 | Isi nominal dengan papan angka besar | Papan angka sendiri, bukan keyboard sistem | Koma/titik ribuan → format otomatis Rp |
| 4 | Pilih kategori (chip yang sering dipakai di atas) | 5 chip teratas dari riwayat, sisanya "lainnya" | Kategori tidak ada → bisa menambah tanpa keluar form |
| 5 | Lampirkan bukti (opsional) | Kamera langsung, kompres < 300 kB | Sinyal mati → simpan lokal, tandai "menunggu" |
| 6 | Simpan → status jelas: "Tersimpan di perangkat" vs "Tersimpan di server" | Ukuran kejujuran, lihat §7 | Tulis gagal → jangan hilangkan data |

**Ambang:** median < 45 detik, p90 < 90 detik, 0 dari 20 percobaan butuh bantuan.

### 2.2 Bendahara menutup buku bulanan (target < 15 menit)

| Langkah | Layar | Keputusan desain |
|---|---|---|
| 1 | "Tutup buku November" sebagai satu tombol di beranda | Bukan menu → wizard 6 langkah |
| 2 | Checklist otomatis muncul: transaksi tanpa bukti, donasi belum diverifikasi, saldo akun menyimpang | Setiap baris punya tombol "selesaikan" langsung ke baris bermasalah |
| 3 | Ringkasan: saldo awal, masuk, keluar, saldo akhir **per dana** | Semua angka dalam satu layar, tanpa scroll horizontal |
| 4 | Konfirmasi + isi nama penandatangan | Dua kolom, bukan tanda tangan gambar |
| 5 | Kunci periode → tampilan berubah jadi "terkunci", ada tombol "buka kunci (perlu persetujuan)" | Perubahan setelah kunci harus punya jejak |

**Aturan:** jangan pernah menampilkan "berhasil" sebelum server menjawab. Kalau masih antre, tulis "tertunda — akan dikirim otomatis".

### 2.3 Jamaah membuka laporan (target: paham dalam 20 detik)

| Langkah | Yang dilihat |
|---|---|
| 1 | Judul: "Laporan Kas Masjid Nurul Iman — November 2026" |
| 2 | Tiga angka besar: **Saldo awal**, **Total masuk**, **Total keluar**, lalu **Saldo akhir** |
| 3 | Baris dana: Operasional / Infaq / Zakat / Wakaf dengan saldo masing-masing |
| 4 | "Uang masuk dari mana" (top 5 kategori) dan "Uang dipakai untuk apa" (top 5) |
| 5 | Daftar transaksi, 20 per halaman, dengan bukti bila ada |
| 6 | Nama penandatangan + tanggal + kalimat: "Data berasal dari catatan bendahara, tidak diaudit pihak ketiga." |

**Larangan:** jangan menampilkan grafik sebelum angka. Jamaah ingin tahu saldo, bukan tren. Grafik hanya alat bantu setelah angka terbaca.

---

## 3. Arsitektur informasi

```
Publik (tanpa login)
├── Beranda                 profil, jadwal, pengumuman, ringkasan kas
├── Jadwal Shalat           hari ini + bulan
├── Kajian & Agenda         daftar + detail
├── Berita                  daftar + detail
├── Laporan Kas             per periode, per dana
├── Donasi / Zakat          niat, nominal, pembayaran, kuitansi
├── Profil                  pengurus, struktur, sejarah
├── Unduh                   dokumen, formulir
└── FAQ & Kontak            pertanyaan umum, WhatsApp

Dashboard (login, per peran)
├── Ringkas                 saldo per dana, antrean, tugas menunggu
├── Catat                   masuk / keluar (aksi terbesar)
├── Keuangan                transaksi, akun, anggaran, tutup buku
├── Donasi & ZIS            donatur, verifikasi, penyaluran (peran amil)
├── Inventaris              aset, kondisi, legalitas
├── Agenda                  jadwal, imam/khatib, kehadiran
├── Surat & Dokumen         nomor, arsip, verifikasi
├── Website                 artikel, pengumuman, galeri
├── Pengguna & Peran        undangan, izin (peran pengelola)
└── Audit & Status          log aktivitas, status API, backup
```

**Aturan penamaan menu:** kata kerja untuk aksi ("Catat"), kata benda untuk tempat ("Keuangan"). Jangan campur.

---

## 4. Tata letak layar kunci

### 4.1 Beranda dashboard (HP)

| Zona | Isi | Kenapa |
|---|---|---|
| Atas (10% tinggi) | Nama masjid + status koneksi kecil ("Tersambung" / "Antre 3") | Pengurus harus tahu kebenaran data tanpa mencari |
| Tengah (30%) | **Saldo** per dana dalam kartu besar, angka 28–32 px | Pertanyaan nomor satu setiap hari |
| Bawah-tengah (25%) | "Tugas menunggu": donasi belum diverifikasi, transaksi tanpa bukti, backup gagal | Mengubah aplikasi dari pasif jadi menuntun |
| Bawah (25%, dalam jangkauan jempol) | 2 tombol besar: **Catat Masuk** / **Catat Keluar** | Aksi utama, satu tangan |
| Navigasi | 5 tab maksimum: Ringkas, Catat, Keuangan, Donasi, Lainnya | Lebih dari 5 = tidak ditemukan |

### 4.2 Form catat transaksi

| Elemen | Aturan |
|---|---|
| Judul | "Catat uang masuk" — kata kerja + arah, bukan "Transaksi baru" |
| Nominal | Paling atas, fokus otomatis, papan angka kustom, format Rp langsung |
| Tanggal | Default hari ini, ubah lewat tanggal besar, bukan input teks |
| Kategori | Chip, 5 tersering di depan |
| Dana | Wajib bila masjid punya > 1 dana; default dari kategori terakhir |
| Keterangan | Opsional, tapi kalau kosong tampilkan saran dari riwayat ("infaq Jumat") |
| Bukti | Kamera + galeri, dengan pratinjau dan tombol hapus |
| Simpan | Tombol penuh lebar di bawah; nonaktif sampai nominal valid |
| Batal | Selalu ada, tanpa konfirmasi bila belum ada isian |

**Anti-pola yang dilarang di form ini:** modal bertumpuk, dropdown 30 pilihan untuk kategori, input teks bebas untuk dana, validasi yang baru muncul setelah simpan, dan konfirmasi "Yakin?" untuk aksi yang bisa dibatalkan.

### 4.3 Laporan publik

- Angka utama minimal 32 px, kontras ≥ 7:1, tabular-nums agar digit rata.
- Tabel transaksi: 20 baris/halaman di HP, 50 di desktop; tombol "tampilkan 50 lagi", bukan nomor halaman kecil.
- Jangan pakai scroll horizontal untuk tabel; ubah jadi daftar kartu di layar < 640 px.
- Setiap nomor uang memakai titik ribuan Indonesia: `Rp1.250.000`, bukan `Rp1,250,000`.
- Cetak: satu halaman A4 untuk ringkasan, satu halaman lampiran transaksi, ada ruang tanda tangan.

---

## 5. Bahasa dan mikro-teks

| Konteks | Jangan | Pakai |
|---|---|---|
| Tombol simpan | "Submit", "Simpan Data" | "Simpan" |
| Sukses | "Operasi berhasil" | "Tercatat. Saldo kas sekarang Rp12.450.000" |
| Antre | "Sinkronisasi tertunda" | "Belum terkirim ke server. Akan dikirim otomatis saat internet tersedia." |
| Gagal | "Error 500" | "Server masjid tidak menjawab. Data tersimpan di HP Bapak/Ibu, jangan hapus aplikasi." |
| Kosong | "Tidak ada data" | "Belum ada transaksi bulan ini. Catat yang pertama." |
| Izin | "Akses ditolak" | "Hanya bendahara yang bisa melihat data donatur." |
| Konfirmasi hapus | "Apakah Anda yakin?" | "Hapus transaksi Rp150.000 tanggal 4 Nov? Data hilang permanen. Ketik ULANG untuk konfirmasi." |
| Istilah | "debit/kredit", "jurnal", "neraca" | "uang masuk", "uang keluar", "rekap" (istilah teknis hanya di menu Laporan) |
| Doa/pembuka | — | Boleh satu baris di beranda publik, jangan di dashboard kerja |

**Nada:** tenang, langsung, tanpa menyalahkan. Ketika gagal, sebutkan apa yang aman dan apa langkah berikutnya. Jangan pakai tanda seru; jangan pakai istilah Inggris.

**Singkatan:** hindari. "Rp" boleh. "No." boleh. "Qty", "Ref", "Trx" tidak.

---

## 6. Aksesibilitas

**Kondisi nyata pengguna:** mata tua (presbiopia) hampir pasti; sebagian memakai kacamata baca; sebagian mengetik dengan satu tangan karena tangan lain memegang barang.

| Kriteria | Ambang | Cara memverifikasi |
|---|---|---|
| Kontras teks isi | ≥ 4,5:1; ≥ 7:1 untuk angka uang | `contrast.test.ts` (sudah ada) + pemeriksaan manual |
| Ukuran font isi | ≥ 16 px (HP), ≥ 15 px (desktop) | Audit gaya |
| Target sentuh | ≥ 44×44 px, jarak antar target ≥ 8 px | Snapshot visual |
| Urutan judul | h1 → h2 → h3, tidak melompat | `a11y-headings.test.tsx` (sudah ada) |
| Label form | Terlihat, bukan hanya placeholder | Pemeriksaan DOM |
| Pesan galat | Terhubung `aria-describedby`, fokus pindah ke field bermasalah | Uji keyboard |
| Status tanpa warna | Ikon + teks, bukan hanya merah/hijau | Uji buta warna (simulasi grayscale) |
| Zoom 200% | Tetap bisa dipakai tanpa scroll horizontal | Uji peramban |
| Gerak | Hormati `prefers-reduced-motion` | Ada di `motion` chunk; harus diuji |

**Catatan jujur:** tes otomatis di repo memeriksa struktur judul dan kontras palet, bukan perilaku nyata pembaca layar. Klaim "lolos WCAG AA" belum boleh dibuat; yang boleh diklaim: "kriteria terukur di atas diuji otomatis, sisanya diuji manual per rilis".

---

## 7. Kejujuran antarmuka (status, bukan klaim)

Ini pembeda utama aplikasi ini, dan paling mudah dirusak oleh desain yang terlalu optimistis.

| Situasi | Dilarang | Wajib |
|---|---|---|
| API tidak diketahui | Menampilkan "Terhubung" | Tidak menampilkan apa pun (jangan bikin panik) |
| API hidup | Banner hijau besar | Titik kecil + teks "Tersambung" |
| API mati | "Error" | "Server tidak tersedia. Data baru disimpan di HP ini (3 menunggu)." + tombol "coba lagi" |
| Antre > 0 | Menyembunyikan | Angka antre terlihat, bisa dibuka daftarnya |
| Tulis gagal permanen | Menghapus dari antrean | Tetap disimpan, tandai "gagal — perlu tindakan", sediakan ekspor |
| Laporan belum dikunci | Menampilkan seperti final | Label "draf" yang jelas |
| Data contoh | Disamarkan | Tombol "isi contoh" eksplisit, bisa dihapus sekaligus |

Aturan turunan: **jangan pernah menampilkan angka yang tidak berasal dari server atau perangkat pengguna**, dan jangan menyebut "real-time" untuk data yang diperbarui tiap 60 detik.

---

## 8. Keadaan yang harus dirancang (bukan hanya keadaan normal)

| Keadaan | Perilaku wajib |
|---|---|
| Kosong (masjid baru) | Satu ajakan jelas: "Catat transaksi pertama" + contoh terisi sekali klik |
| Memuat | Kerangka (skeleton) bentuk sama dengan isi, bukan spinner penuh layar |
| Galat jaringan | Pesan + tombol coba lagi + data terakhir dari cache tetap tampil |
| Galat server (5xx) | Pesan tanpa kode teknis; kode di balik "detail" untuk dilaporkan |
| Izin kurang | Jelaskan peran yang dibutuhkan, jangan hanya 403 |
| Data besar (10.000 transaksi) | Pencarian + filter tanggal wajib; batasi render; jangan memuat semua |
| Antre panjang | Ringkas per jenis, bukan daftar 300 baris |
| Sesi kedaluwarsa | Simpan isian form, minta login, kembalikan ke tempat semula |
| Perangkat lambat | Animasi mati otomatis bila `prefers-reduced-motion` atau perangkat lemah |
| Offline total | Tetap bisa lihat saldo terakhir + catat transaksi baru (masuk antrean) |

---

## 9. Komponen yang sudah ada dan yang perlu dirapikan

| Komponen (path) | Kondisi | Tindakan UX |
|---|---|---|
| `shell/ApiStatusBanner.tsx` | Diam saat `unknown`/`online` | Pertahankan; tambah aksi "lihat antrean" |
| `shell/DashboardStatusBar.tsx` | Status terukur | Tambah waktu pembaruan terakhir |
| `shell/DashboardMobileBar.tsx` | Navigasi bawah | Pastikan 5 tab, target 44 px |
| `shell/DashboardSidebar.tsx`, `shell/menu.ts` | Menu terpusat | Pecah jadi grup per peran agar tidak 20 item |
| `public/PublicFinancialReport.tsx` | Laporan publik ada | Tambah ringkasan saldo per dana (§4.3) |
| `public/DonationCheckoutPage.tsx` | Alur donasi ada | Tambah keadaan "menunggu verifikasi" yang jelas |
| `public/ZakatCalculatorPage.tsx` | Kalkulator ada | Tambah penjelasan nishab dalam bahasa awam |
| `public/OrganizationStructure.tsx` | Struktur pengurus | Tambah periode kepengurusan |
| `dashboard/keuangan/journal.ts` | Membuat baris tampilan | Pastikan tidak menyiratkan double-entry |
| `dashboard/InventarisSarprasModule.tsx` | Inventaris ada | Tambah kolom kondisi + dokumen legalitas |

**Prinsip untuk modul dashboard yang ada (9 modul):** setiap modul wajib punya tiga keadaan (kosong, memuat, galat), satu aksi utama yang terlihat, dan pencarian. Modul tanpa pencarian akan ditinggalkan pengguna setelah data melewati ±200 baris.

---

## 10. Ukuran keberhasilan UX

| Metrik | Ambang | Cara ukur |
|---|---|---|
| Waktu catat transaksi | median < 45 s, p90 < 90 s | Uji 20 transaksi × 3 bendahara |
| Waktu tutup buku | < 15 menit | Uji tercatat dengan stopwatch |
| Butuh bantuan | 0 intervensi pada 20 transaksi berturut | Observasi langsung |
| Paham laporan | 4 dari 5 jamaah bisa menyebut saldo akhir setelah 20 detik | Wawancara singkat |
| Galat input | < 2% transaksi perlu dikoreksi | Log koreksi |
| Buka laporan publik | ≥ 30% jamaah aktif/bulan | Analitik kunjungan |
| Keluhan "tidak tahu tersimpan atau tidak" | 0 | Wawancara setelah 2 minggu |
| Ponsel 3G: layar berguna | < 3 detik sampai saldo tampil | Uji jaringan lambat |

---

## 11. Yang tidak diklaim

1. Belum ada uji pengguna nyata. Semua ambang di §10 adalah target, bukan hasil.
2. Persona di §1 disusun dari pola umum DKM, bukan wawancara pada masjid tertentu **[A]**.
3. Kontras dan struktur judul diuji otomatis; pembaca layar, zoom 200%, dan uji buta warna belum diuji.
4. Angka ukuran font/target sentuh adalah aturan desain; kepatuhan tiap layar belum diaudit seluruhnya.
5. Dokumen ini tidak menetapkan warna atau merek; itu keputusan terpisah yang harus mengikuti ambang kontras di §6.
6. Belum diketahui apakah pengguna sasaran memakai pembaca layar atau pembesaran sistem; bila ya, prioritas §6 berubah.
