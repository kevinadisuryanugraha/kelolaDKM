import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PublicDataSource } from '../api/publicDataService';

/**
 * Saldo per dana adalah inti janji transparansi: satu angka kas tidak bisa
 * menjawab "apakah zakat dipakai untuk bayar listrik?". Aturannya sama dengan
 * data publik lain — API, snapshot cache, atau "belum tersedia". Tidak ada
 * angka karangan.
 */
const get = vi.fn();

vi.mock('../api/client', () => ({
  default: { get: (...args: unknown[]) => get(...args) },
  getPublicTransactions: vi.fn(),
}));

import { fetchPublicFunds } from '../api/publicDataService';

const FUNDS_KEY = 'dkm_public_funds';

describe('fetchPublicFunds', () => {
  beforeEach(() => {
    get.mockReset();
    localStorage.clear();
  });

  it('reads balances from the API, converts snake_case, and caches them', async () => {
    get.mockResolvedValue({
      data: {
        data: {
          funds: [
            { code: 'OPS', name: 'Kas Operasional', kind: 'operasional', restricted: false, balance: 750000 },
            { code: 'ZAKAT', name: 'Zakat', kind: 'zakat', restricted: true, balance: 200000, donations_recorded: 500000 },
          ],
          note: 'Saldo dari transaksi disetujui.',
          generated_at: '2026-08-18T00:00:00+07:00',
        },
      },
    });

    const { funds, source, note } = await fetchPublicFunds();

    expect(source).toBe(PublicDataSource.Api);
    expect(note).toContain('transaksi disetujui');
    expect(funds).toHaveLength(2);
    expect(funds[1]).toMatchObject({
      code: 'ZAKAT',
      restricted: true,
      balance: 200000,
      donationsRecorded: 500000,
    });
    expect(JSON.parse(localStorage.getItem(FUNDS_KEY) || '[]')).toHaveLength(2);
  });

  it('falls back to the cached snapshot when the endpoint fails', async () => {
    localStorage.setItem(
      FUNDS_KEY,
      JSON.stringify([{ code: 'WAKAF', name: 'Wakaf', kind: 'wakaf', restricted: true, balance: 1 }]),
    );
    get.mockRejectedValue(new Error('network down'));

    const { funds, source } = await fetchPublicFunds();

    expect(source).toBe(PublicDataSource.Cache);
    expect(funds[0].code).toBe('WAKAF');
  });

  it('reports unavailable instead of inventing zero balances', async () => {
    get.mockRejectedValue(new Error('network down'));

    const { funds, source, note } = await fetchPublicFunds();

    expect(source).toBe(PublicDataSource.Unavailable);
    expect(funds).toEqual([]);
    expect(note).toBeNull();
  });

  it('treats a malformed payload as cache, never as api', async () => {
    get.mockResolvedValue({ data: { data: { funds: null } } });

    const { source } = await fetchPublicFunds();

    expect(source).toBe(PublicDataSource.Cache);
  });
});
