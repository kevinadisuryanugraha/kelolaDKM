import { describe, it, expect } from 'vitest';
import { buildJournalRows, CASH_ACCOUNT } from '../components/dashboard/keuangan/journal';
import type { FinancialTransaction } from '../types';

const tx = (overrides: Partial<FinancialTransaction>): FinancialTransaction => ({
  id: 'TX-1',
  date: '2026-12-15',
  type: 'Masuk',
  accountCode: '401.1',
  accountName: 'Infaq & Sedekah',
  description: 'Infaq jamaah',
  amount: 250000,
  category: 'Infaq / Donasi',
  recordedBy: 'Bendahara DKM',
  status: 'Approved',
  refNumber: 'REF-1',
  ...overrides,
});

describe('buildJournalRows', () => {
  it('debits cash and credits the income account for incoming money', () => {
    const rows = buildJournalRows([tx({})]);
    expect(rows).toHaveLength(2);

    const [debit, credit] = rows;
    expect(debit.accountCode).toBe(CASH_ACCOUNT.cash.code);
    expect(debit.debit).toBe(250000);
    expect(debit.credit).toBe(0);

    expect(credit.accountCode).toBe('401.1');
    expect(credit.accountName).toBe('Infaq & Sedekah');
    expect(credit.credit).toBe(250000);
    expect(credit.debit).toBe(0);
  });

  it('debits the expense account and credits cash for outgoing money', () => {
    const rows = buildJournalRows([
      tx({ type: 'Keluar', accountCode: '501.1', accountName: 'Operasional Masjid', amount: 90000 }),
    ]);

    const [debit, credit] = rows;
    expect(debit.accountCode).toBe('501.1');
    expect(debit.debit).toBe(90000);
    expect(credit.accountCode).toBe(CASH_ACCOUNT.cash.code);
    expect(credit.credit).toBe(90000);
  });

  it('routes bank and QRIS traffic to the bank account, cash to the vault', () => {
    const rows = buildJournalRows([
      tx({ id: 'BANK', description: 'Transfer bank BSI', type: 'Masuk' }),
      tx({ id: 'QRIS', description: 'Pembayaran QRIS', type: 'Masuk' }),
      tx({ id: 'VAULT', accountCode: '102.1', type: 'Masuk' }),
      tx({ id: 'CASH', description: 'Infaq kotak amal', type: 'Masuk' }),
    ]);

    const cashSideOf = (id: string) =>
      rows.filter((row) => row.id.startsWith(id)).find((row) => row.debit > 0)?.accountCode;

    expect(cashSideOf('BANK')).toBe(CASH_ACCOUNT.bank.code);
    expect(cashSideOf('QRIS')).toBe(CASH_ACCOUNT.bank.code);
    expect(cashSideOf('VAULT')).toBe(CASH_ACCOUNT.bank.code);
    expect(cashSideOf('CASH')).toBe(CASH_ACCOUNT.cash.code);
  });

  it('keeps every pair balanced so debits equal credits', () => {
    const transactions = [
      tx({ id: 'A', amount: 100000 }),
      tx({ id: 'B', type: 'Keluar', accountCode: '501.1', accountName: 'Operasional', amount: 45000 }),
      tx({ id: 'C', description: 'Transfer masuk', amount: 700000 }),
    ];

    const rows = buildJournalRows(transactions);
    const totalDebit = rows.reduce((sum, row) => sum + row.debit, 0);
    const totalCredit = rows.reduce((sum, row) => sum + row.credit, 0);

    expect(rows).toHaveLength(transactions.length * 2);
    expect(totalDebit).toBe(totalCredit);
    expect(totalDebit).toBe(845000);
  });

  it('falls back to the transaction id when a reference number is missing', () => {
    const rows = buildJournalRows([tx({ id: 'TX-9', refNumber: '' })]);
    expect(rows.map((row) => row.refNumber)).toEqual(['TX-9', 'TX-9']);
  });
});
