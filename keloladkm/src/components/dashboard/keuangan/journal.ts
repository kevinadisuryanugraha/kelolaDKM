import type { FinancialTransaction } from '../../../types';
import type { JournalRow } from './types';

export const CASH_ACCOUNT = {
  bank: { code: '102.1', name: 'Bank BSI & QRIS Operasional' },
  cash: { code: '101.1', name: 'Kas Tunai (Brankas DKM)' },
} as const;

const looksLikeBankTraffic = (tx: FinancialTransaction): boolean => {
  const description = (tx.description || '').toLowerCase();
  return (
    tx.accountCode.startsWith('401.4') ||
    tx.accountCode === '102.1' ||
    description.includes('qris') ||
    description.includes('bank') ||
    description.includes('transfer')
  );
};

/**
 * Turns flat cash rows into balanced double-entry pairs. Pure on purpose: the
 * accounting rule is the part most worth testing, and it does not need React.
 */
export const buildJournalRows = (transactions: FinancialTransaction[]): JournalRow[] => {
  const rows: JournalRow[] = [];

  for (const tx of transactions) {
    const cashSide = looksLikeBankTraffic(tx) ? CASH_ACCOUNT.bank : CASH_ACCOUNT.cash;
    const refNumber = tx.refNumber || tx.id;
    const isIncoming = tx.type === 'Masuk';

    rows.push({
      id: `${tx.id}-D`,
      refNumber,
      date: tx.date,
      accountCode: isIncoming ? cashSide.code : tx.accountCode,
      accountName: isIncoming ? cashSide.name : tx.accountName,
      description: tx.description,
      debit: tx.amount,
      credit: 0,
    });

    rows.push({
      id: `${tx.id}-C`,
      refNumber,
      date: tx.date,
      accountCode: isIncoming ? tx.accountCode : cashSide.code,
      accountName: isIncoming ? tx.accountName : cashSide.name,
      description: tx.description,
      debit: 0,
      credit: tx.amount,
    });
  }

  return rows;
};
