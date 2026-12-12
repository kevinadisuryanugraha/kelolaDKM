import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  fetchPublicTransactions,
  PublicDataSource,
} from '../api/publicDataService';
import { FINANCIAL_TRANSACTIONS } from '../data/mockData';

// Mock the axios layer so no real network happens.
vi.mock('../api/client', () => ({
  getPublicTransactions: vi.fn(),
}));

import { getPublicTransactions } from '../api/client';

describe('publicDataService — public transparency data must never fall back to mock data', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('source is "api" when the endpoint succeeds, and caches the result', async () => {
    vi.mocked(getPublicTransactions).mockResolvedValue({
      data: { data: [{ refNumber: 'INV/2026/001', amount: 5000 }] },
    });

    const { transactions, source } = await fetchPublicTransactions();

    expect(source).toBe(PublicDataSource.Api);
    expect(transactions).toEqual([{ refNumber: 'INV/2026/001', amount: 5000 }]);
    // Cached for offline visitors.
    expect(JSON.parse(localStorage.getItem('dkm_public_transactions') || '[]')).toHaveLength(1);
  });

  it('falls back to the last cached snapshot — never to mock data', async () => {
    localStorage.setItem(
      'dkm_public_transactions',
      JSON.stringify([{ refNumber: 'CACHE/001', amount: 1 }]),
    );
    vi.mocked(getPublicTransactions).mockRejectedValue(new Error('network down'));

    const { transactions, source } = await fetchPublicTransactions();

    expect(source).toBe(PublicDataSource.Cache);
    expect(transactions).toEqual([{ refNumber: 'CACHE/001', amount: 1 }]);
    // The mock dataset must never be used as a public fallback.
    expect(transactions).not.toEqual(FINANCIAL_TRANSACTIONS);
  });

  it('returns "unavailable" (empty list) when API fails and no cache exists', async () => {
    vi.mocked(getPublicTransactions).mockRejectedValue(new Error('network down'));

    const { transactions, source } = await fetchPublicTransactions();

    expect(source).toBe(PublicDataSource.Unavailable);
    expect(transactions).toEqual([]);
    expect(transactions).not.toEqual(FINANCIAL_TRANSACTIONS);
  });
});
