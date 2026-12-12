import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

import App from '../App';
import { AppShell } from '../App';

/** MemoryRouter does not touch window.location — probe the router location. */
const Probe = () => {
  const location = useLocation();
  return <div data-testid="route-probe" data-path={location.pathname + location.search} />;
};

const renderShellAt = (entry: string) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <AppShell />
      <Probe />
    </MemoryRouter>,
  );

const probePath = () =>
  document.querySelector<HTMLDivElement>('[data-testid="route-probe"]')?.dataset.path ?? '';

const BASE_TITLE_PART = 'Masjid Jami Nurul Iman';

describe('public routing — canonical paths, deep links, legacy redirects, meta titles', () => {
  beforeEach(() => {
    localStorage.clear();
    document.title = '';
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
  });

  it('deep link /kajian renders the kajian page with its own <title>', async () => {
    renderShellAt('/kajian');

    await waitFor(
      () => {
        expect(screen.getByText('Jadwal Kajian Islami Nurul Iman')).toBeTruthy();
      },
      { timeout: 5000 },
    );
    expect(document.title).toContain('Jadwal Kajian');
    expect(document.title).toContain(BASE_TITLE_PART);
    expect(probePath()).toBe('/kajian');
  });

  it('legacy /?tab=public&sub=kajian is normalized to /kajian and renders the section', async () => {
    renderShellAt('/?tab=public&sub=kajian');

    await waitFor(
      () => {
        expect(screen.getByText('Jadwal Kajian Islami Nurul Iman')).toBeTruthy();
      },
      { timeout: 5000 },
    );
    expect(probePath()).toBe('/kajian');
  });

  it('unknown path /xyz falls back to public home and normalizes to /', async () => {
    renderShellAt('/xyz');

    await waitFor(
      () => {
        expect(screen.getByText('Pemberdayaan Ummat')).toBeTruthy();
      },
      { timeout: 5000 },
    );
    expect(probePath()).toBe('/');
  });

  it('unauthenticated /dashboard redirects to /login', async () => {
    renderShellAt('/dashboard');

    await waitFor(
      () => {
        expect(probePath()).toBe('/login');
      },
      { timeout: 5000 },
    );
  });
});

describe('BrowserRouter production entry (default App export) — real history integration', () => {
  beforeEach(() => {
    localStorage.clear();
    document.title = '';
    window.history.replaceState({}, '', '/');
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, '', '/');
  });

  it('renders the public home at /', async () => {
    render(<App />);
    await waitFor(
      () => {
        expect(screen.getByText('Pemberdayaan Ummat')).toBeTruthy();
      },
      { timeout: 5000 },
    );
    expect(window.location.pathname).toBe('/');
  });

  it('deep link /kajian works through the real browser history', async () => {
    window.history.replaceState({}, '', '/kajian');
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByText('Jadwal Kajian Islami Nurul Iman')).toBeTruthy();
      },
      { timeout: 5000 },
    );
    expect(window.location.pathname).toBe('/kajian');
  });

  it('clicking nav buttons updates the URL (deep-linkable sections)', async () => {
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByText('Pemberdayaan Ummat')).toBeTruthy();
      },
      { timeout: 5000 },
    );

    const kajianButtons = await screen.findAllByRole('button', { name: 'Kajian' }, { timeout: 5000 });
    fireEvent.click(kajianButtons[0]);

    await waitFor(
      () => {
        expect(window.location.pathname).toBe('/kajian');
      },
      { timeout: 5000 },
    );
  });

  it('browser back button returns to the previous section', async () => {
    render(<App />);

    await waitFor(
      () => {
        expect(screen.getByText('Pemberdayaan Ummat')).toBeTruthy();
      },
      { timeout: 5000 },
    );

    const kajianButtons = await screen.findAllByRole('button', { name: 'Kajian' }, { timeout: 5000 });
    fireEvent.click(kajianButtons[0]);
    await waitFor(() => expect(window.location.pathname).toBe('/kajian'), { timeout: 5000 });

    window.history.back();

    await waitFor(() => expect(window.location.pathname).toBe('/'), { timeout: 5000 });
    await waitFor(
      () => {
        expect(screen.getByText('Pemberdayaan Ummat')).toBeTruthy();
      },
      { timeout: 5000 },
    );
  });
});
