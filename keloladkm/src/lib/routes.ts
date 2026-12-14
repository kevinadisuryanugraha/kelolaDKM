/**
 * Canonical public routes.
 *
 * The public site previously navigated with query params (?tab=&sub=) which
 * made every page share one URL — unindexable, unshareable, and the browser
 * back button left the site entirely. These paths are the source of truth for
 * public navigation; legacy query-param URLs are normalized to them.
 */
export const SUB_TO_PATH: Record<string, string> = {
  home: '/',
  prayer_times: '/jadwal-sholat',
  kajian: '/kajian',
  donation: '/donasi',
  donation_checkout: '/donasi/bayar',
  financial_report: '/laporan-kas',
  document_export: '/unduh',
  about: '/tentang',
  organization: '/struktur',
  staff: '/pengurus',
  zakat_calculator: '/zakat',
  zakat_payment: '/zakat/bayar',
  news: '/berita',
  faq_contact: '/faq-kontak',
  privacy: '/kebijakan-privasi',
  login: '/login',
};

export const PATH_TO_SUB: Record<string, string> = Object.fromEntries(
  Object.entries(SUB_TO_PATH).map(([sub, path]) => [path, sub]),
);

/**
 * Pages that exist as real routes but must never be indexed or linked from the
 * navigation block: the checkout steps and the export preview carry either
 * personal data or a transient document selection, so a search result for them
 * would land on an empty page.
 */
export const NON_INDEXABLE_PATHS = new Set([
  '/login',
  '/dashboard',
  '/donasi/bayar',
  '/zakat/bayar',
  '/unduh',
]);

export const DASHBOARD_PATH = '/dashboard';

/** Canonical path for a tab+sub combination (legacy-friendly). */
export const buildCanonicalPath = (tab: string, sub?: string): string => {
  if (tab === 'dashboard') return DASHBOARD_PATH;
  if (sub && SUB_TO_PATH[sub]) return SUB_TO_PATH[sub];
  return '/';
};

/** Per-section document titles + meta descriptions (SEO). */
export const SECTION_META: Record<string, { title: string; description: string }> = {
  home: {
    title: 'Masjid Jami Nurul Iman — KelolaDKM | Pusat Ibadah & Informasi Jamaah',
    description:
      'Platform digital terpadu Masjid Jami Nurul Iman Pejaten Timur. Jadwal sholat, kajian, donasi online, zakat calculator, laporan keuangan transparan, dan sistem manajemen DKM.',
  },
  prayer_times: {
    title: 'Jadwal Sholat & Waktu Imsak — Masjid Jami Nurul Iman',
    description: 'Jadwal sholat harian, waktu imsak, dan adhan di Masjid Jami Nurul Iman Pejaten Timur, Jakarta Selatan.',
  },
  kajian: {
    title: 'Jadwal Kajian Islami Nurul Iman — Masjid Jami Nurul Iman',
    description: "Jadwal kajian rutin dan tabligh akbar bersama ustadz dan ulama di Masjid Jami Nurul Iman Pejaten Timur.",
  },
  donation: {
    title: 'Donasi & Infaq Online — Masjid Jami Nurul Iman',
    description: 'Salurkan infaq, sedekah, dan wakaf melalui rekening resmi DKM Masjid Jami Nurul Iman. Transparan dan akuntabel.',
  },
  donation_checkout: {
    title: 'Formulir Donasi — Masjid Jami Nurul Iman',
    description:
      'Formulir donasi, infaq, dan wakaf DKM Masjid Jami Nurul Iman: pilih program, nominal, dan rekening resmi tujuan.',
  },
  document_export: {
    title: 'Unduh Dokumen & Laporan — Masjid Jami Nurul Iman',
    description:
      'Pratinjau dan unduh dokumen resmi DKM Masjid Jami Nurul Iman dalam format PDF, Excel, atau CSV.',
  },
  zakat_payment: {
    title: 'Tunaikan Zakat — Masjid Jami Nurul Iman',
    description:
      'Halaman penunaian zakat fitrah, zakat mal, fidyah, dan infaq DKM Masjid Jami Nurul Iman dengan rekening resmi.',
  },
  financial_report: {
    title: 'Laporan Kas Transparan — Masjid Jami Nurul Iman',
    description: 'Laporan keuangan kas masjid yang terbuka untuk jamaah: pemasukan, pengeluaran, dan saldo kas Masjid Jami Nurul Iman.',
  },
  about: {
    title: 'Tentang Masjid Jami Nurul Iman',
    description: 'Sejarah, visi misi, dan profil Masjid Jami Nurul Iman Pejaten Timur, Jakarta Selatan.',
  },
  organization: {
    title: 'Struktur Organisasi DKM — Masjid Jami Nurul Iman',
    description: 'Struktur organisasi Dewan Kemakmuran Masjid (DKM) Masjid Jami Nurul Iman Pejaten Timur.',
  },
  staff: {
    title: 'Profil Imam, Muadzin & Khatib — Masjid Jami Nurul Iman',
    description: 'Profil imam, muadzin, khatib, dan pengurus ibadah Masjid Jami Nurul Iman Pejaten Timur.',
  },
  zakat_calculator: {
    title: 'Kalkulator Zakat Fitrah & Zakat Mal — Masjid Jami Nurul Iman',
    description: 'Hitung kewajiban zakat fitrah dan zakat mal Anda sesuai ketentuan syariah, dan tunaikan langsung ke DKM Masjid Jami Nurul Iman.',
  },
  news: {
    title: 'Berita, Pengumuman & Artikel Islami — Masjid Jami Nurul Iman',
    description: 'Berita kegiatan masjid, pengumuman DKM, dan artikel keislaman Masjid Jami Nurul Iman Pejaten.',
  },
  faq_contact: {
    title: 'Download Dokumen, FAQ & Kontak DKM — Masjid Jami Nurul Iman',
    description: 'Unduh dokumen resmi, baca FAQ layanan masjid, dan hubungi Sekretariat DKM Masjid Jami Nurul Iman.',
  },
  privacy: {
    title: 'Kebijakan Privasi & Data Pribadi — Masjid Jami Nurul Iman',
    description:
      'Data apa yang disimpan KelolaDKM Masjid Jami Nurul Iman, siapa yang dapat melihat, berapa lama disimpan, dan cara meminta akses, koreksi, atau penghapusan data pribadi.',
  },
  login: {
    title: 'Masuk KelolaDKM — BackOffice DKM',
    description: 'Portal login pengurus DKM Masjid Jami Nurul Iman.',
  },
};

export const DASHBOARD_META = {
  title: 'Dashboard DKM — KelolaDKM | Masjid Jami Nurul Iman',
  description: 'Sistem manajemen internal DKM Masjid Jami Nurul Iman.',
};
