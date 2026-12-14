import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';

// ── Hoisted mocks (shared with vi.mock factories) ──
const { loginMock, showToastMock, setCurrentRoleMock, apiLoginMock, isDemoModeEnabledMock } = vi.hoisted(() => ({
  loginMock: vi.fn(),
  showToastMock: vi.fn(),
  setCurrentRoleMock: vi.fn(),
  apiLoginMock: vi.fn(),
  isDemoModeEnabledMock: vi.fn(),
}));

vi.mock('../context/AppContext', () => ({
  useApp: () => ({
    login: loginMock,
    showToast: showToastMock,
    setCurrentRole: setCurrentRoleMock,
    setPublicSubTab: vi.fn(),
  }),
}));

vi.mock('../i18n/I18nContext', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}));

vi.mock('../api/client', () => ({
  login: apiLoginMock,
  API_BASE_URL: 'http://localhost:8000/api',
  // The status badge must be measurable; tests pin it to a known state.
  checkBackendStatus: async () => 'offline',
}));

vi.mock('../lib/demoMode', () => ({
  isDemoModeEnabled: isDemoModeEnabledMock,
}));

import { LoginPage } from '../components/auth/LoginPage';

const fillAndSubmit = async (email: string, password: string) => {
  const emailInput = document.querySelector('input[type="email"]') as HTMLInputElement;
  const passwordInput = document.querySelector('input[type="password"]') as HTMLInputElement;
  fireEvent.change(emailInput, { target: { value: email } });
  fireEvent.change(passwordInput, { target: { value: password } });
  const form = emailInput.closest('form') as HTMLFormElement;
  fireEvent.submit(form);
  await waitFor(() => expect(screen.queryByText('loginPage.submit')).toBeTruthy());
};

const fillAndSubmitAndWaitForSettle = async (email: string, password: string) => {
  const emailInput = document.querySelector('input[type="email"]') as HTMLInputElement;
  const passwordInput = document.querySelector('input[type="password"]') as HTMLInputElement;
  fireEvent.change(emailInput, { target: { value: email } });
  fireEvent.change(passwordInput, { target: { value: password } });
  const form = emailInput.closest('form') as HTMLFormElement;
  fireEvent.submit(form);
};

describe('LoginPage security — mock login must never bypass the API in production', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: API rejects credentials (backend unreachable or invalid creds).
    apiLoginMock.mockRejectedValue({
      response: { data: { message: 'Kredensial tidak valid.' } },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('PRODUCTION (demo disabled): failed API login does NOT create a local session', async () => {
    isDemoModeEnabledMock.mockReturnValue(false);

    render(<LoginPage />);
    await fillAndSubmitAndWaitForSettle('ketua@masjidnuruliman.or.id', 'password123');

    await waitFor(() => {
      expect(loginMock).not.toHaveBeenCalled();
    });
    expect(showToastMock).not.toHaveBeenCalled();
    // User must see an error instead of a silent mock session.
    await waitFor(() => {
      expect(screen.getByText('Autentikasi Tidak Berhasil')).toBeTruthy();
    });
  });

  it('PRODUCTION (demo disabled): unreachable API blames the network, not the password', async () => {
    isDemoModeEnabledMock.mockReturnValue(false);
    // Axios rejects network failures without a `response` object.
    apiLoginMock.mockRejectedValue({ code: 'ERR_NETWORK', message: 'Network Error' });

    render(<LoginPage />);
    await fillAndSubmitAndWaitForSettle('bendahara@masjidnuruliman.or.id', 'password123');

    await waitFor(() => {
      expect(screen.getByText(/Server tidak merespons/i)).toBeTruthy();
    });
    expect(screen.queryByText(/Kredensial tidak valid/i)).toBeNull();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('PRODUCTION (demo disabled): unknown email + known demo password does NOT create a session', async () => {
    isDemoModeEnabledMock.mockReturnValue(false);

    render(<LoginPage />);
    await fillAndSubmitAndWaitForSettle('penyerang@contoh.com', 'password123');

    await waitFor(() => {
      expect(loginMock).not.toHaveBeenCalled();
    });
  });

  it('DEMO MODE (enabled): mock login is allowed so the preview works without backend', async () => {
    isDemoModeEnabledMock.mockReturnValue(true);

    render(<LoginPage />);
    await fillAndSubmitAndWaitForSettle('ketua@masjidnuruliman.or.id', 'password123');

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalled();
    });
    // login(user) — the session token is an HttpOnly cookie, never passed here.
    const [user] = loginMock.mock.calls[0];
    expect(user.role).toBe('ketua_dkm');
  });

  it('PRODUCTION (demo disabled): demo quick-fill selector buttons are hidden', () => {
    isDemoModeEnabledMock.mockReturnValue(false);

    render(<LoginPage />);
    expect(screen.queryByText(/Pilih Cepat Akun Pengurus DKM/i)).toBeNull();
    expect(screen.queryByText('H. Hamdani')).toBeNull();
  });

  it('DEMO MODE (enabled): demo quick-fill selector buttons are visible', () => {
    isDemoModeEnabledMock.mockReturnValue(true);

    render(<LoginPage />);
    expect(screen.getByText(/Pilih Cepat Akun Pengurus DKM/i)).toBeTruthy();
  });
});
