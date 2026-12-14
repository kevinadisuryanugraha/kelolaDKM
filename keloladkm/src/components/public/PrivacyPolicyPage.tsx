import React from 'react';
import { usePageMeta } from '../../hooks/usePageMeta';
import { MASJID_INFO } from '../../data/mockData';

const LAST_REVIEWED = '14 Desember 2026';

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="space-y-3">
    <h2 className="text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
    <div className="space-y-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{children}</div>
  </section>
);

/**
 * Privacy notice required by UU No. 27 Tahun 2022 (PDP). It only states what
 * this application actually does: no analytics, no advertising trackers, and
 * donor contact details are visible to the amil handling the donation.
 */
export const PrivacyPolicyPage: React.FC = () => {
  usePageMeta(
    'Kebijakan Privasi — Masjid Jami Nurul Iman',
    'Data apa yang dikumpulkan KelolaDKM Masjid Jami Nurul Iman, untuk apa dipakai, siapa yang dapat melihat, dan cara meminta akses, koreksi, atau penghapusan data pribadi Anda.',
    '/kebijakan-privasi',
  );

  const wa = MASJID_INFO.whatsappAmil.replace(/[^0-9]/g, '').replace(/^0/, '62');

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Kebijakan Privasi</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Masjid Jami Nurul Iman, {MASJID_INFO.address}. Terakhir ditinjau {LAST_REVIEWED}.
        </p>
      </header>

      <Section title="Data yang kami simpan">
        <p>
          Saat Anda mengisi formulir donasi, zakat, atau mencatatkan diri pada program qurban, kami menyimpan nama,
          nomor telepon, email (bila diisi), nominal, metode pembayaran, tanggal, dan status verifikasi. Bila Anda
          mengirim bukti transfer, berkas atau tautan bukti itu ikut tersimpan.
        </p>
        <p>
          Situs ini tidak memakai Google Analytics, piksel iklan, atau pelacak pihak ketiga. Sesi dashboard pengurus
          disimpan dalam cookie <code className="font-mono text-xs">HttpOnly</code> yang tidak dapat dibaca JavaScript.
        </p>
      </Section>

      <Section title="Untuk apa data dipakai">
        <ul className="list-disc pl-5 space-y-1">
          <li>Memverifikasi bahwa dana benar-benar diterima sebelum dicatat sebagai donasi masuk.</li>
          <li>Menerbitkan kwitansi dan menyusun laporan kas yang dipublikasikan.</li>
          <li>Menghubungi Anda bila nominal atau bukti transfer perlu dikonfirmasi.</li>
        </ul>
        <p>
          Data pribadi Anda tidak dijual, tidak dipakai untuk iklan, dan tidak dibagikan ke pihak lain kecuali kepada
          penyedia pembayaran yang Anda pilih sendiri (Midtrans) saat memakai pembayaran online.
        </p>
      </Section>

      <Section title="Siapa yang dapat melihat">
        <p>
          Nama dan nominal donasi dapat tampil di laporan publik, kecuali Anda memilih donasi anonim. Nomor telepon,
          email, dan bukti transfer hanya dapat dibaca oleh amil, bendahara, dan pengurus yang menangani verifikasi.
          Relawan hanya melihat nomor telepon untuk keperluan konfirmasi.
        </p>
      </Section>

      <Section title="Berapa lama disimpan">
        <p>
          Catatan keuangan masjid disimpan sebagai arsip laporan. Data kontak pada catatan donasi disimpan selama
          masih diperlukan untuk audit dan kwitansi. Anda dapat meminta penghapusan data kontak; catatan nominal tetap
          tersimpan sebagai bagian dari laporan keuangan.
        </p>
      </Section>

      <Section title="Hak Anda">
        <ul className="list-disc pl-5 space-y-1">
          <li>Meminta salinan data pribadi yang kami simpan.</li>
          <li>Meminta koreksi nama, nomor telepon, atau email yang keliru.</li>
          <li>Meminta penghapusan data kontak.</li>
          <li>Menarik persetujuan untuk dihubungi.</li>
        </ul>
        <p>
          Permintaan dapat disampaikan ke sekretariat DKM melalui WhatsApp{' '}
          <a
            className="font-semibold text-emerald-700 underline dark:text-emerald-400"
            href={`https://wa.me/${wa}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {MASJID_INFO.whatsappAmil}
          </a>{' '}
          atau telepon {MASJID_INFO.phone}. Kami menanggapi paling lambat 14 hari kerja.
        </p>
      </Section>

      <Section title="Catatan kepatuhan">
        <p>
          Halaman ini disusun mengikuti kewajiban informasi UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.
          Pengurus DKM masih perlu menetapkan penanggung jawab pelindungan data dan prosedur permintaan data secara
          tertulis sebelum situs ini dapat dinyatakan sepenuhnya patuh.
        </p>
      </Section>
    </div>
  );
};
