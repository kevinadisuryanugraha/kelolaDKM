import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';

const { usePublicDataMock } = vi.hoisted(() => ({ usePublicDataMock: vi.fn() }));

vi.mock('../hooks/usePublicData', () => ({
  usePublicData: usePublicDataMock,
  SOURCE_LABEL: {
    api: 'Realtime dari Server',
    cache: 'Snapshot Cache (terakhir berhasil)',
    unavailable: 'Data belum dapat dimuat',
  },
}));

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    setPublicSubTab: vi.fn(),
    showToast: vi.fn(),
    runningText: 'Selamat datang',
  }),
}));

vi.mock('../i18n/I18nContext', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock('../utils/prayerTimes', async () => {
  const actual = await vi.importActual<typeof import('../utils/prayerTimes')>('../utils/prayerTimes');
  return actual;
});

import { PublicHome } from '../components/public/PublicHome';

const emptyState = {
  summary: null,
  source: 'unavailable',
  campaigns: [],
  kajian: [],
  transactions: [],
  isLoading: false,
};

describe('PublicHome — no fabricated mosque figures', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders "—" (not a fake balance) when the public API is unreachable', () => {
    usePublicDataMock.mockReturnValue(emptyState);
    render(<PublicHome />);

    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(3);
    // Old mock numbers must never surface again.
    expect(screen.queryByText(/Rp 9\.1 Jt/)).toBeNull();
    expect(screen.queryByText(/320\+/)).toBeNull();
    expect(screen.queryByText(/12 Program/)).toBeNull();
    expect(screen.queryByText(/Rp 9\.108\.454/)).toBeNull();
  });

  it('labels unavailable data instead of implying realtime', () => {
    usePublicDataMock.mockReturnValue(emptyState);
    render(<PublicHome />);

    expect(screen.getAllByText(/Belum tersedia/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/^Realtime$/)).toBeNull();
    expect(screen.getByText(/Belum ada agenda yang dipublikasikan/i)).toBeTruthy();
  });

  it('renders real API figures when available', () => {
    usePublicDataMock.mockReturnValue({
      summary: {
        saldo: 12_500_000,
        pemasukan: 20_000_000,
        pengeluaran: 7_500_000,
        campaignCount: 2,
        donorCount: 47,
        kajianCount: 3,
      },
      source: 'api',
      campaigns: [],
      kajian: [],
      transactions: [],
      isLoading: false,
    });
    render(<PublicHome />);

    expect(screen.getByText('Rp 12.5 Jt')).toBeTruthy();
    expect(screen.getByText('47 Donatur')).toBeTruthy();
    expect(screen.getByText('2 Program')).toBeTruthy();
    expect(screen.getByText('3 Agenda')).toBeTruthy();
  });
});
