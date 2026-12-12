/**
 * Public data service — reads the unauthenticated transparency endpoints.
 *
 * SECURITY / TRUST RULE: unlike the dashboard dataService, this layer must
 * NEVER fall back to mock data. Public visitors must either see real API
 * data, the last cached snapshot (labelled as such), or an explicit
 * "unavailable" state. Mock figures presented as real mosque finances would
 * destroy the transparency promise this page exists for.
 */
import { getPublicTransactions } from './client';
import { snakeToCamel } from '../lib/utils';
import { FinancialTransaction } from '../types';

export enum PublicDataSource {
  Api = 'api',
  Cache = 'cache',
  Unavailable = 'unavailable',
}

const PUBLIC_TRANSACTIONS_KEY = 'dkm_public_transactions';

const loadCache = (): FinancialTransaction[] => {
  try {
    const raw = localStorage.getItem(PUBLIC_TRANSACTIONS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export async function fetchPublicTransactions(): Promise<{
  transactions: FinancialTransaction[];
  source: PublicDataSource;
}> {
  try {
    const res = await getPublicTransactions();
    const data = snakeToCamel(res?.data?.data ?? res?.data ?? res);
    if (Array.isArray(data)) {
      try { localStorage.setItem(PUBLIC_TRANSACTIONS_KEY, JSON.stringify(data)); } catch { /* quota */ }
      return { transactions: data as FinancialTransaction[], source: PublicDataSource.Api };
    }
    return { transactions: loadCache(), source: PublicDataSource.Cache };
  } catch {
    const cached = loadCache();
    if (cached.length > 0) {
      return { transactions: cached, source: PublicDataSource.Cache };
    }
    // Explicit empty state — never mock data.
    return { transactions: [], source: PublicDataSource.Unavailable };
  }
}
