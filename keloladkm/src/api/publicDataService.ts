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
import api from './client';
import { snakeToCamel } from '../lib/utils';
import { readEnvelope } from './payloads';
import { FinancialTransaction, DonationCampaign, KajianEvent } from '../types';

export enum PublicDataSource {
  Api = 'api',
  Cache = 'cache',
  Unavailable = 'unavailable',
}

export interface PublicResult<T> {
  items: T[];
  source: PublicDataSource;
}

const KEYS = {
  transactions: 'dkm_public_transactions',
  campaigns: 'dkm_public_campaigns',
  kajian: 'dkm_public_kajian',
};

const loadCache = <T,>(key: string): T[] => {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveCache = (key: string, data: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* quota */ }
};

/** API → cache → unavailable. Never mock. */
async function fetchPublicList<T>(apiCall: () => Promise<any>, cacheKey: string): Promise<PublicResult<T>> {
  try {
    const res = await apiCall();
    const data = snakeToCamel(readEnvelope(res));
    if (Array.isArray(data)) {
      saveCache(cacheKey, data);
      return { items: data as T[], source: PublicDataSource.Api };
    }
    return { items: loadCache<T>(cacheKey), source: PublicDataSource.Cache };
  } catch {
    const cached = loadCache<T>(cacheKey);
    if (cached.length > 0) return { items: cached, source: PublicDataSource.Cache };
    return { items: [], source: PublicDataSource.Unavailable };
  }
}

/** Keeps the historical `{ transactions, source }` shape used by the report and tests. */
export const fetchPublicTransactions = async (): Promise<PublicResult<FinancialTransaction> & { transactions: FinancialTransaction[] }> => {
  const res = await fetchPublicList<FinancialTransaction>(() => getPublicTransactions(), KEYS.transactions);
  return { ...res, transactions: res.items };
};

export const fetchPublicCampaigns = (): Promise<PublicResult<DonationCampaign>> =>
  fetchPublicList<DonationCampaign>(() => api.get('/donation-campaigns'), KEYS.campaigns);

export const fetchPublicKajian = (): Promise<PublicResult<KajianEvent>> =>
  fetchPublicList<KajianEvent>(() => api.get('/kajian-events'), KEYS.kajian);

/** Aggregate figures derived ONLY from published data. Null = not known. */
export interface PublicSummary {
  saldo: number;
  pemasukan: number;
  pengeluaran: number;
  campaignCount: number;
  donorCount: number;
  kajianCount: number;
}

export function buildSummary(
  transactions: FinancialTransaction[],
  campaigns: DonationCampaign[],
  kajian: KajianEvent[],
): PublicSummary {
  const pemasukan = transactions.filter((t) => t.type === 'Masuk').reduce((a, t) => a + Number(t.amount || 0), 0);
  const pengeluaran = transactions.filter((t) => t.type === 'Keluar').reduce((a, t) => a + Number(t.amount || 0), 0);

  return {
    saldo: pemasukan - pengeluaran,
    pemasukan,
    pengeluaran,
    campaignCount: campaigns.length,
    donorCount: campaigns.reduce((a, c) => a + Number(c.donorCount || 0), 0),
    kajianCount: kajian.length,
  };
}

export async function fetchPublicSummary(): Promise<{ summary: PublicSummary | null; source: PublicDataSource }> {
  const [tx, campaigns, kajian] = await Promise.all([
    fetchPublicTransactions(),
    fetchPublicCampaigns(),
    fetchPublicKajian(),
  ]);

  const sources = [tx.source, campaigns.source, kajian.source];
  const source = sources.includes(PublicDataSource.Api)
    ? PublicDataSource.Api
    : sources.includes(PublicDataSource.Cache)
      ? PublicDataSource.Cache
      : PublicDataSource.Unavailable;

  if (tx.source === PublicDataSource.Unavailable && campaigns.source === PublicDataSource.Unavailable) {
    return { summary: null, source: PublicDataSource.Unavailable };
  }

  return {
    summary: buildSummary(tx.items, campaigns.items, kajian.items),
    source,
  };
}
