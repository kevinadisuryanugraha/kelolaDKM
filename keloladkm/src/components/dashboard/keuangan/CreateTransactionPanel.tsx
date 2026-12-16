import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, ChevronRight, FileText, PieChart, Save } from 'lucide-react';
import { GlassCard } from '../../common/GlassCard';
import type { FinancialAccount } from '../../../types';

export interface NewTransactionPayload {
  type: 'Masuk' | 'Keluar';
  accountCode: string;
  accountName: string;
  amount: number;
  description: string;
}

interface CreateTransactionPanelProps {
  accounts: FinancialAccount[];
  onSubmit: (payload: NewTransactionPayload) => void | Promise<void>;
  onCancel: () => void;
}

/**
 * Full-page cash entry form. State lives here so the module shell only sees a
 * validated payload, never the keystrokes.
 */
export const CreateTransactionPanel: React.FC<CreateTransactionPanelProps> = ({ accounts, onSubmit, onCancel }) => {
  const [type, setType] = useState<'Masuk' | 'Keluar'>('Masuk');
  const [accountCode, setAccountCode] = useState('401.1');
  const [amount, setAmount] = useState<number>(1000000);
  const [description, setDescription] = useState('');

  const selectedCoa = accounts.find((c) => c.code === accountCode);

  // COA separates income (4xx) from expense (5xx). Both `type` and the code
  // prefix are checked: older rows only carry one of the two.
  const isIncome = type === 'Masuk';
  const matchesSide = (account: (typeof accounts)[number]) =>
    isIncome
      ? account.type === 'Penerimaan' || account.code.startsWith('4')
      : account.type === 'Pengeluaran' || account.code.startsWith('5');
  const incomeAccounts = accounts.filter(matchesSide);
  const otherAccounts = accounts.filter((account) => !matchesSide(account));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onSubmit({
      type,
      accountCode,
      accountName: selectedCoa ? selectedCoa.name : 'Kas Utama',
      amount: Number(amount),
      description,
    });
  };

  return (
      <div className="space-y-6 pb-16">
        {/* Navigation & Breadcrumbs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <button
            onClick={onCancel}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:text-emerald-400 hover:border-emerald-500 shadow-xs transition-all w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Buku Kas & Jurnal</span>
          </button>

          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <span>Keuangan</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-emerald-700 dark:text-emerald-400 font-bold">Formulir Pencatatan Transaksi Kas Baru</span>
          </div>
        </div>

        {/* Full-Page Form Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Form: Inputs */}
          <GlassCard className="lg:col-span-7 p-6 sm:p-8 space-y-6" glow="emerald" hoverEffect={false}>
            <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
              <h2 className="font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
                <FileText className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
                <span>Formulir Pencatatan Transaksi Kas DKM</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Catat penerimaan infaq/donasi atau pengeluaran operasional masjid secara resmi berstandar akuntansi syariah.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 text-xs">
              {/* Type Toggle */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-2">Jenis Arus Kas *</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setType('Masuk');
                      setAccountCode('401.1');
                    }}
                    className={`py-3.5 px-4 rounded-2xl text-xs font-bold transition-all border flex items-center justify-center gap-2 ${
                      type === 'Masuk'
                        ? 'bg-emerald-700 text-white border-emerald-500 shadow-md ring-2 ring-emerald-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
                    }`}
                  >
                    <CheckCircle2 className={`w-4 h-4 ${type === 'Masuk' ? 'text-white' : 'text-emerald-700 dark:text-emerald-400'}`} />
                    <span>Kas Masuk (Penerimaan Infaq / ZIS)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setType('Keluar');
                      setAccountCode('501.1');
                    }}
                    className={`py-3.5 px-4 rounded-2xl text-xs font-bold transition-all border flex items-center justify-center gap-2 ${
                      type === 'Keluar'
                        ? 'bg-rose-600 text-white border-rose-500 shadow-md ring-2 ring-rose-500/20'
                        : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-rose-500/40'
                    }`}
                  >
                    <CheckCircle2 className={`w-4 h-4 ${type === 'Keluar' ? 'text-white' : 'text-rose-600'}`} />
                    <span>Kas Keluar (Operasional / Biaya)</span>
                  </button>
                </div>
              </div>

              {/* COA Account */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Pos Akun Anggaran (Chart of Accounts - COA) *
                </label>
                <select
                  value={accountCode}
                  onChange={(e) => setAccountCode(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-semibold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                  required
                >
                  {incomeAccounts.map((c) => (
                    <option key={c.code} value={c.code}>
                      [{c.code}] {c.name} — {c.type}
                    </option>
                  ))}
                  {otherAccounts.map((c) => (
                    <option key={c.code} value={c.code}>
                      [{c.code}] {c.name} — {c.type}
                    </option>
                  ))}
                </select>
              </div>

              {/* Amount */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Nominal Transaksi (Rupiah) *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-600 dark:text-slate-300 font-bold">
                    Rp
                  </div>
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full pl-12 pr-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-base font-mono font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                    required
                  />
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-1 font-semibold">
                  Terbilang: <span className="font-mono text-emerald-700 dark:text-emerald-400">Rp {amount.toLocaleString('id-ID')}</span>
                </p>
              </div>

              {/* Description */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Keterangan & Rincian Transaksi *
                </label>
                <textarea
                  rows={3}
                  placeholder="Contoh: Penerimaan Kotak Infaq Sholat Jumat Pekan ke-3 / Pembelian Perlengkapan Sound System"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 outline-none leading-relaxed"
                  required
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onCancel}
                  className="px-5 py-3 text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white font-semibold text-xs rounded-2xl"
                >
                  Batal
                </button>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="submit"
                  className="px-7 py-3 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-500 hover:to-teal-600 text-white font-bold rounded-2xl text-xs shadow-md flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan & Catat ke Jurnal Kas</span>
                </motion.button>
              </div>
            </form>
          </GlassCard>

          {/* Right: Live Double-Entry Journal Analysis Preview */}
          <div className="lg:col-span-5 space-y-6">
            <GlassCard className="p-6 space-y-4" glow="emerald" hoverEffect={false}>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
                <PieChart className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Simulasi Entri Jurnal Berpasangan (Double-Entry)</span>
              </h3>

              <div className="bg-slate-50 dark:bg-slate-800/80 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 space-y-3 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-700">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">Jenis Jurnal:</span>
                  <span className={`font-bold px-2.5 py-0.5 rounded-full text-[10px] ${type === 'Masuk' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400' : 'bg-rose-500/10 text-rose-600'}`}>
                    {type === 'Masuk' ? 'Penerimaan Kas (Debit Kas)' : 'Pengeluaran Kas (Kredit Kas)'}
                  </span>
                </div>

                <div className="space-y-2 font-mono text-[11px]">
                  <div className="flex justify-between bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {type === 'Masuk' ? '[101.1] Kas Utama & Bank (Debit)' : `[${accountCode}] ${selectedCoa?.name || 'Beban Operasional'} (Debit)`}
                    </span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">Rp {amount.toLocaleString('id-ID')}</span>
                  </div>

                  <div className="flex justify-between bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {type === 'Masuk' ? `[${accountCode}] ${selectedCoa?.name || 'Pendapatan'} (Kredit)` : '[101.1] Kas Utama & Bank (Kredit)'}
                    </span>
                    <span className="font-bold text-slate-600 dark:text-slate-300">Rp {amount.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                <div className="p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/20 text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold leading-relaxed">
                  ✓ Neraca Pembukuan Seimbang (Balance Rp {amount.toLocaleString('id-ID')}). Transaksi otomatis dicatat dengan stempel otorisasi Bendahara DKM.
                </div>
              </div>
            </GlassCard>
          </div>
        </div>
      </div>
    );
};
