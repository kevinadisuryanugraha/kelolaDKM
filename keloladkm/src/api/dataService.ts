/**
 * Data service layer — API-first with localStorage fallback.
 * Tries backend API; on failure falls back to localStorage + mock data.
 */
import * as api from './client';
import { snakeToCamel, camelToSnake } from '../lib/utils';
import { readEnvelope, type ApiPayload, type ApiRecord } from './payloads';
import { isDemoModeEnabled } from '../lib/demoMode';
import {
  FINANCIAL_TRANSACTIONS, COA_ACCOUNTS, BUDGET_PLANS,
  DONATION_CAMPAIGNS, DONOR_RECORDS,
  QURBAN_PARTICIPANTS, INVENTORY_ITEMS, ROOM_BOOKINGS,
  OFFICIAL_LETTERS, AUDIT_LOGS, KAJIAN_EVENTS
} from '../data/mockData';

const STORAGE_KEYS = {
  transactions: 'dkm_transactions',
  accounts: 'dkm_accounts',
  budgets: 'dkm_budgets',
  campaigns: 'dkm_campaigns',
  donorRecords: 'dkm_donorRecords',
  qurbanParticipants: 'dkm_qurbanParticipants',
  inventoryItems: 'dkm_inventoryItems',
  roomBookings: 'dkm_roomBookings',
  letters: 'dkm_letters',
  auditLogs: 'dkm_auditLogs',
  kajianEvents: 'dkm_kajianEvents',
  authUser: 'dkm_authUser',
};

// ── Storage helpers ──
const load = <T,>(key: string, fallback: T): T => {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
  catch { return fallback; }
};

const save = (key: string, data: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* quota exceeded */ }
};

// ── API-first fetch with localStorage fallback ──
/**
 * Production must never render mock mosque data as if it were real. The
 * `fallback` mock is therefore only used in demo mode; every other build
 * degrades to the cached snapshot or to an empty list.
 */
async function apiFirst<T>(apiCall: () => Promise<unknown>, storageKey: string, fallback: T): Promise<T> {
  const staticFallback = (): T => (isDemoModeEnabled() ? fallback : ([] as unknown as T));
  try {
    const res = await apiCall();
    // Laravel returns snake_case; the frontend types use camelCase.
    const data = snakeToCamel(readEnvelope(res));
    if (Array.isArray(data)) { save(storageKey, data); return data as T; }
    if (data && typeof data === 'object') { save(storageKey, data); return data as T; }
    return load(storageKey, staticFallback());
  } catch {
    return load(storageKey, staticFallback());
  }
}

// ── Public API (fetches all data, hydrates context) ──

export async function fetchAllDashboardData() {
  const [transactions, accounts, budgets, campaigns, donorRecords, qurbanParticipants,
    inventoryItems, roomBookings, letters, auditLogs, kajianEvents] = await Promise.all([
    apiFirst(() => api.getTransactions(), STORAGE_KEYS.transactions, FINANCIAL_TRANSACTIONS),
    apiFirst(() => api.getAccounts(), STORAGE_KEYS.accounts, COA_ACCOUNTS),
    apiFirst(() => api.getBudgets(), STORAGE_KEYS.budgets, BUDGET_PLANS),
    apiFirst(() => api.getCampaigns(), STORAGE_KEYS.campaigns, DONATION_CAMPAIGNS),
    apiFirst(() => api.getDonorRecords?.() ?? Promise.reject(new Error('Endpoint belum tersedia')), STORAGE_KEYS.donorRecords, DONOR_RECORDS),
    apiFirst(() => api.getQurbanParticipants?.() ?? Promise.reject(new Error('Endpoint belum tersedia')), STORAGE_KEYS.qurbanParticipants, QURBAN_PARTICIPANTS),
    apiFirst(() => api.getInventoryItems?.() ?? Promise.reject(new Error('Endpoint belum tersedia')), STORAGE_KEYS.inventoryItems, INVENTORY_ITEMS),
    apiFirst(() => api.getRoomBookings?.() ?? Promise.reject(new Error('Endpoint belum tersedia')), STORAGE_KEYS.roomBookings, ROOM_BOOKINGS),
    apiFirst(() => api.getLetters?.() ?? Promise.reject(new Error('Endpoint belum tersedia')), STORAGE_KEYS.letters, OFFICIAL_LETTERS),
    apiFirst(() => api.getAuditLogs?.() ?? Promise.reject(new Error('Endpoint belum tersedia')), STORAGE_KEYS.auditLogs, AUDIT_LOGS),
    apiFirst(() => api.getKajianEvents?.() ?? Promise.reject(new Error('Endpoint belum tersedia')), STORAGE_KEYS.kajianEvents, KAJIAN_EVENTS),
  ]);

  return { transactions, accounts, budgets, campaigns, donorRecords, qurbanParticipants, inventoryItems, roomBookings, letters, auditLogs, kajianEvents };
}

// ── Mutations ──
// A write is only reported as saved when the server confirmed it. The old
// contract returned `null` both for "server said no" and "server unreachable",
// which is how the dashboard ended up announcing "berhasil dicatat" for records
// that never left the browser.

const PENDING_KEY = 'dkm_pending_mutations';

/**
 * Hard ceiling for offline writes.
 *
 * Without one, a tablet left offline for a week fills localStorage until the
 * quota error swallows new writes silently. At the limit the write is refused
 * with a sentence the amil can act on; it is never dropped, and the oldest
 * entry is never discarded to make room for a newer one — losing a recorded
 * donation is worse than asking a human to sync.
 */
export const PENDING_LIMIT = 200;

type PendingMutation = { type: string; payload: ApiPayload; queuedAt: number; clientId?: string };

export type MutationOutcome<T = ApiRecord> =
  | { status: 'ok'; data: T }
  | { status: 'queued'; queueSize: number }
  | { status: 'failed'; error: string };

/** Turns an axios/network failure into a sentence an amil can act on. */
export function describeMutationError(error: unknown): string {
  const err = error as {
    response?: { status?: number; data?: { message?: string; errors?: Record<string, string[]> } };
  };
  const validation = err?.response?.data?.errors;
  if (validation) {
    const first = Object.values(validation)[0];
    if (Array.isArray(first) && first[0]) return first[0];
  }
  const message = err?.response?.data?.message;
  if (message) return message;
  if (err?.response?.status) return `Server menolak permintaan (HTTP ${err.response.status}).`;
  return 'Server tidak merespons. Periksa koneksi, lalu coba lagi.';
}

export function getPendingMutations(): PendingMutation[] {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) || '[]') as PendingMutation[]; }
  catch { return []; }
}

export function getPendingMutationCount(): number {
  return getPendingMutations().length;
}

export function clearPendingMutations(): void {
  try { localStorage.removeItem(PENDING_KEY); } catch {}
}

function enqueueMutation(type: string, payload: ApiPayload): 'queued' | 'duplicate' | 'full' {
  try {
    const queue = getPendingMutations();
    const clientId = (payload.client_ref ?? payload.clientRef) as string | undefined;

    // Same idempotency key already waiting: a double tap must not become two
    // rows on the server after the connection returns.
    if (clientId && queue.some((item) => item.clientId === clientId)) return 'duplicate';
    if (queue.length >= PENDING_LIMIT) return 'full';

    queue.push({ type, payload, queuedAt: Date.now(), clientId });
    localStorage.setItem(PENDING_KEY, JSON.stringify(queue));
    return 'queued';
  } catch {
    return 'full';
  }
}

async function mutate(type: string, apiCall: () => Promise<unknown>, payload: ApiPayload): Promise<MutationOutcome> {
  try {
    const res = await apiCall();
    return { status: 'ok', data: snakeToCamel<ApiRecord>(readEnvelope(res)) };
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    // 4xx means the server understood and rejected it. Retrying the same payload
    // would fail identically, so it must not enter the offline queue.
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return { status: 'failed', error: describeMutationError(error) };
    }

    const queued = enqueueMutation(type, payload);
    if (queued === 'full') {
      return {
        status: 'failed',
        error: `Antrean offline penuh (${PENDING_LIMIT} catatan). Sinkronkan dulu saat sinyal kembali; catatan ini belum tersimpan.`,
      };
    }
    if (queued === 'duplicate') {
      // Already waiting with the same client_ref: report it as queued so the UI
      // does not suggest pressing the button again.
      return { status: 'queued', queueSize: getPendingMutations().length };
    }

    return { status: 'queued', queueSize: getPendingMutations().length };
  }
}

const MUTATION_HANDLERS: Record<string, (payload: ApiPayload) => Promise<unknown>> = {
  transaction: (p) => api.createTransaction(camelToSnake(p)),
  campaign: (p) => api.createCampaign(camelToSnake(p)),
  donor_record: (p) => api.createDonorRecord(camelToSnake(p)),
  qurban_participant: (p) => api.createQurbanParticipant(camelToSnake(p)),
  inventory_item: (p) => api.createInventoryItem(camelToSnake(p)),
  room_booking: (p) => api.createRoomBooking(camelToSnake(p)),
  letter: (p) => api.createLetter(camelToSnake(p)),
  kajian_event: (p) => api.createKajianEvent(camelToSnake(p)),
  article: (p) => api.createArticle(camelToSnake(p)),
};

export async function flushPendingMutations(): Promise<{
  syncedCount: number;
  remainingCount: number;
  syncedClientIds: string[];
}> {
  const queue = getPendingMutations();
  if (queue.length === 0) return { syncedCount: 0, remainingCount: 0, syncedClientIds: [] };

  const remaining: PendingMutation[] = [];
  const syncedClientIds: string[] = [];
  let syncedCount = 0;
  for (const item of queue) {
    const handler = MUTATION_HANDLERS[item.type];
    if (!handler) continue;
    try {
      await handler(item.payload);
      syncedCount++;
      if (item.clientId) syncedClientIds.push(item.clientId);
    } catch (error) {
      const status = (error as { response?: { status?: number } })?.response?.status;
      // A permanently rejected payload (4xx) would wedge the queue forever.
      if (typeof status === 'number' && status >= 400 && status < 500) continue;
      remaining.push(item);
    }
  }

  try { localStorage.setItem(PENDING_KEY, JSON.stringify(remaining)); } catch {}
  return { syncedCount, remainingCount: remaining.length, syncedClientIds };
}

export const createTransaction = (data: ApiPayload) => mutate('transaction', () => api.createTransaction(camelToSnake(data)), data);
export const createCampaign = (data: ApiPayload) => mutate('campaign', () => api.createCampaign(camelToSnake(data)), data);
export const createDonorRecord = (data: ApiPayload) => mutate('donor_record', () => api.createDonorRecord(camelToSnake(data)), data);
export const createQurbanParticipant = (data: ApiPayload) => mutate('qurban_participant', () => api.createQurbanParticipant(camelToSnake(data)), data);
export const createInventoryItem = (data: ApiPayload) => mutate('inventory_item', () => api.createInventoryItem(camelToSnake(data)), data);
export const createRoomBooking = (data: ApiPayload) => mutate('room_booking', () => api.createRoomBooking(camelToSnake(data)), data);
export const createLetter = (data: ApiPayload) => mutate('letter', () => api.createLetter(camelToSnake(data)), data);
export const createKajianEvent = (data: ApiPayload) => mutate('kajian_event', () => api.createKajianEvent(camelToSnake(data)), data);
export const createArticle = (data: ApiPayload) => mutate('article', () => api.createArticle(camelToSnake(data)), data);

export { STORAGE_KEYS, load, save };
