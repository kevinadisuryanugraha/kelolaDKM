import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle, Landmark, Printer, RefreshCw, ShieldCheck } from 'lucide-react';
import { DataTableColumn } from '../../common/DataTable';
import { printOfficialReceipt } from '../../../utils/exportOfficialDoc';
import type { FinancialAccount, FinancialTransaction } from '../../../types';
import type { BankReconcileItem, JournalRow } from './types';

export interface TransactionColumnDeps {
  showToast: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
  approveTransaction: (id: string) => Promise<void> | void;
}

export interface ReconcileColumnDeps {
  onSync: (id: string) => void;
}

export const buildTransactionColumns = (deps: TransactionColumnDeps): DataTableColumn<FinancialTransaction>[] => [

    { key: 'refNumber', header: 'Ref ID', className: 'font-mono text-slate-600 dark:text-slate-300 font-bold whitespace-nowrap' },
    { key: 'date', header: 'Tanggal', className: 'font-semibold whitespace-nowrap' },
    {
      key: 'accountCode',
      header: 'Akun COA',
      render: (tx) => (
        <>
          <span className="font-bold text-slate-900 dark:text-slate-100">{tx.accountCode}</span>
          <span className="text-[10px] text-slate-600 dark:text-slate-300 block font-medium truncate max-w-[140px]">{tx.accountName}</span>
        </>
      )
    },
    { key: 'description', header: 'Deskripsi Keterangan' },
    {
      key: 'amount',
      header: 'Jumlah (Rp)',
      className: 'font-mono font-bold whitespace-nowrap',
      render: (tx) => (
        <span className={tx.type === 'Masuk' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
          {tx.type === 'Masuk' ? '+' : '-'} Rp {tx.amount.toLocaleString('id-ID')}
        </span>
      )
    },
    { key: 'recordedBy', header: 'Oleh', className: 'text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap' },
    {
      key: 'status',
      header: 'Status Approval',
      className: 'text-center whitespace-nowrap',
      render: (tx) => (
        <span className="inline-flex flex-col items-center gap-1">
          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
            tx.status === 'Approved' ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/20'
          }`}>
            {tx.status}
          </span>
          {tx.pendingSync && (
            <span className="px-2 py-0.5 rounded-full border border-rose-400 bg-rose-50 text-[10px] font-bold text-rose-800 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-200">
              Belum tersinkron
            </span>
          )}
        </span>
      )
    },
    {
      key: 'actions',
      header: 'Aksi & Kwitansi',
      className: 'text-center whitespace-nowrap',
      render: (tx) => (
        <div className="flex items-center justify-center gap-1.5">
          {tx.type === 'Masuk' && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => {
                printOfficialReceipt({
                  refNumber: tx.refNumber || tx.id,
                  donorName: tx.description,
                  amount: tx.amount,
                  category: tx.category,
                  date: tx.date,
                  notes: tx.accountName,
                  recordedBy: tx.recordedBy
                });
                deps.showToast(`Mencetak kwitansi resmi untuk ${tx.refNumber || tx.id}`, 'info');
              }}
              title="Cetak Kwitansi Sah DKM"
              className="p-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 rounded-xl text-[10px] font-bold border border-emerald-500/20 flex items-center gap-1 shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Kwitansi</span>
            </motion.button>
          )}
          {tx.status === 'Pending' ? (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => { void deps.approveTransaction(tx.id); }}
              className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-700 text-white text-[10px] font-bold rounded-xl shadow-xs"
            >
              Approve
            </motion.button>
          ) : (
            tx.type !== 'Masuk' && <CheckCircle className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          )}
        </div>
      )
    }
  ];

export const buildAccountColumns = (): DataTableColumn<FinancialAccount>[] => [

    { key: 'code', header: 'Kode COA', className: 'font-mono font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap' },
    { key: 'name', header: 'Nama Akun / Rekening Buku Besar', className: 'font-bold text-slate-900 dark:text-slate-100' },
    {
      key: 'type',
      header: 'Klasifikasi Akun',
      render: (acc) => (
        <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-xl text-[10px] font-bold border border-slate-200/60 dark:border-slate-700/60 whitespace-nowrap">
          {acc.type}
        </span>
      )
    },
    {
      key: 'balance',
      header: 'Saldo Akun (Rp)',
      className: 'text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap',
      render: (acc) => `Rp ${acc.balance.toLocaleString('id-ID')}`
    }
  ];

export const buildJournalColumns = (): DataTableColumn<JournalRow>[] => [

    { key: 'refNumber', header: 'Ref Jurnal', className: 'font-mono text-slate-600 dark:text-slate-300 font-bold whitespace-nowrap' },
    { key: 'date', header: 'Tanggal', className: 'font-semibold whitespace-nowrap' },
    {
      key: 'accountCode',
      header: 'Kode & Nama Akun',
      render: (j) => (
        <div>
          <span className="font-bold font-mono text-emerald-700 dark:text-emerald-400">{j.accountCode}</span>
          <span className="text-slate-900 dark:text-white font-medium text-xs ml-2">{j.accountName}</span>
        </div>
      )
    },
    { key: 'description', header: 'Keterangan Jurnal' },
    {
      key: 'debit',
      header: 'Debit (Rp)',
      className: 'text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap',
      render: (j) => (j.debit > 0 ? `Rp ${j.debit.toLocaleString('id-ID')}` : '-')
    },
    {
      key: 'credit',
      header: 'Kredit (Rp)',
      className: 'text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap',
      render: (j) => (j.credit > 0 ? `Rp ${j.credit.toLocaleString('id-ID')}` : '-')
    }
  ];

export const buildReconcileColumns = (deps: ReconcileColumnDeps): DataTableColumn<BankReconcileItem>[] => [

    {
      key: 'bankName',
      header: 'Bank & Rekening',
      render: (r) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
            <Landmark className="w-4 h-4 text-emerald-700 dark:text-emerald-400" /> {r.bankName}
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">No. {r.accountNumber} • {r.accountName}</div>
        </div>
      )
    },
    {
      key: 'ledgerBalance',
      header: 'Saldo Buku Besar DKM',
      className: 'font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap',
      render: (r) => `Rp ${r.ledgerBalance.toLocaleString('id-ID')}`
    },
    {
      key: 'bankBalance',
      header: 'Saldo Rekening Bank',
      className: 'font-mono font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap',
      render: (r) => `Rp ${r.bankBalance.toLocaleString('id-ID')}`
    },
    {
      key: 'status',
      header: 'Status Sinkron',
      className: 'text-center whitespace-nowrap',
      render: (r) => (
        <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 rounded-full text-[10px] font-bold border border-emerald-500/20 inline-flex items-center gap-1">
          <ShieldCheck className="w-3 h-3 text-emerald-700 dark:text-emerald-400" /> {r.status} (Selisih Rp 0)
        </span>
      )
    },
    {
      key: 'lastSynced',
      header: 'Terakhir Dihubungkan',
      className: 'text-xs text-slate-600 dark:text-slate-300 font-mono whitespace-nowrap'
    },
    {
      key: 'actions',
      header: 'Aksi',
      className: 'text-center whitespace-nowrap',
      render: (r) => (
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => deps.onSync(r.id)}
          className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-xl text-[10px] font-bold border border-slate-200 dark:border-slate-700 flex items-center gap-1 mx-auto"
        >
          <RefreshCw className="w-3 h-3 text-emerald-700 dark:text-emerald-400" /> Sync Bank
        </motion.button>
      )
    }
  ];
