import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';

const { fetchPublicTransactionsMock, fetchPublicFundsMock } = vi.hoisted(() => ({
  fetchPublicTransactionsMock: vi.fn(),
  fetchPublicFundsMock: vi.fn(),
}));

vi.mock('../api/publicDataService', () => ({
  fetchPublicTransactions: fetchPublicTransactionsMock,
  fetchPublicFunds: fetchPublicFundsMock,
  PublicDataSource: { Api: 'api', Cache: 'cache', Unavailable: 'unavailable' },
}));

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    // Deliberately the MOCK dataset: the component must NOT render it for the public.
    transactions: [
      { id: 1, refNumber: 'MOCK/001', date: '2026-01-01', type: 'Masuk', description: 'MOCK DONASI DUMMY', amount: 99999999, category: 'Dummy', account: 'Kas' },
    ],
    accounts: [],
    openExportDocument: vi.fn(),
    setPublicSubTab: vi.fn(),
  }),
}));

vi.mock('../i18n/I18nContext', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

import { PublicFinancialReport } from '../components/public/PublicFinancialReport';
import { PublicDataSource } from '../api/publicDataService';

describe('PublicFinancialReport — data provenance must be honest', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    // Default: rincian dana belum tersedia. Test yang peduli saldo per dana
    // menyiapkan mock-nya sendiri.
    fetchPublicFundsMock.mockResolvedValue({ funds: [], note: null, source: 'unavailable' });
  });

  afterEach(() => cleanup());

  it('shows the "Realtime" badge when API data loads', async () => {
    fetchPublicTransactionsMock.mockResolvedValue({
      transactions: [
        { refNumber: 'INV/2026/009', date: '2026-01-09', type: 'Masuk', description: 'Infaq Jumat', amount: 250000, category: 'Infaq', accountName: 'Kas' },
      ],
      source: PublicDataSource.Api,
    });

    render(<PublicFinancialReport />);

    await waitFor(() => {
      expect(screen.getByText(/Realtime/i)).toBeTruthy();
    });
    // Real transaction IS visible.
    expect(screen.getByText('Infaq Jumat')).toBeTruthy();
    // Mock data must NOT be visible.
    expect(screen.queryByText('MOCK DONASI DUMMY')).toBeNull();
  });

  it('shows the cache snapshot badge when serving from localStorage cache', async () => {
    fetchPublicTransactionsMock.mockResolvedValue({
      transactions: [
        { refNumber: 'INV/2026/010', date: '2026-01-10', type: 'Keluar', description: 'Belanja Beras', amount: 300000, category: 'Sosial', accountName: 'Kas' },
      ],
      source: PublicDataSource.Cache,
    });

    render(<PublicFinancialReport />);

    await waitFor(() => {
      expect(screen.getByText(/Snapshot Cache/i)).toBeTruthy();
    });
  });

  it('renders per-fund balances and marks restricted funds', async () => {
    fetchPublicTransactionsMock.mockResolvedValue({
      transactions: [
        { refNumber: 'INV/2026/010', date: '2026-01-10', type: 'Masuk', description: 'Infaq Jumat', amount: 250000, category: 'Infaq', accountName: 'Kas' },
      ],
      source: PublicDataSource.Api,
    });
    fetchPublicFundsMock.mockResolvedValue({
      funds: [
        { code: 'OPS', name: 'Kas Operasional', kind: 'operasional', restricted: false, balance: 750000 },
        { code: 'ZAKAT', name: 'Zakat', kind: 'zakat', restricted: true, balance: 200000 },
      ],
      note: 'Saldo dari transaksi disetujui.',
      source: 'api',
    });

    render(<PublicFinancialReport />);

    await waitFor(() => expect(screen.getByTestId('fund-OPS')).toBeTruthy());
    expect(screen.getByTestId('fund-OPS').textContent).toContain('750.000');
    expect(screen.getByTestId('fund-ZAKAT').textContent).toContain('Terbatas');
    expect(screen.queryByTestId('funds-empty')).toBeNull();
  });

  it('says the fund detail is unavailable instead of printing a zero balance', async () => {
    fetchPublicTransactionsMock.mockResolvedValue({ transactions: [], source: PublicDataSource.Unavailable });

    render(<PublicFinancialReport />);

    await waitFor(() => expect(screen.getByTestId('funds-empty')).toBeTruthy());
    expect(screen.getByTestId('funds-empty').textContent).toContain('belum tersedia');
  });

  it('shows an explicit unavailable state — never mock data — when API and cache are empty', async () => {
    fetchPublicTransactionsMock.mockResolvedValue({
      transactions: [],
      source: PublicDataSource.Unavailable,
    });

    render(<PublicFinancialReport />);

    await waitFor(() => {
      expect(screen.getByText(/belum dapat dimuat/i)).toBeTruthy();
    });
    // The mock dataset that lives in AppContext must never leak to the public page.
    expect(screen.queryByText('MOCK DONASI DUMMY')).toBeNull();
    expect(screen.queryByText(/999.999.999/)).toBeNull();
  });
});
