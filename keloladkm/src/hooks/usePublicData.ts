/**
 * Public data hook — single source of truth for the public website.
 *
 * Reads the unauthenticated endpoints only. No mock fallback: an empty or
 * unavailable state is rendered honestly instead of showing numbers that
 * belong to nobody.
 */
import { useEffect, useState } from 'react';
import {
  fetchPublicCampaigns,
  fetchPublicKajian,
  fetchPublicTransactions,
  buildSummary,
  PublicDataSource,
  PublicSummary,
} from '../api/publicDataService';
import { DonationCampaign, FinancialTransaction, KajianEvent } from '../types';

export interface PublicDataState {
  summary: PublicSummary | null;
  source: PublicDataSource;
  campaigns: DonationCampaign[];
  kajian: KajianEvent[];
  transactions: FinancialTransaction[];
  isLoading: boolean;
}

const mergeSource = (...sources: PublicDataSource[]): PublicDataSource =>
  sources.includes(PublicDataSource.Api)
    ? PublicDataSource.Api
    : sources.includes(PublicDataSource.Cache)
      ? PublicDataSource.Cache
      : PublicDataSource.Unavailable;

export function usePublicData(): PublicDataState {
  const [state, setState] = useState<PublicDataState>({
    summary: null,
    source: PublicDataSource.Unavailable,
    campaigns: [],
    kajian: [],
    transactions: [],
    isLoading: true,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [txRes, campaignRes, kajianRes] = await Promise.all([
        fetchPublicTransactions(),
        fetchPublicCampaigns(),
        fetchPublicKajian(),
      ]);
      if (cancelled) return;

      const source = mergeSource(txRes.source, campaignRes.source, kajianRes.source);
      const summary = buildSummary(txRes.items, campaignRes.items, kajianRes.items);

      setState({
        // Everything unavailable: expose null so the UI can print "—" instead
        // of a zero that reads like a real (empty) treasury.
        summary:
          txRes.source === PublicDataSource.Unavailable &&
          campaignRes.source === PublicDataSource.Unavailable
            ? null
            : summary,
        source,
        campaigns: campaignRes.items,
        kajian: kajianRes.items,
        transactions: txRes.items,
        isLoading: false,
      });
    })();
    return () => { cancelled = true; };
  }, []);

  return state;
}

/** Provenance label shared by public sections. */
export const SOURCE_LABEL: Record<PublicDataSource, string> = {
  [PublicDataSource.Api]: 'Realtime dari Server',
  [PublicDataSource.Cache]: 'Snapshot Cache (terakhir berhasil)',
  [PublicDataSource.Unavailable]: 'Data belum dapat dimuat',
};
