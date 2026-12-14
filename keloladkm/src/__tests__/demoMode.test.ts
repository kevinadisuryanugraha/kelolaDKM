import { describe, it, expect, vi, afterEach } from 'vitest';

describe('demoMode — production builds must not seed mock mosque data', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('returns an empty array when demo mode is off (production build)', async () => {
    vi.stubEnv('DEV', false as any);
    vi.stubEnv('VITE_DEMO_MODE', 'false');
    vi.resetModules();

    const { demoSeed, isDemoModeEnabled } = await import('../lib/demoMode');

    expect(isDemoModeEnabled()).toBe(false);
    expect(demoSeed([{ id: 'MOCK/001', amount: 9_108_454 }])).toEqual([]);
  });

  it('keeps the seed when demo mode is explicitly enabled', async () => {
    vi.stubEnv('DEV', false as any);
    vi.stubEnv('VITE_DEMO_MODE', 'true');
    vi.resetModules();

    const { demoSeed } = await import('../lib/demoMode');

    expect(demoSeed([{ id: 'DEMO/001' }])).toHaveLength(1);
  });
});
