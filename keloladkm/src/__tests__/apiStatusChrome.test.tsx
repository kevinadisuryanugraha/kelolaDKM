import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';

vi.mock('../../src/data/mockData', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../data/mockData')>();
  return { ...actual, MASJID_INFO: { ...actual.MASJID_INFO, name: 'Masjid Uji' } };
});

import { ApiStatusBanner } from '../components/dashboard/shell/ApiStatusBanner';
import { DashboardStatusBar } from '../components/dashboard/shell/DashboardStatusBar';
import { BACKEND_STATUS_LABEL } from '../hooks/useBackendStatus';

afterEach(cleanup);

const root = path.resolve(__dirname, '../..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

describe('the dashboard chrome reports the measured API state', () => {
  it('renders the probe result instead of a hardcoded "Connected"', () => {
    render(<DashboardStatusBar roleLabel="Bendahara" status="offline" />);
    expect(screen.getByText(BACKEND_STATUS_LABEL.offline)).toBeTruthy();
    expect(screen.queryByText(/connected/i)).toBeNull();
  });

  it('still names the role and the app version', () => {
    render(<DashboardStatusBar roleLabel="Bendahara DKM" status="online" />);
    expect(screen.getByText('Bendahara DKM')).toBeTruthy();
    expect(screen.getByText(/v2\.4\.0/)).toBeTruthy();
  });
});

describe('the offline banner', () => {
  it('stays out of the way while the state is unknown or online', () => {
    const { container: unknown } = render(<ApiStatusBanner status="unknown" onRetry={() => {}} />);
    expect(unknown.textContent).toBe('');
    cleanup();
    const { container: online } = render(<ApiStatusBanner status="online" onRetry={() => {}} />);
    expect(online.textContent).toBe('');
  });

  it('says the writes are local when the API is offline', () => {
    render(<ApiStatusBanner status="offline" onRetry={() => {}} />);
    const banner = screen.getByRole('status');
    expect(banner.textContent).toContain('Server API belum terjangkau');
    expect(banner.textContent).toContain('hanya tersimpan di perangkat ini');
    // Must not claim a write reached the server.
    expect(banner.textContent).not.toMatch(/berhasil disimpan|tersinkron|tersimpan di server/i);
  });

  it('offers a retry instead of pretending a reload fixes the data', () => {
    const onRetry = vi.fn();
    render(<ApiStatusBanner status="offline" onRetry={onRetry} />);
    fireEvent.click(screen.getByRole('button', { name: /Periksa lagi/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('source guards', () => {
  it('no shell file prints an unverified connection claim', () => {
    for (const file of [
      'src/components/dashboard/shell/DashboardStatusBar.tsx',
      'src/components/dashboard/shell/DashboardHeader.tsx',
    ]) {
      const source = read(file);
      expect(source, file).not.toMatch(/>\s*Connected\s*</);
      expect(source, file).not.toMatch(/LIVE SYNC/i);
    }
  });

  it('the banner is mounted by the dashboard shell', () => {
    expect(read('src/components/dashboard/DashboardMain.tsx')).toContain('<ApiStatusBanner');
  });
});
