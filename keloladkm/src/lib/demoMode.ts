/**
 * Demo mode allows the frontend to run without the Laravel backend.
 *
 * - Enabled automatically in development (`vite dev`).
 * - Can be explicitly enabled in production builds via `VITE_DEMO_MODE=true`.
 * - OFF by default in production builds.
 */
export const isDemoModeEnabled = (): boolean =>
  import.meta.env.DEV === true || import.meta.env.VITE_DEMO_MODE === 'true';

/**
 * Seeds a state slice with mock data ONLY in demo mode.
 *
 * Production builds must start empty: mock figures rendered as real mosque
 * finances, donor counts or cash balances are a trust failure, not a cosmetic
 * bug. Empty state is honest; fabricated state is not.
 */
export function demoSeed<T>(mock: T[]): T[] {
  return isDemoModeEnabled() ? mock : [];
}
