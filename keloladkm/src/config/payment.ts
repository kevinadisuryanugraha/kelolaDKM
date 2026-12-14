/**
 * Public payment details — one source of truth.
 *
 * Why this file exists: the donation and zakat pages each carried their own
 * hardcoded account numbers and QRIS NMID, and they disagreed with each other
 * and with the shared `MASJID_INFO` record: three different sets of account
 * numbers and QRIS NMIDs were in play. For a donation page that is not a
 * cosmetic bug — a jamaah can transfer money to the wrong account.
 *
 * Rules for this module:
 * 1. Accounts come from `MASJID_INFO.bankAccounts` only. No literal account
 *    numbers anywhere else in the UI.
 * 2. QRIS is shown **only** when a real QR image is configured through
 *    `VITE_QRIS_IMAGE_URL`. A `<QrCode />` icon is a drawing, not a payment
 *    code, so an unconfigured QRIS section must say so instead of inviting a
 *    scan that cannot work.
 * 3. Nothing here invents a value. Unset env var means "not published yet".
 */
import { MASJID_INFO } from '../data/mockData';

const env = import.meta.env as Record<string, string | undefined>;
const clean = (value?: string) => (value ?? '').trim();

export interface PublicBankAccount {
  /** Stable id, also used as the payment-method value. */
  id: string;
  bank: string;
  accountNumber: string;
  /** Digits only, for clipboard and `wa.me` payloads. */
  accountDigits: string;
  accountName: string;
}

export const PUBLIC_BANK_ACCOUNTS: PublicBankAccount[] = MASJID_INFO.bankAccounts.map((account, index) => ({
  id: `bank-${index}`,
  bank: account.bank,
  accountNumber: account.accountNumber,
  accountDigits: account.accountNumber.replace(/[^0-9]/g, ''),
  accountName: account.accountName,
}));

/** Account used for ZISWAF (zakat, infaq, sedekah, wakaf). */
export const ZISWAF_ACCOUNT: PublicBankAccount =
  PUBLIC_BANK_ACCOUNTS.find((account) => /ziswaf/i.test(account.accountName)) ?? PUBLIC_BANK_ACCOUNTS[0];

/** Account used for general operating cash and infaq. */
export const OPERATIONAL_ACCOUNT: PublicBankAccount =
  PUBLIC_BANK_ACCOUNTS.find((account) => /operasional/i.test(account.accountName)) ?? PUBLIC_BANK_ACCOUNTS[0];

export const QRIS = {
  /** Only a real Payment Code image may be rendered. */
  imageUrl: clean(env.VITE_QRIS_IMAGE_URL),
  nmid: clean(env.VITE_QRIS_NMID),
  merchantName: MASJID_INFO.qrisMerchantName,
};

/** QRIS block is only allowed to claim "scan this" when an image exists. */
export const isQrisConfigured = QRIS.imageUrl.length > 0;

/** Digits-only WhatsApp number of the amil, ready for `wa.me`. */
export const AMIL_WHATSAPP = MASJID_INFO.whatsappAmil.replace(/[^0-9]/g, '');

/** Secretariat phone shown next to the accounts, so a wrong number is checkable. */
export const PAYMENT_VERIFY_PHONE = MASJID_INFO.phone;

/** Human label for a stored payment-method id ("bank-1" is not a sentence). */
export const paymentMethodLabel = (id: string): string => {
  if (id === 'QRIS') return 'QRIS Resmi';
  return PUBLIC_BANK_ACCOUNTS.find((account) => account.id === id)?.bank ?? id;
};
