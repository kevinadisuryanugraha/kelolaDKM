import React from 'react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { MASJID_INFO } from '../../data/mockData';
import { Heart, ShieldCheck, ArrowRight } from 'lucide-react';
import { PageHeader } from '../common/PageHeader';
import { GlassCard } from '../common/GlassCard';
import { PlaceholderImage } from '../common/PlaceholderImage';
import { resolveFunds } from '../../lib/donationFunds';
import { QRIS, isQrisConfigured } from '../../config/payment';

/**
 * Donation landing page.
 *
 * The form and the confirmation used to be overlay dialogs on this page. They
 * are now real pages (`/donasi/bayar`), so this page does one job: show the
 * programs and send the donor to the checkout page with a chosen program.
 */
export const DonationPublicPage: React.FC = () => {
  const { campaigns, setDonationTarget, setPublicSubTab } = useApp();
  const funds = resolveFunds(campaigns);

  const startDonation = (fund: (typeof funds)[number]) => {
    setDonationTarget(fund);
    setPublicSubTab('donation_checkout');
  };

  return (
    <div className="space-y-12 pb-16">
      <PageHeader
        titleKey="pages.donation.title"
        subtitleKey="pages.donation.subtitle"
      />

      {/* Direct Payment Guide Banner */}
      <div className="bg-gradient-to-r from-emerald-900 to-slate-900 text-white rounded-3xl p-6 border border-emerald-700/40 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-400/20 text-amber-300 rounded-lg text-xs font-bold border border-amber-400/30">
            <ShieldCheck className="w-4 h-4 text-amber-400" /> Donasi langsung ke kas masjid, diverifikasi amil
          </div>
          <h2 className="text-xl font-bold">
            Salurkan Infaq, Zakat &amp; Wakaf via Transfer Bank
            {isQrisConfigured ? ' atau QRIS Resmi' : ''}
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
            Setiap donasi dicatat dan diverifikasi oleh Bendahara DKM {MASJID_INFO.name} sebelum masuk
            laporan kas.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {isQrisConfigured ? (
            <div className="bg-white p-2.5 rounded-2xl shadow-lg border border-emerald-500/30 text-center">
              <img
                src={QRIS.imageUrl}
                alt={`Kode QRIS ${QRIS.merchantName}`}
                className="w-16 h-16 mx-auto"
              />
              <span className="text-[10px] font-bold text-slate-700 block mt-1">QRIS Resmi</span>
            </div>
          ) : (
            <div className="bg-white/10 px-3 py-2 rounded-2xl border border-white/20 text-center max-w-[10rem]">
              <span className="text-[10px] font-bold text-slate-200 block leading-relaxed">
                Kode QRIS diminta langsung ke amil DKM
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Campaigns Grid */}
      {campaigns.length === 0 && (
        <p className="text-xs text-slate-600 dark:text-slate-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-400/40 rounded-xl px-3 py-2">
          Data program belum dapat dimuat dari server. Donasi umum tetap dapat disalurkan melalui
          rekening resmi di halaman formulir donasi.
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {funds.map((cmp, idx) => {
          const percent =
            cmp.targetAmount > 0
              ? Math.min(100, Math.round((cmp.collectedAmount / cmp.targetAmount) * 100))
              : 0;
          return (
            <GlassCard
              key={cmp.id}
              className="p-0 overflow-hidden flex flex-col justify-between group"
              glow="emerald"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.1 }}
            >
              <div className="space-y-4">
                <div className="relative h-48 overflow-hidden rounded-t-2xl">
                  {cmp.imageUrl && cmp.imageUrl.trim() !== '' ? (
                    <img
                      src={cmp.imageUrl}
                      alt={cmp.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <PlaceholderImage category={cmp.category} title={cmp.title} />
                  )}
                  <div className="absolute top-3 left-3 bg-emerald-950/90 text-amber-300 font-bold text-[10px] uppercase tracking-wider px-3 py-1 rounded-full border border-amber-400/30 backdrop-blur-md">
                    {cmp.category}
                  </div>
                </div>

                <div className="p-6 space-y-3">
                  <h3 className="font-bold text-lg text-slate-900 dark:text-white line-clamp-2 leading-snug">
                    {cmp.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">{cmp.description}</p>

                  {/* Progress bar — only for a campaign that actually publishes a
                      target. The general funds have none, and printing "Rp 0" of
                      "Target: Rp 0" would look like a broken appeal. */}
                  {cmp.targetAmount > 0 && (
                  <div className="space-y-2 pt-2">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-emerald-700 dark:text-emerald-400">
                        Rp {cmp.collectedAmount.toLocaleString('id-ID')}
                      </span>
                      <span className="text-slate-600 dark:text-slate-300 font-medium">
                        Target: Rp {cmp.targetAmount.toLocaleString('id-ID')}
                      </span>
                    </div>

                    <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${percent}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.8 }}
                        className="bg-emerald-500 h-full rounded-full"
                      />
                    </div>

                    <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                      <span>{cmp.donorCount} Donatur</span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">{percent}% Terkumpul</span>
                    </div>
                  </div>
                  )}
                </div>
              </div>

              <div className="p-6 pt-0">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => startDonation(cmp)}
                  className="w-full py-3 bg-emerald-700 hover:bg-emerald-700 text-white rounded-2xl text-xs font-bold shadow-md flex items-center justify-center gap-2 transition-all"
                >
                  <Heart className="w-4 h-4 fill-white" />
                  <span>Donasi Sekarang</span>
                  <ArrowRight className="w-4 h-4" />
                </motion.button>
              </div>
            </GlassCard>
          );
        })}
      </div>

      {/* Direct-checkout shortcut: no dialog, a real page */}
      <GlassCard className="p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4" hoverEffect={false}>
        <div className="space-y-1">
          <h2 className="font-bold text-base text-slate-900 dark:text-white">Sudah tahu nominalnya?</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Buka formulir donasi langsung, isi nominal dan rekening tujuan, lalu konfirmasi ke amil.
          </p>
        </div>
        <button
          onClick={() => startDonation(funds[0])}
          className="shrink-0 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold flex items-center gap-2 transition-colors"
        >
          <span>Isi formulir donasi</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </GlassCard>
    </div>
  );
};
