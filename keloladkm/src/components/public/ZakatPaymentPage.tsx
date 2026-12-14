import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { MASJID_INFO } from '../../data/mockData';
import { CheckCircle2, ArrowLeft, Copy, Check, MessageSquare, Printer, ShieldCheck, Info } from 'lucide-react';
import { PageHeader } from '../common/PageHeader';
import { GlassCard } from '../common/GlassCard';
import { printOfficialReceipt } from '../../utils/exportOfficialDoc';
import { openWhatsAppDirect } from '../../utils/whatsappGateway';
import { AMIL_WHATSAPP, PAYMENT_VERIFY_PHONE, QRIS, ZISWAF_ACCOUNT, isQrisConfigured } from '../../config/payment';

const TYPE_LABELS: Record<string, string> = {
  fitrah: 'Zakat Fitrah',
  mal: 'Zakat Mal',
  fidyah: 'Fidyah',
  infaq: 'Infaq & Sedekah',
};

/**
 * Zakat payment as a page, not a dialog.
 *
 * The calculator used to open a floating payment sheet over its own summary.
 * The muzakki then read the amount behind a dark backdrop, and if the phone
 * rotated the sheet reset. Here the amount travels in context, the URL is
 * addressable, and the confirmation is rendered in place instead of a second
 * dialog.
 */
export const ZakatPaymentPage: React.FC = () => {
  const { zakatDraft, setZakatDraft, addDonorRecord, isAuthenticated, showToast, setPublicSubTab } = useApp();

  const [muzakkiName, setMuzakkiName] = useState('');
  const [muzakkiPhone, setMuzakkiPhone] = useState('');
  const [copiedBank, setCopiedBank] = useState<string | null>(null);
  // UU PDP: explicit consent before contact details are stored server-side.
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [submitted, setSubmitted] = useState<{ refNum: string; name: string; phone: string; total: number; type: string } | null>(null);

  const backToCalculator = () => setPublicSubTab('zakat_calculator');

  const type = zakatDraft?.type ?? 'fitrah';
  const total = zakatDraft?.total ?? 0;
  const typeLabel = TYPE_LABELS[type] ?? type.toUpperCase();

  const handleCopyAccount = (accNumber: string, bank: string) => {
    navigator.clipboard.writeText(accNumber);
    setCopiedBank(bank);
    showToast(`Nomor rekening ${bank} (${accNumber}) berhasil disalin!`, 'success');
    setTimeout(() => setCopiedBank(null), 2000);
  };

  const backButton = (
    <button
      onClick={backToCalculator}
      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
    >
      <ArrowLeft className="w-4 h-4" />
      <span>Kembali ke kalkulator zakat</span>
    </button>
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!consent) {
      setConsentError(true);
      showToast('Centang persetujuan pemrosesan data sebelum melanjutkan.', 'warning');
      return;
    }
    setConsentError(false);

    const refNum = `ZIS/${Date.now().toString().slice(-6)}`;
    const effectiveName = muzakkiName.trim() || 'Hamba Allah';

    // Without a session the API rejects the write; the muzakki's confirmation is
    // the WhatsApp hand-off, and the amil records the receipt after verifying.
    if (isAuthenticated) {
      void addDonorRecord({
        donorName: effectiveName,
        phone: muzakkiPhone.trim(),
        campaignId: 'CMP-ZIS',
        campaignTitle: `Tunaikan ${type.toUpperCase()}`,
        amount: total,
        method: isQrisConfigured ? 'QRIS' : ZISWAF_ACCOUNT.id,
      });
    }

    setSubmitted({ refNum, name: effectiveName, phone: muzakkiPhone.trim(), total, type });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSendConfirmationWA = () => {
    if (!submitted) return;

    const waText = `*Assalamu'alaikum Warahmatullahi Wabarakatuh*

Yth. Amil ZISWAF DKM *${MASJID_INFO.name}*,

Saya ingin konfirmasi penunaian ZISWAF:
━━━━━━━━━━━━━━━━━━━━
• *Nama Muzakki*  : *${submitted.name}*
• *No. WhatsApp*  : ${submitted.phone}
• *Jenis ZISWAF*  : *${submitted.type.toUpperCase()}*
• *Nominal Bayar* : *Rp ${submitted.total.toLocaleString('id-ID')}*
• *Metode*        : ${isQrisConfigured ? 'QRIS Resmi DKM' : `Transfer ${ZISWAF_ACCOUNT.bank} ${ZISWAF_ACCOUNT.accountNumber}`}
• *No. Referensi* : ${submitted.refNum}
• *Tanggal*       : ${new Date().toLocaleDateString('id-ID')}
━━━━━━━━━━━━━━━━━━━━

Mohon untuk diverifikasi dan dicatat pada pembukuan ZISWAF DKM. Syukran.

Wassalamu'alaikum Wr. Wb.`;

    openWhatsAppDirect(AMIL_WHATSAPP, waText);
    showToast('Pratinjau WhatsApp dibuka. Zakat baru tercatat setelah amil memverifikasi pembayaran Anda.', 'info');
  };

  // No amount selected → never render a checkout with "Rp 0".
  if (!zakatDraft || total <= 0) {
    return (
      <div className="space-y-8 pb-16 max-w-3xl mx-auto">
        <PageHeader
          title="Tunaikan Zakat"
          subtitle="Belum ada nominal zakat yang dihitung. Hitung dulu kewajiban Anda di kalkulator zakat."
          badge="Penunaian zakat"
        />
        <GlassCard className="p-6 sm:p-8 space-y-4 text-center" hoverEffect={false}>
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center mx-auto">
            <Info className="w-6 h-6" />
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-300">
            Halaman ini menerima nominal dari kalkulator zakat. Buka kalkulator, hitung zakat fitrah,
            zakat mal, fidyah, atau infaq, lalu tekan tombol penunaian.
          </p>
          {backButton}
        </GlassCard>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="space-y-8 pb-16 max-w-3xl mx-auto">
        <PageHeader
          title="Konfirmasi Setoran Zakat"
          subtitle="Setoran sudah dicatat di perangkat ini dan siap dikonfirmasi ke amil ZISWAF."
          badge="Langkah 2 dari 2"
          action={backButton}
        />

        <GlassCard className="p-6 sm:p-8 space-y-5" hoverEffect={false} glow="emerald">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-2xl flex items-center justify-center border border-emerald-500/30 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="font-bold text-base text-slate-900 dark:text-white">Konfirmasi Zakat Disiapkan</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {TYPE_LABELS[submitted.type] ?? submitted.type} sebesar{' '}
                <strong>Rp {submitted.total.toLocaleString('id-ID')}</strong> belum tercatat di pembukuan
                ZISWAF. Amil memverifikasi pembayaran sebelum dana disalurkan kepada mustahik.
              </p>
            </div>
          </div>

          <dl className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs">
            {[
              ['No. Referensi', submitted.refNum],
              ['Nama Muzakki', submitted.name],
              ['Nomor WhatsApp', submitted.phone || '—'],
              ['Jenis', TYPE_LABELS[submitted.type] ?? submitted.type.toUpperCase()],
              ['Nominal', `Rp ${submitted.total.toLocaleString('id-ID')}`],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-slate-600 dark:text-slate-300">{label}:</dt>
                <dd className="font-bold text-slate-900 dark:text-white text-right break-words">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleSendConfirmationWA}
              className="w-full py-3 bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold rounded-2xl text-xs shadow-md flex items-center justify-center gap-2 transition-all"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Kirim Konfirmasi WA ke Amil DKM</span>
            </button>

            <button
              type="button"
              onClick={() =>
                printOfficialReceipt({
                  refNumber: submitted.refNum,
                  donorName: submitted.name,
                  amount: submitted.total,
                  category: `Pembayaran ${submitted.type.toUpperCase()}`,
                  date: new Date().toISOString().slice(0, 10),
                  notes: 'Belum diverifikasi amil',
                  recordedBy: 'Amil ZISWAF DKM',
                })
              }
              className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-2xl text-xs flex items-center justify-center gap-2 transition-all"
            >
              <Printer className="w-4 h-4" />
              <span>Unduh Bukti Setoran (belum diverifikasi)</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                setSubmitted(null);
                setMuzakkiName('');
                setMuzakkiPhone('');
                backToCalculator();
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Hitung zakat lain
            </button>
            <button
              type="button"
              onClick={() => setZakatDraft(null)}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Kosongkan nominal
            </button>
          </div>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-16 max-w-4xl mx-auto">
      <PageHeader
        title={`Tunaikan ${typeLabel}`}
        subtitle={`Total kewajiban dari kalkulator: Rp ${total.toLocaleString('id-ID')}`}
        badge="Langkah 1 dari 2"
        action={backButton}
      />

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          <GlassCard className="p-5 sm:p-6 space-y-4" hoverEffect={false}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Data muzakki
            </h2>

            <div className="space-y-3">
              <div>
                <label htmlFor="muzakki-name" className="block font-semibold text-slate-600 dark:text-slate-300 mb-1 text-xs">
                  Nama muzakki / donatur
                </label>
                <input
                  id="muzakki-name"
                  type="text"
                  placeholder="Contoh: Bpk. H. Abdullah"
                  value={muzakkiName}
                  onChange={(e) => setMuzakkiName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                />
              </div>

              <div>
                <label htmlFor="muzakki-phone" className="block font-semibold text-slate-600 dark:text-slate-300 mb-1 text-xs">
                  Nomor WhatsApp
                </label>
                <input
                  id="muzakki-phone"
                  type="text"
                  placeholder="0812xxxxxxxx"
                  value={muzakkiPhone}
                  onChange={(e) => setMuzakkiPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                />
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                  Amil memakai nomor ini untuk mengonfirmasi penerimaan zakat Anda.
                </p>
              </div>
            </div>
          </GlassCard>

          <GlassCard className="p-5 sm:p-6 space-y-3" hoverEffect={false}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Ketentuan penyaluran
            </h2>
            <ul className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed list-disc pl-4">
              <li>Zakat disalurkan kepada delapan asnaf melalui amil ZISWAF DKM.</li>
              <li>Setoran dicatat setelah amil memverifikasi bukti pembayaran Anda.</li>
              <li>Bukti setoran bukan kwitansi zakat resmi sampai amil memverifikasi.</li>
            </ul>
          </GlassCard>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <GlassCard className="p-5 sm:p-6 space-y-4" hoverEffect={false} glow="gold">
            <div className="flex justify-between items-baseline">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Total bayar
              </span>
              <span className="font-mono font-bold text-xl text-amber-700 dark:text-amber-400">
                Rp {total.toLocaleString('id-ID')}
              </span>
            </div>

            {isQrisConfigured ? (
              <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-2xl border border-amber-400/40 text-center space-y-2">
                <div className="text-xs font-bold text-amber-900 dark:text-amber-300">
                  Scan QRIS {QRIS.merchantName}
                </div>
                <img
                  src={QRIS.imageUrl}
                  alt={`Kode QRIS ${QRIS.merchantName}`}
                  className="w-36 h-36 mx-auto rounded-2xl bg-white p-2 border shadow-md"
                />
                {QRIS.nmid && <p className="text-[10px] text-slate-600 dark:text-slate-300">NMID: {QRIS.nmid}</p>}
              </div>
            ) : (
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                Kode QRIS belum dipublikasikan di situs ini. Minta QRIS resmi ke amil DKM
                ({PAYMENT_VERIFY_PHONE}) atau transfer ke rekening ZISWAF di bawah.
              </p>
            )}

            <div className="bg-slate-100/90 dark:bg-slate-800/90 p-3 rounded-2xl border border-slate-200 dark:border-slate-700">
              <div className="text-[10px] text-slate-600 dark:text-slate-300">Transfer {ZISWAF_ACCOUNT.bank}:</div>
              <div className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-400">
                {ZISWAF_ACCOUNT.accountNumber}
              </div>
              <div className="text-[10px] text-slate-600 dark:text-slate-300">{ZISWAF_ACCOUNT.accountName}</div>
              <button
                type="button"
                onClick={() => handleCopyAccount(ZISWAF_ACCOUNT.accountDigits, ZISWAF_ACCOUNT.bank)}
                className="mt-2 w-full px-3 py-2 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1.5"
              >
                {copiedBank === ZISWAF_ACCOUNT.bank ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedBank === ZISWAF_ACCOUNT.bank ? 'Tersalin' : 'Salin nomor rekening'}</span>
              </button>
            </div>

            <p className="text-[10px] text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
              Zakat baru tercatat setelah amil memverifikasi pembayaran.
            </p>

            <label
              htmlFor="zakat-consent"
              className={`flex items-start gap-2 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 rounded-xl border p-3 cursor-pointer ${
                consentError ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <input
                id="zakat-consent"
                type="checkbox"
                checked={consent}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  if (e.target.checked) setConsentError(false);
                }}
                required
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-400 text-emerald-700 focus:ring-emerald-600"
              />
              <span>
                Saya setuju nama, nomor telepon, dan data zakat saya disimpan DKM untuk verifikasi dan kwitansi,
                sesuai{' '}
                <button
                  type="button"
                  onClick={() => setPublicSubTab('privacy')}
                  className="font-bold text-emerald-700 underline dark:text-emerald-400"
                >
                  Kebijakan Privasi
                </button>
                .
              </span>
            </label>
            {consentError && (
              <p role="alert" className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                Persetujuan wajib dicentang sebelum konfirmasi zakat.
              </p>
            )}

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              className="w-full py-3.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-emerald-950 font-bold text-xs rounded-2xl shadow-xl flex items-center justify-center gap-2 transition-all"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Lanjutkan konfirmasi</span>
            </motion.button>
          </GlassCard>
        </div>
      </form>
    </div>
  );
};
