import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup } from '@testing-library/react';

/**
 * Regression guard for a real bug found while testing the cookie session in a
 * browser: reloading /dashboard while holding only the HttpOnly cookie bounced
 * the user to /login, because the auth guard ran on the first paint while
 * `getMe()` was still in flight. The fix introduced `authReady`, and this test
 * pins the contract: no redirect (and no "not authenticated" verdict) before
 * the restore settles.
 */
const { getMeMock, isDemoModeEnabledMock, logoutMock } = vi.hoisted(() => ({
  getMeMock: vi.fn(),
  isDemoModeEnabledMock: vi.fn(),
  logoutMock: vi.fn(),
}));

vi.mock('../api/client', () => ({
  getMe: getMeMock,
  logout: logoutMock,
  SESSION_EXPIRED_EVENT: 'dkm:session-expired',
  API_BASE_URL: 'http://localhost:8000/api',
  XSRF_COOKIE: 'XSRF-TOKEN',
  readCookie: () => null,
}));

vi.mock('../lib/demoMode', () => ({
  isDemoModeEnabled: isDemoModeEnabledMock,
  demoSeed: <T,>(value: T): T => value,
}));

import { AppProvider, useApp } from '../context/AppContext';

const Probe = () => {
  const { authReady, isAuthenticated, authUser } = useApp();
  return (
    <div>
      <span data-testid="ready">{String(authReady)}</span>
      <span data-testid="authed">{String(isAuthenticated)}</span>
      <span data-testid="user">{authUser?.name ?? '-'}</span>
    </div>
  );
};

const renderProbe = () =>
  render(
    <AppProvider>
      <Probe />
    </AppProvider>,
  );

describe('cookie session restore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isDemoModeEnabledMock.mockReturnValue(false);
    localStorage.clear();
  });

  afterEach(() => cleanup());

  it('waits for getMe() before declaring the visitor unauthenticated', async () => {
    getMeMock.mockResolvedValue({
      data: { id: 3, name: 'H. Rahmat Hidayat', role: 'bendahara' },
    });

    renderProbe();

    // First paint: restore is still running, so the guard must not act yet.
    expect(screen.getByTestId('ready').textContent).toBe('false');
    expect(screen.getByTestId('authed').textContent).toBe('false');

    await waitFor(() => {
      expect(screen.getByTestId('ready').textContent).toBe('true');
    });
    expect(screen.getByTestId('authed').textContent).toBe('true');
    expect(screen.getByTestId('user').textContent).toBe('H. Rahmat Hidayat');
  });

  it('marks the session ready even when the cookie is gone', async () => {
    getMeMock.mockRejectedValue(new Error('401 Unauthorized'));

    renderProbe();

    await waitFor(() => {
      expect(screen.getByTestId('ready').textContent).toBe('true');
    });
    expect(screen.getByTestId('authed').textContent).toBe('false');
  });

  it('keeps demo sessions out of localStorage in production builds', async () => {
    getMeMock.mockResolvedValue({ data: { id: 1, name: 'Demo', role: 'ketua_dkm' } });

    renderProbe();

    await waitFor(() => {
      expect(screen.getByTestId('authed').textContent).toBe('true');
    });
    expect(localStorage.getItem('dkm_demoAuthUser')).toBeNull();
    expect(Object.keys(localStorage).some((key) => /token/i.test(key))).toBe(false);
  });
});
