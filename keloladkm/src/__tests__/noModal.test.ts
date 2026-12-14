import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * "No modal" architecture guard.
 *
 * Every workflow that used to be an overlay — donation form, zakat payment,
 * document export, dashboard quick actions — is now a real page or an inline
 * workspace panel. Overlays were the source of a whole class of bugs here:
 * the URL never matched what the visitor was looking at, the back button left
 * the site, focus escaped behind the sheet, and the scroll lock leaked when a
 * route changed while a dialog was open.
 *
 * This test fails as soon as a modal creeps back in.
 */
const root = path.resolve(__dirname, '..', '..');
const SRC = path.join(root, 'src');

const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(tsx|ts)$/.test(entry.name) ? [full] : [];
  });

const FILES = walk(SRC).filter((file) => !file.includes(`${path.sep}__tests__${path.sep}`));

describe('no modal architecture', () => {
  it('has no dialog overlay markup left in the app', () => {
    const offenders: string[] = [];
    for (const file of FILES) {
      const source = fs.readFileSync(file, 'utf8');
      const rel = path.relative(root, file);
      if (/role=["']dialog["']/.test(source)) offenders.push(`${rel}: role="dialog"`);
      if (/aria-modal/.test(source) && !/no aria-modal/.test(source)) offenders.push(`${rel}: aria-modal`);
      if (/fixed inset-0/.test(source)) offenders.push(`${rel}: fixed inset-0`);
    }
    expect(offenders).toEqual([]);
  });

  it('has no dialog helper or modal component left in the tree', () => {
    const names = FILES.map((file) => path.relative(root, file));
    expect(names).not.toContain(path.join('src', 'hooks', 'useDialogA11y.ts'));
    expect(names).not.toContain(path.join('src', 'components', 'common', 'ExportModal.tsx'));
    expect(names).not.toContain(path.join('src', 'components', 'common', 'LoginModal.tsx'));
  });

  it('routes the transaction steps as real pages', async () => {
    const routes = await import('../lib/routes');
    expect(routes.SUB_TO_PATH.donation_checkout).toBe('/donasi/bayar');
    expect(routes.SUB_TO_PATH.zakat_payment).toBe('/zakat/bayar');
    expect(routes.SUB_TO_PATH.document_export).toBe('/unduh');
    // Each path must resolve back to its sub-tab, otherwise a deep link lands
    // on the home page (RouteSync normalises unknown paths to '/').
    expect(routes.PATH_TO_SUB['/donasi/bayar']).toBe('donation_checkout');
    expect(routes.PATH_TO_SUB['/zakat/bayar']).toBe('zakat_payment');
    expect(routes.PATH_TO_SUB['/unduh']).toBe('document_export');
  });

  it('keeps the transactional steps out of the sitemap and the no-JS nav', async () => {
    const { NON_INDEXABLE_PATHS } = await import('../lib/routes');
    expect([...NON_INDEXABLE_PATHS]).toEqual(
      expect.arrayContaining(['/login', '/dashboard', '/donasi/bayar', '/zakat/bayar', '/unduh']),
    );

    const prerender = fs.readFileSync(path.join(root, 'scripts', 'prerender-seo.mjs'), 'utf8');
    expect(prerender).toMatch(/NON_INDEXABLE_PATHS/);
    expect(prerender).toMatch(/const PRIVATE_PATHS = NON_INDEXABLE_PATHS/);
  });

  it('gives every public route prerenderable content', async () => {
    const { ROUTE_CONTENT } = await import('../lib/routeContent');
    const { SUB_TO_PATH, NON_INDEXABLE_PATHS, SECTION_META } = await import('../lib/routes');

    for (const [sub, route] of Object.entries(SUB_TO_PATH)) {
      if (!SECTION_META[sub]) continue;
      if (NON_INDEXABLE_PATHS.has(route)) continue;
      expect(ROUTE_CONTENT[route], `missing prerender content for ${route}`).toBeTruthy();
    }
  });
});
