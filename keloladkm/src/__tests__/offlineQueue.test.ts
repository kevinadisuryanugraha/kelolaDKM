import { describe, it, expect, beforeEach, vi } from 'vitest';
import { getPendingMutations, clearPendingMutations, flushPendingMutations } from '../api/dataService';

describe('offline mutation queue', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('starts empty', () => {
    expect(getPendingMutations()).toEqual([]);
  });

  it('reads queued mutations from localStorage', () => {
    localStorage.setItem(
      'dkm_pending_mutations',
      JSON.stringify([{ type: 'transaction', payload: { amount: 1 }, queuedAt: 1 }]),
    );
    const queue = getPendingMutations();
    expect(queue).toHaveLength(1);
    expect(queue[0].type).toBe('transaction');
  });

  it('clearPendingMutations removes the queue', () => {
    localStorage.setItem('dkm_pending_mutations', JSON.stringify([{ type: 'x', payload: {}, queuedAt: 1 }]));
    clearPendingMutations();
    expect(getPendingMutations()).toEqual([]);
  });

  it('flushPendingMutations with an empty queue resolves cleanly', async () => {
    await expect(flushPendingMutations()).resolves.toEqual({
      syncedCount: 0,
      remainingCount: 0,
      syncedClientIds: [],
    });
  });
});

/**
 * Antrean offline tidak boleh tumbuh tanpa batas dan tidak boleh menggandakan
 * satu ketikan menjadi dua baris di server.
 */
describe('offline queue limits', () => {
  const PENDING_KEY = 'dkm_pending_mutations';
  const offlineError = Object.assign(new Error('network down'), { code: 'ERR_NETWORK' });

  const fill = (count: number) =>
    localStorage.setItem(
      PENDING_KEY,
      JSON.stringify(
        Array.from({ length: count }, (_, i) => ({
          type: 'transaction',
          payload: { client_ref: `seed-${i}` },
          queuedAt: i,
          clientId: `seed-${i}`,
        })),
      ),
    );

  beforeEach(() => {
    localStorage.clear();
  });

  it('declares a hard ceiling instead of growing forever', async () => {
    const { PENDING_LIMIT } = await import('../api/dataService');
    expect(PENDING_LIMIT).toBeGreaterThan(0);
    expect(PENDING_LIMIT).toBeLessThanOrEqual(500);
  });

  const loadWithOfflineClient = async () => {
    vi.resetModules();
    vi.doMock('../api/client', () => {
      const reject = () => Promise.reject(offlineError);
      return {
        getPublicTransactions: reject,
        default: {
          createTransaction: reject,
          createCampaign: reject,
          createDonorRecord: reject,
          createQurbanParticipant: reject,
          createInventoryItem: reject,
          createRoomBooking: reject,
          createLetter: reject,
          createKajianEvent: reject,
          createArticle: reject,
        },
      };
    });
    return import('../api/dataService');
  };

  it('refuses a new write when the queue is full, without dropping old entries', async () => {
    const service = await loadWithOfflineClient();
    fill(service.PENDING_LIMIT);

    const outcome = await service.createTransaction({ description: 'infaq', amount: 1000 });

    expect(outcome.status).toBe('failed');
    expect(outcome.status === 'failed' && outcome.error).toContain('Antrean offline penuh');
    expect(getPendingMutations()).toHaveLength(service.PENDING_LIMIT);
  });

  it('does not enqueue the same client_ref twice', async () => {
    const service = await loadWithOfflineClient();
    localStorage.setItem(
      PENDING_KEY,
      JSON.stringify([{ type: 'transaction', payload: { client_ref: 'abc' }, queuedAt: 1, clientId: 'abc' }]),
    );

    const outcome = await service.createTransaction({ clientRef: 'abc', amount: 500 });

    expect(outcome.status).toBe('queued');
    expect(getPendingMutations()).toHaveLength(1);
  });
});
