import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup, act } from '@testing-library/react';

/**
 * A 401 in the middle of a dashboard action used to fire an event nobody
 * listened to: the page reloaded to /login with no explanation and the user's
 * half-filled form vanished. The contract now is: a live session ends -> the
 * login screen says so; an anonymous visitor is never told a session "expired".
 */
const { getMeMock, logoutMock, readCookieMock } = vi.hoisted(() => ({
  getMeMock: vi.fn(),
  logoutMock: vi.fn(),
  readCookieMock: vi.fn(),
}));

vi.mock('../api/client', () => ({
  getMe: getMeMock,
  logout: logoutMock,
  SESSION_EXPIRED_EVENT: 'dkm:session-expired',
  API_BASE_URL: 'http://localhost:8000/api',
  XSRF_COOKIE: 'XSRF-TOKEN',
  readCookie: readCookieMock,
}));

vi.mock('../lib/demoMode', () => ({
  isDemoModeEnabled: () => false,
  demoSeed: <T,>(value: T): T => value,
}));

import { AppProvider, useApp } from '../context/AppContext';

const Probe = () => {
  const { sessionExpired, dismissSessionExpired, login, isAuthenticated, authReady } = useApp();
  return (
    <div>
      <span data-testid="ready">{String(authReady)}</span>
      <span data-testid="expired">{String(sessionExpired)}</span>
      <span data-testid="authed">{String(isAuthenticated)}</span>
      <button type="button" onClick={dismissSessionExpired}>
        dismiss
      </button>
      <button type="button" onClick={() => login({ id: 'u-1', name: 'H. Rahmat Hidayat', email: 'rahmat@dkm.id', phone: '', role: 'bendahara' })}>
        sign-in
      </button>
    </div>
  );
};

const renderProbe = () =>
  render(
    <AppProvider>
      <Probe />
    </AppProvider>,
  );

const expire = () =>
  act(() => {
    window.dispatchEvent(new CustomEvent('dkm:session-expired'));
  });

const signedIn = async () => {
  getMeMock.mockResolvedValue({ data: { id: 1, name: 'Bendahara', role: 'bendahara' } });
  renderProbe();
  await waitFor(() => expect(screen.getByTestId('authed').textContent).toBe('true'));
};

describe('session expiry UX', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    readCookieMock.mockReturnValue(null);
  });

  afterEach(() => cleanup());

  it('flags expiry when a returning visitor still holds a session cookie', async () => {
    // Reload after the server dropped the session: no auth state yet, but the
    // readable CSRF cookie proves the visitor expected a live session.
    readCookieMock.mockReturnValue('csrf-value');
    getMeMock.mockRejectedValue({ response: { status: 401 } });
    renderProbe();
    await waitFor(() => expect(screen.getByTestId('ready').textContent).toBe('true'));

    expire();

    await waitFor(() => expect(screen.getByTestId('expired').textContent).toBe('true'));
    expect(screen.getByTestId('authed').textContent).toBe('false');
  });

  it('never tells an anonymous visitor that their session expired', async () => {
    getMeMock.mockResolvedValue({ data: null });
    renderProbe();
    await waitFor(() => expect(screen.getByTestId('ready').textContent).toBe('true'));

    expire();

    await waitFor(() => expect(screen.getByTestId('authed').textContent).toBe('false'));
    expect(screen.getByTestId('expired').textContent).toBe('false');
  });

  it('flags expiry and drops auth when a live session is rejected', async () => {
    await signedIn();

    expire();

    await waitFor(() => expect(screen.getByTestId('expired').textContent).toBe('true'));
    expect(screen.getByTestId('authed').textContent).toBe('false');
  });

  it('clears the notice after a successful login and on dismiss', async () => {
    await signedIn();
    expire();
    await waitFor(() => expect(screen.getByTestId('expired').textContent).toBe('true'));

    act(() => {
      screen.getByText('sign-in').click();
    });
    await waitFor(() => expect(screen.getByTestId('expired').textContent).toBe('false'));
    expect(screen.getByTestId('authed').textContent).toBe('true');

    expire();
    await waitFor(() => expect(screen.getByTestId('expired').textContent).toBe('true'));

    act(() => {
      screen.getByText('dismiss').click();
    });
    await waitFor(() => expect(screen.getByTestId('expired').textContent).toBe('false'));
  });
});
