import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import api, {
  readCookie,
  XSRF_COOKIE,
  XSRF_HEADER,
  SESSION_EXPIRED_EVENT,
  getMe,
} from '../api/client';

/**
 * The session token must never be reachable from JavaScript again: previously
 * `localStorage.dkm_token` plus `withCredentials` meant one XSS was enough to
 * exfiltrate a working session.
 */
describe('session cookie handling', () => {
  const originalAdapter = api.defaults.adapter;
  let seenConfig: InternalAxiosRequestConfig | null = null;

  /** Stub adapter that records the outgoing config and answers 200. */
  const adapterReturning = (data: unknown): AxiosAdapter =>
    (async (config: InternalAxiosRequestConfig) => {
      seenConfig = config;
      return { data, status: 200, statusText: 'OK', headers: {}, config } as unknown as AxiosResponse;
    }) as AxiosAdapter;

  /** Stub adapter that fails the way an expired/absent cookie does. */
  const adapterFailing = (message: string): AxiosAdapter =>
    (async (config: InternalAxiosRequestConfig) => {
      throw Object.assign(new Error(message), {
        config,
        response: { status: 401, data: { success: false }, headers: {}, config },
      });
    }) as AxiosAdapter;

  beforeEach(() => {
    seenConfig = null;
    api.defaults.adapter = adapterReturning({ success: true });
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    document.cookie = `${XSRF_COOKIE}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    localStorage.clear();
  });

  it('reads the readable CSRF cookie', () => {
    document.cookie = `${XSRF_COOKIE}=abc123; path=/`;
    expect(readCookie(XSRF_COOKIE)).toBe('abc123');
  });

  it('returns null for a missing cookie', () => {
    expect(readCookie('tidak-ada')).toBeNull();
  });

  it('echoes the CSRF cookie in the request header', async () => {
    document.cookie = `${XSRF_COOKIE}=token-xyz; path=/`;
    await api.get('/me');

    expect(seenConfig.headers[XSRF_HEADER]).toBe('token-xyz');
  });

  it('never attaches a bearer token from localStorage', async () => {
    localStorage.setItem('dkm_token', 'stolen-token-value');
    await api.get('/me');

    expect(seenConfig.headers?.Authorization).toBeUndefined();
    expect(JSON.stringify(seenConfig.headers)).not.toContain('stolen-token-value');
  });

  it('sends no CSRF header when the cookie is absent', async () => {
    await api.get('/me');

    expect(seenConfig.headers?.[XSRF_HEADER]).toBeUndefined();
  });

  it('announces an expired session on 401', async () => {
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);

    api.defaults.adapter = adapterFailing('Unauthenticated');

    await expect(getMe()).rejects.toBeTruthy();
    expect(listener).toHaveBeenCalledTimes(1);

    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });

  it('does not announce expiry for a failed login attempt', async () => {
    const listener = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, listener);

    api.defaults.adapter = adapterFailing('Invalid credentials');

    await expect(api.post('/login', { email: 'a@b.c', password: 'x' })).rejects.toBeTruthy();
    expect(listener).not.toHaveBeenCalled();

    window.removeEventListener(SESSION_EXPIRED_EVENT, listener);
  });
});
