export interface JournalRow {
  id: string;
  refNumber: string;
  date: string;
  accountCode: string;
  accountName: string;
  description: string;
  debit: number;
  credit: number;
}

export interface BankReconcileItem {
  id: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  ledgerBalance: number;
  bankBalance: number;
  lastSynced: string;
  status: 'Matched' | 'Pending';
}

export const KEUANGAN_TABS = [
  { id: 'kas', labelKey: 'dashboard.tabs.kas' },
  { id: 'coa', labelKey: 'dashboard.tabs.coa' },
  { id: 'jurnal', labelKey: 'dashboard.tabs.jurnal' },
  { id: 'anggaran', labelKey: 'dashboard.tabs.anggaran' },
  { id: 'rekonsiliasi', labelKey: 'dashboard.tabs.rekonsiliasi' },
];

/**
 * Demo reconciliation rows. They are browser-local stand-ins: nothing here is
 * connected to a bank feed, which is why the sync action only relabels a row.
 */
export const INITIAL_RECONCILE: BankReconcileItem[] = [
  {
    id: 'REC-01',
    bankName: 'Bank Syariah Indonesia (BSI)',
    accountNumber: '711-2233-445',
    accountName: 'Kas Bank & QRIS Operasional DKM',
    ledgerBalance: 8990000,
    bankBalance: 8990000,
    lastSynced: '2026-08-20 18:30',
    status: 'Matched',
  },
  {
    id: 'REC-02',
    bankName: 'Brankas Tunai Masjid',
    accountNumber: 'KAS-FISIK-01',
    accountName: 'Kas Tunai (Brankas DKM)',
    ledgerBalance: 118454,
    bankBalance: 118454,
    lastSynced: '2026-08-20 18:30',
    status: 'Matched',
  },
];
