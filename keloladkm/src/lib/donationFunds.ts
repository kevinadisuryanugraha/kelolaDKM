import { DonationCampaign } from '../types';

/**
 * Donation must stay reachable when the campaign feed is unavailable.
 * `campaigns` comes from the API; when that request fails the grid used to be
 * completely empty, so a jamaah arriving from a flyer had no channel at all.
 *
 * These fallbacks carry no money figures — only what to do next. They live in
 * one module so the donation page and the checkout page can never disagree
 * about which programs exist.
 */
export const FALLBACK_FUNDS: DonationCampaign[] = [
  {
    id: 'infaq-umum',
    title: 'Infaq Umum & Kas Masjid',
    category: 'Operasional',
    targetAmount: 0,
    collectedAmount: 0,
    donorCount: 0,
    deadline: '',
    description: 'Infaq bebas untuk operasional masjid: listrik, air, kebersihan, dan honorarium petugas.',
    imageUrl: '',
  },
  {
    id: 'ziswaf',
    title: 'Zakat, Infaq, Sedekah & Wakaf (ZISWAF)',
    category: 'Wakaf',
    targetAmount: 0,
    collectedAmount: 0,
    donorCount: 0,
    deadline: '',
    description: 'Zakat mal, zakat fitrah, dan wakaf yang dikelola amil DKM untuk mustahik di lingkungan Pejaten.',
    imageUrl: '',
  },
];

/** Programs shown to the public: live feed when available, honest fallback otherwise. */
export const resolveFunds = (campaigns: DonationCampaign[]): DonationCampaign[] =>
  campaigns.length > 0 ? campaigns : FALLBACK_FUNDS;

/** Fund used when a visitor opens the checkout page directly (no prior click). */
export const DEFAULT_FUND = FALLBACK_FUNDS[0];
