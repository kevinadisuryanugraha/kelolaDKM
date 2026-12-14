/**
 * Static, human-readable copy for the no-JS / crawler document that
 * `scripts/prerender-seo.mjs` writes into every route.
 *
 * Rules this content follows:
 *  - only facts the DKM already publishes elsewhere in the app (address,
 *    phone, e-mail, FAQ answers, zakat rules, prayer calculation method)
 *  - no numbers that could rot into a lie (kas balance, donor counts, progress
 *    percentages). Live figures are explicitly described as requiring the app.
 *
 * It is plain data on purpose: the build script imports it with Node's type
 * stripping, so it must not import React or touch the DOM.
 */

export interface RouteSection {
  heading: string;
  paragraphs?: string[];
  items?: string[];
}

export interface RouteContent {
  /** One-sentence answer to "what is this page?" */
  intro: string;
  sections: RouteSection[];
}

const LIVE_DATA_NOTE =
  'Angka kas, jadwal kajian terbaru, dan arsip berita dimuat langsung dari sistem DKM sehingga hanya tampil bila JavaScript aktif. Halaman ini tidak pernah menampilkan angka contoh sebagai data nyata.';

export const ROUTE_CONTENT: Record<string, RouteContent> = {
  '/': {
    intro:
      'Portal resmi Masjid Jami Nurul Iman Pejaten: jadwal sholat, agenda kajian, laporan kas publik, layanan zakat dan donasi, serta informasi kepengurusan DKM.',
    sections: [
      {
        heading: 'Alamat & Layanan',
        paragraphs: [
          'Masjid Jami Nurul Iman berada di Jl. Gunuk V No.8, RT.8/RW.3, Pejaten Timur, Pasar Minggu, Jakarta Selatan 12510.',
          'Sekretariat DKM melayani administrasi zakat, infaq, shadaqah (ZIS), peminjaman sarana prasarana, dan surat keterangan masjid pada hari kerja.',
        ],
      },
      {
        heading: 'Yang bisa dilakukan di sini',
        items: [
          'Melihat jadwal sholat lima waktu yang dihitung secara astronomis dengan metode Kemenag RI',
          'Melihat laporan kas masuk dan keluar yang dipublikasikan DKM',
          'Menghitung zakat fitrah, zakat mal, dan fidyah',
          'Menyalurkan donasi melalui QRIS resmi atau transfer bank syariah',
          'Membaca berita, pengumuman, dan agenda kajian',
        ],
      },
      { heading: 'Catatan data', paragraphs: [LIVE_DATA_NOTE] },
    ],
  },

  '/jadwal-sholat': {
    intro:
      'Jadwal sholat Masjid Jami Nurul Iman Pejaten dihitung langsung di perangkat jamaah, bukan diambil dari tabel statis, sehingga tetap benar untuk tanggal berapa pun.',
    sections: [
      {
        heading: 'Metode perhitungan',
        items: [
          'Sudut Subuh 20° dan Isya 18° (Kemenag RI)',
          'Asar memakai mazhab Syafi\'i (bayangan sama dengan panjang benda)',
          'Penyesuaian ihtiyat: 2 menit setelah zawal dan 2 menit setelah matahari terbenam',
          'Koordinat Pejaten Timur, Pasar Minggu, Jakarta Selatan',
        ],
      },
      {
        heading: 'Jadwal hari ini',
        paragraphs: [
          'Buka halaman ini dengan JavaScript aktif untuk melihat jam Subuh, Terbit, Zuhur, Asar, Magrib, dan Isya untuk hari ini beserta hitung mundur ke sholat berikutnya.',
        ],
      },
    ],
  },

  '/kajian': {
    intro:
      'Agenda kajian, halaqah, dan pelatihan jamaah Masjid Jami Nurul Iman Pejaten.',
    sections: [
      {
        heading: 'Cara mengikuti',
        paragraphs: [
          'Agenda terbaru dimuat dari sistem DKM beserta pemateri, tempat, dan waktu. Pendaftaran program kajian diumumkan melalui website resmi dan papan pengumuman masjid.',
          'Pendaftaran langsung dapat dilakukan di Sekretariat DKM lantai 1 setiap Sabtu dan Minggu pukul 15.30 WIB.',
        ],
      },
    ],
  },

  '/donasi': {
    intro:
      'Salurkan infaq, shadaqah, dan wakaf untuk program Masjid Jami Nurul Iman Pejaten melalui transfer bank syariah resmi DKM.',
    sections: [
      {
        heading: 'Rekening resmi DKM',
        items: [
          'BSI 711-2233-445 — DKM Masjid Jami Nurul Iman, Kas Operasional & Infaq',
          'BSI 788-9900-112 — DKM Masjid Jami Nurul Iman, ZISWAF',
          // QRIS is only listed when the build actually carries a payment-code
          // image (`VITE_QRIS_IMAGE_URL`). Listing a merchant without a scannable
          // code invites jamaah to look for a QR that does not exist.
          ...(process.env.VITE_QRIS_IMAGE_URL
            ? ['QRIS merchant: MASJID JAMI NURUL IMAN PEJATEN']
            : ['QRIS: kode pembayaran resmi diminta langsung ke amil DKM']),
        ],
      },
      {
        heading: 'Konfirmasi donasi',
        paragraphs: [
          'Setelah transfer, kirim bukti ke amil DKM melalui WhatsApp agar transfer dapat diverifikasi. Donasi baru masuk laporan kas setelah amil memverifikasi. Formulir donasi memerlukan JavaScript aktif.',
        ],
      },
    ],
  },

  '/donasi/bayar': {
    intro:
      'Formulir donasi DKM Masjid Jami Nurul Iman: pilih program, isi nominal, tentukan rekening tujuan, lalu kirim konfirmasi ke amil.',
    sections: [
      {
        heading: 'Rekening tujuan',
        items: [
          'BSI 711-2233-445 — Kas Operasional & Infaq',
          'BSI 788-9900-112 — ZISWAF',
          'QRIS: minta kode pembayaran resmi ke amil DKM',
        ],
      },
      {
        heading: 'Setelah mengisi formulir',
        paragraphs: [
          'Halaman formulir membutuhkan JavaScript aktif. Setelah data terkirim, halaman menampilkan ringkasan setoran dan nomor referensi yang dapat dikirim ke amil melalui WhatsApp. Donasi baru tercatat di pembukuan DKM setelah amil memverifikasi pembayaran.',
        ],
      },
    ],
  },

  '/unduh': {
    intro:
      'Pratinjau dokumen dan laporan DKM Masjid Jami Nurul Iman sebelum diunduh dalam format PDF, Excel, atau CSV.',
    sections: [
      {
        heading: 'Cara memakai halaman ini',
        items: [
          'Pilih dokumen dari halaman laporan kas, unduhan, atau modul dashboard',
          'Periksa pratinjau dan format berkas',
          'Unduh atau cetak dokumen resmi dengan kop DKM',
        ],
      },
      {
        heading: 'Catatan data',
        paragraphs: [
          'Pratinjau dokumen diambil dari data yang sedang tampil di aplikasi. Halaman ini memerlukan JavaScript aktif dan tidak menyimpan berkas di server.',
        ],
      },
    ],
  },

  '/zakat/bayar': {
    intro:
      'Halaman penunaian zakat DKM Masjid Jami Nurul Iman: lengkapi data muzakki, pilih rekening ZISWAF, lalu kirim konfirmasi ke amil.',
    sections: [
      {
        heading: 'Rekening ZISWAF',
        items: [
          'BSI 788-9900-112 — DKM Masjid Jami Nurul Iman, ZISWAF',
          'QRIS: minta kode pembayaran resmi ke amil DKM',
        ],
      },
      {
        heading: 'Setelah mengisi formulir',
        paragraphs: [
          'Halaman ini memerlukan JavaScript aktif. Zakat baru tercatat pada pembukuan ZISWAF setelah amil memverifikasi pembayaran dan menyerahkannya kepada mustahik.',
        ],
      },
    ],
  },

  '/laporan-kas': {
    intro:
      'Laporan kas publik Masjid Jami Nurul Iman Pejaten: arus kas masuk dan keluar yang dipublikasikan DKM.',
    sections: [
      {
        heading: 'Cara membaca laporan',
        items: [
          'Setiap baris mencantumkan tanggal, referensi, uraian, jenis, dan nominal',
          'Saldo dihitung dari total pemasukan dikurangi total pengeluaran pada periode yang tampil',
          'Bila sumber data tidak terjangkau, halaman menampilkan tanda "—" dan status sumber data, bukan angka contoh',
        ],
      },
      { heading: 'Catatan data', paragraphs: [LIVE_DATA_NOTE] },
    ],
  },

  '/tentang': {
    intro:
      'Profil Masjid Jami Nurul Iman Pejaten: masjid jami yang berfungsi sebagai pusat ibadah, pembinaan umat, dan pemberdayaan ekonomi syariah di Pejaten Timur.',
    sections: [
      {
        heading: 'Peran masjid',
        items: [
          'Pusat ibadah dan pembinaan umat',
          'Pengelolaan zakat, infaq, shadaqah, dan wakaf',
          'Program pendidikan, kajian, dan pelatihan jamaah',
          'Pemberdayaan ekonomi syariah jamaah',
        ],
      },
      {
        heading: 'Alamat',
        paragraphs: [
          'Jl. Gunuk V No.8, RT.8/RW.3, Pejaten Timur, Pasar Minggu, Kota Jakarta Selatan, DKI Jakarta 12510.',
        ],
      },
    ],
  },

  '/struktur': {
    intro:
      'Struktur organisasi Dewan Kemakmuran Masjid (DKM) Masjid Jami Nurul Iman Pejaten.',
    sections: [
      {
        heading: 'Bidang kerja DKM',
        items: [
          'Ketua dan wakil ketua: arah kebijakan dan kemitraan',
          'Sekretaris: administrasi, surat menyurat, dan arsip',
          'Bendahara: kas, anggaran, dan laporan keuangan',
          'Bidang ibadah dan dakwah: jadwal sholat, kajian, dan imam',
          'Bidang sarana prasarana: pemeliharaan, inventaris, dan peminjaman',
          'Bidang ZISWAF: penghimpunan dan penyaluran zakat, infaq, shadaqah, wakaf',
        ],
      },
    ],
  },

  '/pengurus': {
    intro:
      'Imam, muadzin, dan khatib Masjid Jami Nurul Iman Pejaten beserta jadwal tugasnya.',
    sections: [
      {
        heading: 'Layanan ibadah',
        paragraphs: [
          'Jadwal imam, muadzin, dan khatib Jumat dimuat dari sistem DKM. Untuk permintaan khusus (khutbah, akad nikah, doa bersama) hubungi Sekretariat DKM.',
        ],
      },
    ],
  },

  '/zakat': {
    intro:
      'Kalkulator zakat fitrah, zakat mal, dan fidyah sesuai ketentuan syariat, dengan penyaluran melalui DKM Masjid Jami Nurul Iman Pejaten.',
    sections: [
      {
        heading: 'Ketentuan yang dipakai kalkulator',
        items: [
          'Zakat fitrah: 2,5 kg atau 3,5 liter beras per jiwa, setara harga beras yang biasa dikonsumsi',
          'Zakat mal: 2,5% dari harta yang telah mencapai nisab dan haul',
          'Nisab emas: 85 gram emas',
          'Fidyah: satu mud makanan pokok per hari puasa yang ditinggalkan',
        ],
      },
      {
        heading: 'Penyaluran',
        paragraphs: [
          'Dana zakat disalurkan kepada delapan asnaf melalui rekening ZISWAF DKM. Kalkulator dan formulir pembayaran memerlukan JavaScript aktif.',
        ],
      },
    ],
  },

  '/berita': {
    intro:
      'Berita, pengumuman, dan kabar program Masjid Jami Nurul Iman Pejaten.',
    sections: [
      { heading: 'Catatan data', paragraphs: [LIVE_DATA_NOTE] },
    ],
  },

  '/faq-kontak': {
    intro:
      'Pertanyaan umum dan kontak Sekretariat DKM Masjid Jami Nurul Iman Pejaten.',
    sections: [
      {
        heading: 'Pertanyaan umum',
        items: [
          'ZIS online: transfer ke rekening BSI resmi masjid (Kas Operasional & Infaq 711-2233-445, Kas ZISWAF 788-9900-112) atau minta kode QRIS resmi ke amil DKM, lalu konfirmasi bukti transfer lewat WhatsApp amil agar dicatat pada pembukuan.',
          'Laporan keuangan dipublikasikan terbuka di menu Laporan Keuangan Publik; angka yang tampil “—” berarti data belum termuat dari server.',
          'Pendaftaran kajian diumumkan lewat website dan papan pengumuman; pendaftaran langsung di Sekretariat DKM lantai 1 setiap Sabtu & Minggu pukul 15.30 WIB.',
          'Peminjaman aula atau selasar untuk acara keislaman dapat diajukan melalui menu Booking Sarpras atau menghubungi Pengurus Sarpras DKM.',
        ],
      },
      {
        heading: 'Kontak',
        items: [
          'Telepon: (021) 781-4920 / 0812-8888-9900',
          'Email: dkm@masjidnuruliman-pejaten.or.id',
          'Alamat: Jl. Gunuk V No.8, Pejaten Timur, Pasar Minggu, Jakarta Selatan 12510',
        ],
      },
    ],
  },

  '/kebijakan-privasi': {
    intro:
      'Kebijakan privasi KelolaDKM Masjid Jami Nurul Iman: data apa yang disimpan, untuk apa dipakai, siapa yang dapat melihat, dan cara meminta akses atau penghapusan.',
    sections: [
      {
        heading: 'Data yang disimpan',
        paragraphs: [
          'Formulir donasi, zakat, dan qurban menyimpan nama, nomor telepon, email bila diisi, nominal, metode pembayaran, tanggal, status verifikasi, dan bukti transfer bila dikirim. Situs ini tidak memakai Google Analytics, piksel iklan, atau pelacak pihak ketiga.',
        ],
      },
      {
        heading: 'Siapa yang dapat melihat',
        paragraphs: [
          'Nama dan nominal donasi dapat tampil di laporan publik kecuali Anda memilih anonim. Nomor telepon, email, dan bukti transfer hanya dibaca amil, bendahara, dan pengurus yang menangani verifikasi. Data pribadi tidak dijual dan tidak dipakai untuk iklan.',
        ],
      },
      {
        heading: 'Hak Anda',
        items: [
          'Meminta salinan data pribadi yang disimpan',
          'Meminta koreksi nama, telepon, atau email yang keliru',
          'Meminta penghapusan data kontak (catatan nominal tetap tersimpan sebagai arsip laporan keuangan)',
          'Menarik persetujuan untuk dihubungi',
        ],
      },
      {
        heading: 'Catatan kepatuhan',
        paragraphs: [
          'Halaman ini disusun mengikuti kewajiban informasi UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi. Penanggung jawab pelindungan data dan prosedur permintaan data secara tertulis masih perlu ditetapkan pengurus DKM.',
        ],
      },
    ],
  },

  '/login': {
    intro: 'Halaman masuk untuk pengurus DKM Masjid Jami Nurul Iman Pejaten.',
    sections: [
      {
        heading: 'Akses terbatas',
        paragraphs: [
          'Halaman ini hanya untuk pengurus dengan akun aktif. Sesi disimpan pada cookie HttpOnly dan diverifikasi ke server, sehingga tidak dapat dibuka tanpa kredensial yang sah.',
        ],
      },
    ],
  },
};
