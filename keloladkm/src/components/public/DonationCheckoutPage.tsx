import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { MASJID_INFO } from '../../data/mockData';
import { CheckCircle2, ArrowLeft, Copy, Check, MessageSquare, Printer, ShieldCheck, Heart, Landmark } from 'lucide-react';
import { PageHeader } from '../common/PageHeader';
import { GlassCard } from '../common/GlassCard';
import { openWhatsAppDirect } from '../../utils/whatsappGateway';
import { printOfficialReceipt } from '../../utils/exportOfficialDoc';
import { DEFAULT_FUND, resolveFunds } from '../../lib/donationFunds';
import {
  AMIL_WHATSAPP,
  OPERATIONAL_ACCOUNT,
  PAYMENT_VERIFY_PHONE,
  PUBLIC_BANK_ACCOUNTS,
  QRIS,
  isQrisConfigured,
  paymentMethodLabel,
} from '../../config/payment';

/**
 * Donation checkout as a page, not a dialog.
 *
 * The previous flow opened a floating form over /donasi, then replaced it with
 * a second dialog for the confirmation. Nothing was addressable: no URL per
 * step, no back-button behaviour, and on a phone the sheet covered the program
 * the donor had just chosen. This page keeps the same steps but gives each one
 * a heading, a breadcrumb back to /donasi, and room to read.
 */
export const DonationCheckoutPage: React.FC = () => {
  const { campaigns, addDonorRecord, isAuthenticated, showToast, donationTarget, setDonationTarget, setPublicSubTab } = useApp();

  const funds = useMemo(() => resolveFunds(campaigns), [campaigns]);
  const selectedCampaign = donationTarget ?? DEFAULT_FUND;

  const [donorName, setDonorName] = useState<string>('');
  const [donorPhone, setDonorPhone] = useState<string>('');
  const [amount, setAmount] = useState<number>(100000);
  // Every account id comes from `config/payment.ts`. QRIS is only selectable
  // when a real payment-code image is configured for the build.
  const [paymentMethod, setPaymentMethod] = useState<string>(
    isQrisConfigured ? 'QRIS' : OPERATIONAL_ACCOUNT.id,
  );
  const [isAnonymous, setIsAnonymous] = useState<boolean>(false);
  const [copiedBank, setCopiedBank] = useState<string | null>(null);
  const [submittedDonation, setSubmittedDonation] = useState<any>(null);
  // UU PDP: the donor must be told, and agree, that contact details are stored.
  const [consent, setConsent] = useState<boolean>(false);
  const [consentError, setConsentError] = useState<boolean>(false);

  const selectedAccount =
    PUBLIC_BANK_ACCOUNTS.find((account) => account.id === paymentMethod) ?? OPERATIONAL_ACCOUNT;

  const backToDonation = () => setPublicSubTab('donation');

  const handleCopyAccount = (accNumber: string, bank: string) => {
    navigator.clipboard.writeText(accNumber);
    setCopiedBank(bank);
    showToast(`Nomor rekening ${bank} (${accNumber}) berhasil disalin!`, 'success');
    setTimeout(() => setCopiedBank(null), 2000);
  };

  const handleDonateSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!consent) {
      setConsentError(true);
      showToast('Centang persetujuan pemrosesan data sebelum melanjutkan.', 'warning');
      return;
    }
    setConsentError(false);

    const refNum = `REC/${Date.now().toString().slice(-6)}`;
    const effectiveName = isAnonymous ? 'Hamba Allah' : donorName.trim() || 'Hamba Allah';

    const donationData = {
      id: refNum,
      donorName: effectiveName,
      phone: donorPhone.trim(),
      campaignId: selectedCampaign.id,
      campaignTitle: selectedCampaign.title,
      amount: Number(amount),
      method: paymentMethod,
      isAnonymous,
      date: new Date().toISOString().slice(0, 10),
      status: 'Verifikasi' as const,
      proofUrl: undefined,
    };

    // A visitor has no session, so the API would reject this write (401). The
    // confirmation the jamaah sees is the WhatsApp hand-off below; the record
    // enters the ledger only after the amil verifies the transfer.
    if (isAuthenticated) {
      void addDonorRecord(donationData);
    }
    setSubmittedDonation(donationData);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSendConfirmationWA = () => {
    if (!submittedDonation) return;

    const waText = `*Assalamu'alaikum Warahmatullahi Wabarakatuh*

Yth. Bendahara DKM *${MASJID_INFO.name}*,

Saya ingin konfirmasi penyaluran donasi/infaq online:
━━━━━━━━━━━━━━━━━━━━
• *Nama Donatur* : *${submittedDonation.donorName}*
• *No. WhatsApp* : ${submittedDonation.phone}
• *Program*      : ${submittedDonation.campaignTitle}
• *Nominal*      : *Rp ${submittedDonation.amount.toLocaleString('id-ID')}*
• *Metode*       : ${paymentMethodLabel(submittedDonation.method)}
• *Tanggal*      : ${new Date().toLocaleDateString('id-ID')}
• *No. Referensi*: ${submittedDonation.id}
━━━━━━━━━━━━━━━━━━━━

Mohon untuk diverifikasi dan dicatat pada pembukuan kas DKM. Terima kasih.

Wassalamu'alaikum Wr. Wb.`;

    openWhatsAppDirect(AMIL_WHATSAPP, waText);
    showToast('Membuka WhatsApp untuk mengirim bukti konfirmasi donasi ke Bendahara', 'info');
  };

  const backButton = (
    <button
      onClick={backToDonation}
      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
    >
      <ArrowLeft className="w-4 h-4" />
      <span>Kembali ke halaman donasi</span>
    </button>
  );

  // ── Step 2: confirmation (was a second overlay dialog) ──
  if (submittedDonation) {
    return (
      <div className="space-y-8 pb-16 max-w-3xl mx-auto">
        <PageHeader
          title="Konfirmasi Setoran Donasi"
          subtitle="Setoran Anda sudah dicatat di perangkat ini dan siap dikonfirmasi ke amil DKM."
          badge="Langkah 2 dari 2"
          action={backButton}
        />

        <GlassCard className="p-6 sm:p-8 space-y-5" hoverEffect={false} glow="emerald">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-2xl flex items-center justify-center border border-emerald-500/30 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h2 className="font-bold text-base text-slate-900 dark:text-white">Konfirmasi Donasi Disiapkan</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Infaq/donasi untuk <strong>{submittedDonation.campaignTitle}</strong> belum tercatat di
                pembukuan DKM. Data ini hanya tersimpan di perangkat Anda sampai amil memverifikasi
                pembayaran.
              </p>
            </div>
          </div>

          <dl className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs">
            {[
              ['No. Referensi', submittedDonation.id],
              ['Nama Donatur', submittedDonation.donorName],
              ['Nomor WhatsApp', submittedDonation.phone || '—'],
              ['Program', submittedDonation.campaignTitle],
              ['Jumlah Donasi', `Rp ${submittedDonation.amount.toLocaleString('id-ID')}`],
              ['Metode', paymentMethodLabel(submittedDonation.method)],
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
              <span>Kirim Konfirmasi ke WA Amil DKM</span>
            </button>

            <button
              type="button"
              onClick={() =>
                printOfficialReceipt({
                  refNumber: submittedDonation.id,
                  donorName: submittedDonation.donorName,
                  amount: submittedDonation.amount,
                  category: submittedDonation.campaignTitle,
                  date: submittedDonation.date,
                  notes: `Metode: ${paymentMethodLabel(submittedDonation.method)}`,
                  recordedBy: 'Online Donatur',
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
                setSubmittedDonation(null);
                setDonorName('');
                setDonorPhone('');
                setAmount(100000);
              }}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Buat donasi lain
            </button>
            {backButton}
          </div>
        </GlassCard>
      </div>
    );
  }

  // ── Step 1: form ──
  return (
    <div className="space-y-8 pb-16 max-w-4xl mx-auto">
      <PageHeader
        title="Formulir Donasi"
        subtitle={`Isi data setoran untuk program: ${selectedCampaign.title}`}
        badge="Langkah 1 dari 2"
        action={backButton}
      />

      <form onSubmit={handleDonateSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <GlassCard className="p-5 sm:p-6 space-y-5" hoverEffect={false}>
            <fieldset className="space-y-3">
              <legend className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                Pilih program
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {funds.map((fund) => {
                  const active = fund.id === selectedCampaign.id;
                  return (
                    <button
                      type="button"
                      key={fund.id}
                      onClick={() => setDonationTarget(fund)}
                      aria-pressed={active}
                      className={`p-3 rounded-2xl border text-left transition-all ${
                        active
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 ring-2 ring-emerald-500/40'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="block text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {fund.title}
                      </span>
                      <span className="block text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        {fund.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-2">
              <label htmlFor="donation-amount" className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Nominal donasi (Rp)
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[25000, 50000, 100000, 250000, 500000, 1000000].map((nom) => (
                  <button
                    type="button"
                    key={nom}
                    onClick={() => setAmount(nom)}
                    aria-pressed={amount === nom}
                    className={`py-2.5 rounded-xl text-xs font-bold border transition-all ${
                      amount === nom
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    Rp {nom.toLocaleString('id-ID')}
                  </button>
                ))}
              </div>
              <input
                id="donation-amount"
                type="number"
                min={10000}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className="w-full mt-1 px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold font-mono text-emerald-700 dark:text-emerald-300 focus:ring-2 focus:ring-emerald-500 outline-none"
                required
              />
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Minimal Rp 10.000. Nominal lain dapat diketik langsung di kolom ini.
              </p>
            </div>
          </GlassCard>

          <GlassCard className="p-5 sm:p-6 space-y-4" hoverEffect={false}>
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Data donatur
            </h2>

            <div className="space-y-3">
              <div>
                <label htmlFor="donor-name" className="block font-semibold text-slate-600 dark:text-slate-300 mb-1 text-xs">
                  Nama lengkap donatur
                </label>
                <input
                  id="donor-name"
                  type="text"
                  placeholder="Contoh: H. Ahmad Fauzan"
                  disabled={isAnonymous}
                  value={donorName}
                  onChange={(e) => setDonorName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 outline-none disabled:opacity-50 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="donor-anonymous"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="w-4 h-4 text-emerald-700 dark:text-emerald-400 rounded"
                />
                <label htmlFor="donor-anonymous" className="text-xs text-slate-600 dark:text-slate-300 cursor-pointer font-medium">
                  Sembunyikan nama saya (donasi sebagai Hamba Allah)
                </label>
              </div>

              <div>
                <label htmlFor="donor-phone" className="block font-semibold text-slate-600 dark:text-slate-300 mb-1 text-xs">
                  Nomor WhatsApp (untuk konfirmasi)
                </label>
                <input
                  id="donor-phone"
                  type="text"
                  placeholder="0812xxxxxxxx"
                  value={donorPhone}
                  onChange={(e) => setDonorPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500 outline-none text-slate-900 dark:text-white font-mono"
                  required
                />
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                  Amil memakai nomor ini untuk memverifikasi setoran Anda.
                </p>
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Right: payment channel + submit */}
        <div className="lg:col-span-4 space-y-6">
          <GlassCard className="p-5 sm:p-6 space-y-4" hoverEffect={false} glow="gold">
            <h2 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-2">
              <Landmark className="w-4 h-4" /> Metode setoran
            </h2>

            <div className="space-y-2">
              {isQrisConfigured && (
                <button
                  type="button"
                  onClick={() => setPaymentMethod('QRIS')}
                  aria-pressed={paymentMethod === 'QRIS'}
                  className={`w-full p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                    paymentMethod === 'QRIS'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  QRIS Resmi
                </button>
              )}
              {PUBLIC_BANK_ACCOUNTS.map((account) => (
                <button
                  type="button"
                  key={account.id}
                  onClick={() => setPaymentMethod(account.id)}
                  aria-pressed={paymentMethod === account.id}
                  className={`w-full p-2.5 rounded-xl border text-xs font-bold text-center transition-all ${
                    paymentMethod === account.id
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {/ziswaf/i.test(account.accountName) ? 'Transfer ZISWAF' : 'Transfer Kas & Infaq'}
                </button>
              ))}
            </div>

            {paymentMethod === 'QRIS' && isQrisConfigured ? (
              <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-2xl border border-amber-400/40 text-center space-y-3">
                <div className="text-xs font-bold text-amber-900 dark:text-amber-300">
                  Scan QRIS {QRIS.merchantName}
                </div>
                <img
                  src={QRIS.imageUrl}
                  alt={`Kode QRIS ${QRIS.merchantName}`}
                  className="w-40 h-40 mx-auto rounded-2xl bg-white p-2 border shadow-md"
                />
                {QRIS.nmid && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    NMID: <span className="font-mono font-bold text-slate-900 dark:text-white">{QRIS.nmid}</span>
                  </p>
                )}
                <p className="text-[10px] text-slate-600 dark:text-slate-300">
                  Simpan bukti bayar, lalu kirim konfirmasi ke amil DKM. Donasi dicatat setelah amil
                  memverifikasi.
                </p>
              </div>
            ) : (
              <div className="bg-slate-100/90 dark:bg-slate-800/90 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                {!isQrisConfigured && (
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Kode QRIS belum dipublikasikan di situs ini. Minta QRIS resmi ke amil DKM
                    ({PAYMENT_VERIFY_PHONE}).
                  </p>
                )}
                <div className="font-bold text-slate-700 dark:text-slate-300 text-xs">{selectedAccount.bank}</div>
                <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="text-[10px] text-slate-600 dark:text-slate-300">Nomor rekening DKM:</div>
                  <div className="font-mono text-base font-bold text-emerald-700 dark:text-emerald-400">
                    {selectedAccount.accountNumber}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                    {selectedAccount.accountName}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyAccount(selectedAccount.accountDigits, selectedAccount.bank)}
                    className="mt-2 w-full px-3 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                  >
                    {copiedBank === selectedAccount.bank ? (
                      <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                    <span>{copiedBank === selectedAccount.bank ? 'Tersalin' : 'Salin nomor rekening'}</span>
                  </button>
                </div>
                <p className="text-[10px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Cocokkan nomor rekening dengan sekretariat DKM ({PAYMENT_VERIFY_PHONE}) bila ragu.
                </p>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
              <label
                htmlFor="donation-consent"
                className={`flex items-start gap-2 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300 rounded-xl border p-3 cursor-pointer ${
                  consentError ? 'border-rose-400 bg-rose-50 dark:bg-rose-950/40' : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <input
                  id="donation-consent"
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
                  Saya setuju nama, nomor telepon, dan data setoran saya disimpan DKM untuk verifikasi dan kwitansi,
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
                  Persetujuan wajib dicentang sebelum donasi dikonfirmasi.
                </p>
              )}
              <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                <span>Total setoran</span>
                <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  Rp {Number(amount || 0).toLocaleString('id-ID')}
                </span>
              </div>
              <p className="text-[10px] text-slate-600 dark:text-slate-300 leading-relaxed flex items-start gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-700 dark:text-emerald-400" />
                Donasi diverifikasi amil sebelum masuk laporan kas.
              </p>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-bold rounded-2xl text-xs shadow-md flex items-center justify-center gap-2 transition-all"
            >
              <Heart className="w-4 h-4 fill-white" />
              <span>Lanjutkan konfirmasi Rp {Number(amount || 0).toLocaleString('id-ID')}</span>
            </motion.button>
          </GlassCard>
        </div>
      </form>
    </div>
  );
};
