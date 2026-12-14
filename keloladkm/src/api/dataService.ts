/**
 * Data service layer — API-first with localStorage fallback.
 * Tries backend API; on failure falls back to localStorage + mock data.
 */
import * as api from './client';
import { snakeToCamel, camelToSnake } from '../lib/utils';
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
async function apiFirst<T>(apiCall: () => Promise<any>, storageKey: string, fallback: T): Promise<T> {
  const staticFallback = (): T => (isDemoModeEnabled() ? fallback : ([] as unknown as T));
  try {
    const res = await apiCall();
    // Laravel returns snake_case; the frontend types use camelCase.
    const data = snakeToCamel(res?.data?.data ?? res?.data ?? res);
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

type PendingMutation = { type: string; payload: any; queuedAt: number; clientId?: string };

export type MutationOutcome<T = any> =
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
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) || '[]'); }
  catch { return []; }
}

export function getPendingMutationCount(): number {
  return getPendingMutations().length;
}

export function clearPendingMutations(): void {
  try { localStorage.removeItem(PENDING_KEY); } catch {}
}

function enqueueMutation(type: string, payload: any): void {
  try {
    const queue = getPendingMutations();
    queue.push({ type, payload, queuedAt: Date.now(), clientId: payload?.client_ref || payload?.clientRef });
    localStorage.setItem(PENDING_KEY, JSON.stringify(queue));
  } catch { /* quota exceeded */ }
}

async function mutate(type: string, apiCall: () => Promise<any>, payload: any): Promise<MutationOutcome> {
  try {
    const res = await apiCall();
    return { status: 'ok', data: snakeToCamel(res?.data?.data ?? res?.data ?? res) };
  } catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    // 4xx means the server understood and rejected it. Retrying the same payload
    // would fail identically, so it must not enter the offline queue.
    if (typeof status === 'number' && status >= 400 && status < 500) {
      return { status: 'failed', error: describeMutationError(error) };
    }
    enqueueMutation(type, payload);
    return { status: 'queued', queueSize: getPendingMutations().length };
  }
}

const MUTATION_HANDLERS: Record<string, (payload: any) => Promise<any>> = {
  transaction: (p) => api.createTransaction(camelToSnake(p)),
  campaign: (p) => api.createCampaign(camelToSnake(p)),
  donor_record: (p) => api.createDonorRecord(camelToSnake(p)),
  qurban_participant: (p) => api.createQurbanParticipant(camelToSnake(p)),
  inventory_item: (p) => api.createInventoryItem(camelToSnake(p)),
  room_booking: (p) => api.createRoomBooking(camelToSnake(p)),
  letter: (p) => api.createLetter(camelToSnake(p)),
  kajian_event: (p) => api.createKajianEvent(camelToSnake(p)),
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

export const createTransaction = (data: any) => mutate('transaction', () => api.createTransaction(camelToSnake(data)), data);
export const createCampaign = (data: any) => mutate('campaign', () => api.createCampaign(camelToSnake(data)), data);
export const createDonorRecord = (data: any) => mutate('donor_record', () => api.createDonorRecord(camelToSnake(data)), data);
export const createQurbanParticipant = (data: any) => mutate('qurban_participant', () => api.createQurbanParticipant(camelToSnake(data)), data);
export const createInventoryItem = (data: any) => mutate('inventory_item', () => api.createInventoryItem(camelToSnake(data)), data);
export const createRoomBooking = (data: any) => mutate('room_booking', () => api.createRoomBooking(camelToSnake(data)), data);
export const createLetter = (data: any) => mutate('letter', () => api.createLetter(camelToSnake(data)), data);
export const createKajianEvent = (data: any) => mutate('kajian_event', () => api.createKajianEvent(camelToSnake(data)), data);

export { STORAGE_KEYS, load, save };
