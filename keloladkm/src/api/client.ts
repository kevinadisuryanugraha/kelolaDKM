import axios from 'axios';
import type { ApiPayload, ApiQueryParams } from './payloads';

/** API base URL, exported so health checks and messaging use one source. */
export const API_BASE_URL: string =
  import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
  withCredentials: true,
  timeout: 15000,
});

export type BackendStatus = 'online' | 'offline' | 'unknown';

/**
 * Measures backend reachability instead of claiming it. Any failure (DNS,
 * TLS, CORS, timeout) is reported as offline — never optimistically "online".
 */
export const checkBackendStatus = async (): Promise<BackendStatus> => {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`${API_BASE_URL.replace(/\/api$/, '')}/up`, {
      method: 'GET',
      signal: controller.signal,
      credentials: 'omit',
    });
    clearTimeout(timer);
    return res.ok ? 'online' : 'offline';
  } catch {
    return 'offline';
  }
};

/**
 * Session handling.
 *
 * The Sanctum token lives in an HttpOnly cookie set by the API, so it is never
 * stored in or read from JavaScript. What the browser does expose is the
 * readable `XSRF-TOKEN` cookie, which must be echoed in `X-XSRF-TOKEN` on every
 * write — that is what proves the request came from this page and not from
 * another site riding the cookie.
 */
export const XSRF_COOKIE = 'XSRF-TOKEN';
export const XSRF_HEADER = 'X-XSRF-TOKEN';

/** Session expired event: `AppContext` clears auth state when it fires. */
export const SESSION_EXPIRED_EVENT = 'dkm:session-expired';

/**
 * A 401 only means "your session died" on an endpoint that needed one. The
 * login endpoint answers 401 for wrong credentials, and treating that as an
 * expiry would make a typo look like a logout.
 */
export const isSessionLoss = (status?: number, url = ''): boolean =>
  status === 401 && !url.includes('/login');

export const readCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
};

api.interceptors.request.use((config) => {
  const csrf = readCookie(XSRF_COOKIE);
  if (csrf && config.headers) config.headers[XSRF_HEADER] = csrf;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url: string = error?.config?.url || '';
    // A 401 on an authenticated endpoint means the HttpOnly session is gone
    // (expired, revoked, or cookie dropped). Never keep showing a dashboard
    // that cannot write anything.
    if (isSessionLoss(status, url) && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  },
);

// Auth
export const login = (email: string, password: string) =>
  api.post('/login', { email, password }).then(r => r.data);

/** Re-issues the CSRF cookie when the browser dropped it but session survived. */
export const refreshCsrf = () =>
  api.get('/auth/csrf').then(r => r.data);

export const logout = () =>
  api.post('/logout').then(r => r.data);

export const getMe = () =>
  api.get('/me').then(r => r.data);

// Financial
export const getTransactions = (params?: ApiQueryParams): Promise<unknown> =>
  api.get('/financial-transactions', { params }).then(r => r.data);

export const createTransaction = (payload: ApiPayload): Promise<unknown> =>
  api.post('/financial-transactions', payload).then(r => r.data);

export const updateTransaction = (id: string | number, payload: ApiPayload): Promise<unknown> =>
  api.put(`/financial-transactions/${id}`, payload).then(r => r.data);

export const getAccounts = () =>
  api.get('/financial-accounts').then(r => r.data);

export const getBudgets = () =>
  api.get('/budget-plans').then(r => r.data);

// Donations
export const getCampaigns = () =>
  api.get('/donation-campaigns').then(r => r.data);

export const createCampaign = (payload: ApiPayload): Promise<unknown> =>
  api.post('/donation-campaigns', payload).then(r => r.data);

export const getDonorRecords = () =>
  api.get('/donor-records').then(r => r.data);

export const createDonorRecord = (payload: ApiPayload): Promise<unknown> =>
  api.post('/donor-records', payload).then(r => r.data);

// Qurban
export const getQurbanParticipants = () =>
  api.get('/qurban-participants').then(r => r.data);

export const createQurbanParticipant = (payload: ApiPayload): Promise<unknown> =>
  api.post('/qurban-participants', payload).then(r => r.data);

export const toggleQurbanDistributed = (id: string | number) =>
  api.patch(`/qurban-participants/${id}/toggle-distributed`).then(r => r.data);

// Inventory
export const getInventoryItems = () =>
  api.get('/inventory-items').then(r => r.data);

export const createInventoryItem = (payload: ApiPayload): Promise<unknown> =>
  api.post('/inventory-items', payload).then(r => r.data);

// Room bookings
export const getRoomBookings = () =>
  api.get('/room-bookings').then(r => r.data);

export const createRoomBooking = (payload: ApiPayload): Promise<unknown> =>
  api.post('/room-bookings', payload).then(r => r.data);

// Kajian
export const getKajianEvents = () =>
  api.get('/kajian-events').then(r => r.data);

// Public (no auth) — transparency endpoints
export const getPublicTransactions = () =>
  api.get('/financial-transactions/public').then(r => r.data);

export const createKajianEvent = (payload: ApiPayload): Promise<unknown> =>
  api.post('/kajian-events', payload).then(r => r.data);

// Letters
export const getLetters = () =>
  api.get('/official-letters').then(r => r.data);

export const createLetter = (payload: ApiPayload): Promise<unknown> =>
  api.post('/official-letters', payload).then(r => r.data);

// CMS
export const getArticles = () =>
  api.get('/cms-articles').then(r => r.data);

export const createArticle = (payload: ApiPayload): Promise<unknown> =>
  api.post('/cms-articles', payload).then(r => r.data);

export const updateArticle = (id: string | number, payload: ApiPayload): Promise<unknown> =>
  api.put(`/cms-articles/${id}`, payload).then(r => r.data);

export const deleteArticle = (id: string | number) =>
  api.delete(`/cms-articles/${id}`).then(r => r.data);

// Audit
export const getAuditLogs = () =>
  api.get('/audit-logs').then(r => r.data);

// Dashboard
export const getDashboardOverview = () =>
  api.get('/dashboard/overview').then(r => r.data);

export default api;
