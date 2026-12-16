import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useApp } from '../../context/AppContext';
import { FilterTabs } from '../common/FilterTabs';
import { DataTable } from '../common/DataTable';
import { DollarSign, Plus, Download, PieChart, Landmark } from 'lucide-react';
import { GlassCard } from '../common/GlassCard';
import { KEUANGAN_TABS, INITIAL_RECONCILE, type BankReconcileItem } from './keuangan/types';
import { buildJournalRows } from './keuangan/journal';
import {
  buildAccountColumns,
  buildJournalColumns,
  buildReconcileColumns,
  buildTransactionColumns,
} from './keuangan/columns';
import { CreateTransactionPanel, type NewTransactionPayload } from './keuangan/CreateTransactionPanel';

/**
 * Accounting shell: header, tab switch, and the cash-entry view toggle. The
 * double-entry rule (journal.ts), the table columns (columns.tsx) and the form
 * (CreateTransactionPanel.tsx) each live in their own file.
 */
export const KeuanganModule: React.FC = () => {
  const { transactions, addTransaction, approveTransaction, accounts, budgets, openExportDocument, showToast } = useApp();

  const [activeTab, setActiveTab] = useState<string>('kas');
  const [isCreateTxView, setIsCreateTxView] = useState(false);

  // Demo rows only: no bank feed is connected in this build.
  const [reconcileList, setReconcileList] = useState<BankReconcileItem[]>(INITIAL_RECONCILE);

  const handleCreateTransaction = async (payload: NewTransactionPayload) => {
    // The context decides what may be claimed about this write: saved on the
    // server, queued locally, or rejected. No success toast here.
    await addTransaction({
      date: new Date().toISOString().slice(0, 10),
      type: payload.type,
      accountCode: payload.accountCode,
      accountName: payload.accountName,
      description: payload.description,
      amount: Number(payload.amount),
      category: payload.type === 'Masuk' ? 'Infaq / Donasi' : 'Operasional',
      recordedBy: 'Bendahara DKM',
    });
    setIsCreateTxView(false);
  };

  const handleSyncBank = (id: string) => {
    setReconcileList((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, lastSynced: new Date().toLocaleString('id-ID'), status: 'Matched' }
          : item
      )
    );
    // Reconciliation here only relabels rows in this browser; no bank feed is
    // connected, so the message must not claim the bank confirmed anything.
    showToast('Baris ditandai "Matched" di perangkat ini saja. Tidak ada koneksi mutasi bank, jadi cocokkan manual dengan rekening koran.', 'warning');
  };

  const journalRows = buildJournalRows(transactions);
  const txColumns = buildTransactionColumns({ showToast, approveTransaction });
  const coaColumns = buildAccountColumns();
  const journalColumns = buildJournalColumns();
  const reconcileColumns = buildReconcileColumns({ onSync: handleSyncBank });

  // ────────── Render ──────────

  if (isCreateTxView) {
    return (
      <CreateTransactionPanel
        accounts={accounts}
        onSubmit={handleCreateTransaction}
        onCancel={() => setIsCreateTxView(false)}
      />
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header Card */}
      <GlassCard className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4" glow="emerald" hoverEffect={false}>
        <div>
          <h2 className="font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
            <span>Modul Akuntansi & Pembukuan Kas DKM</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-0.5">
            Sistem akuntansi berpasangan (*double-entry*), COA, Jurnal Umum, Buku Besar, Anggaran RAB & Rekonsiliasi Bank.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setIsCreateTxView(true)}
            className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm flex items-center gap-2 transition-all"
          >
            <Plus className="w-4 h-4 text-white" />
            <span>Catat Transaksi Kas</span>
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => openExportDocument('Laporan Akuntansi & Jurnal Umum DKM', transactions)}
            className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-2 border border-slate-200 dark:border-slate-700 transition-all"
          >
            <Download className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>Export Laporan</span>
          </motion.button>
        </div>
      </GlassCard>

      {/* Navigation Filter Tabs */}
      <FilterTabs tabs={KEUANGAN_TABS} activeTab={activeTab} onChange={setActiveTab} />

      {/* Tab 1: Kas Masuk / Keluar */}
      {activeTab === 'kas' && (
        <GlassCard className="p-0 overflow-hidden" glow="emerald" hoverEffect={false}>
          <div className="p-5 border-b border-slate-200/80 dark:border-slate-800/80 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Buku Transaksi Kas Utama</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">Catatan penerimaan infaq/donasi & pengeluaran operasional DKM</p>
            </div>
            <span className="text-xs font-mono font-bold px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg border border-slate-200 dark:border-slate-700">
              {transactions.length} Records
            </span>
          </div>
          <DataTable columns={txColumns} data={transactions} keyField="id" minWidth="w-full min-w-[750px]" />
        </GlassCard>
      )}

      {/* Tab 2: COA (Chart of Accounts) */}
      {activeTab === 'coa' && (
        <GlassCard className="p-6 space-y-4" glow="emerald" hoverEffect={false}>
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white">Chart of Accounts (COA) Standard DKM</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">Bagan akun standar akuntansi masjid untuk Aset, Penerimaan, dan Pengeluaran</p>
          </div>
          <DataTable columns={coaColumns} data={accounts} keyField="code" minWidth="w-full min-w-[650px]" />
        </GlassCard>
      )}

      {/* Tab 3: Jurnal Umum & Buku Besar */}
      {activeTab === 'jurnal' && (
        <GlassCard className="p-6 space-y-4" glow="emerald" hoverEffect={false}>
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Jurnal Umum & Buku Besar (*Double-Entry*)</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">Catatan pencatatan berpasangan Debit dan Kredit otomatis sesuai prinsip akuntansi syariah</p>
            </div>
            <span className="text-xs font-mono font-bold px-3 py-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 rounded-lg border border-emerald-500/20">
              {journalRows.length} Journal Entries
            </span>
          </div>
          <DataTable columns={journalColumns} data={journalRows} keyField="id" minWidth="w-full min-w-[700px]" />
        </GlassCard>
      )}

      {/* Tab 4: Anggaran vs Realisasi (RAB) */}
      {activeTab === 'anggaran' && (
        <GlassCard className="p-6 space-y-6" glow="emerald" hoverEffect={false}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <PieChart className="w-5 h-5 text-emerald-700 dark:text-emerald-400" /> Rencana Anggaran Biaya (RAB) vs Realisasi 2026
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">Monitoring daya serap anggaran program operasional dan pembangunan DKM</p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-slate-600 dark:text-slate-300 block text-[10px]">Total Anggaran:</span>
                <span className="font-bold text-slate-900 dark:text-white text-sm">
                  Rp {budgets.reduce((sum, b) => sum + b.allocatedAmount, 0).toLocaleString('id-ID')}
                </span>
              </div>
              <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/60 rounded-xl border border-emerald-200 dark:border-emerald-800">
                <span className="text-emerald-700 dark:text-emerald-400 block text-[10px]">Total Terpakai:</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-300 text-sm">
                  Rp {budgets.reduce((sum, b) => sum + b.usedAmount, 0).toLocaleString('id-ID')}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {budgets.map((bg) => {
              const p = Math.round((bg.usedAmount / bg.allocatedAmount) * 100);
              return (
                <div key={bg.id} className="p-5 bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-bold">
                    <span className="text-slate-900 dark:text-white text-sm">{bg.category}</span>
                    <span className="font-mono text-emerald-700 dark:text-emerald-400">
                      Realisasi: Rp {bg.usedAmount.toLocaleString('id-ID')} / Target RAB: Rp {bg.allocatedAmount.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-900 rounded-full h-3 overflow-hidden border border-slate-200 dark:border-slate-800">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${p}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.8 }}
                      className="bg-emerald-500 h-full rounded-full"
                    />
                  </div>
                  <div className="flex justify-between items-center text-[11px] text-slate-600 dark:text-slate-300 font-semibold">
                    <span>Periode Anggaran: {bg.period}</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">{p}% Daya Serap Terpakai</span>
                  </div>
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}

      {/* Tab 5: Rekonsiliasi Bank */}
      {activeTab === 'rekonsiliasi' && (
        <GlassCard className="p-6 space-y-4" glow="emerald" hoverEffect={false}>
          <div>
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Landmark className="w-5 h-5 text-emerald-700 dark:text-emerald-400" /> Rekonsiliasi Bank & Kas Masjid
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">Pencocokan saldo catatan internal pembukuan DKM dengan saldo rill rekening bank perbankan syariah</p>
          </div>
          <DataTable columns={reconcileColumns} data={reconcileList} keyField="id" minWidth="w-full min-w-[700px]" />
        </GlassCard>
      )}
    </div>
  );
};
