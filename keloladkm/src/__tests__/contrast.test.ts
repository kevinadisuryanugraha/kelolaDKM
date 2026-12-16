import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Contrast contract for the colours this app actually uses.
 *
 * The bulk a11y sweep (emerald-600 -> 700, slate-400 -> 600) was done by hand;
 * nothing stopped the next edit from reintroducing a failing pair. axe only
 * ever checked the light theme, and it never looks at "permanently dark"
 * surfaces (footer, top bar, hero card) where the dark: variant never applies.
 *
 * These tests compute WCAG 2.x contrast from the real hex values, then pin the
 * pairs that appear in the UI, plus a source scan for the specific regressions
 * that already happened twice.
 */

/** Tailwind v4 palette values used by this project. */
const COLORS = {
  white: '#ffffff',
  'slate-50': '#f8fafc',
  'slate-100': '#f1f5f9',
  'slate-300': '#cbd5e1',
  'slate-400': '#90a1b9',
  'slate-500': '#62748e',
  'slate-600': '#45556c',
  'slate-700': '#314158',
  'slate-800': '#1d293d',
  'slate-900': '#0f172b',
  'slate-950': '#020618',
  'emerald-400': '#00d492',
  'emerald-500': '#00bc7d',
  'emerald-600': '#009966',
  'emerald-700': '#047857',
  'emerald-800': '#065f46',
  'emerald-950': '#002c22',
  'amber-300': '#fcd34d',
  'amber-400': '#fbbf24',
  'amber-700': '#b75000',
  'amber-800': '#92400e',
  'amber-950': '#461901',
  'red-700': '#b91c1c',
} as const;

const toRgb = (hex: string) => {
  const clean = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
};

const relativeLuminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((channel) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (fg: string, bg: string) => {
  const [a, b] = [relativeLuminance(fg), relativeLuminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};

describe('contrast maths', () => {
  it('matches the known WCAG reference values', () => {
    expect(contrast(COLORS.white, COLORS['slate-950'])).toBeCloseTo(20.1, 0);
    expect(contrast('#777777', COLORS.white)).toBeCloseTo(4.48, 1);
  });
});

describe('light theme text pairs meet WCAG AA (4.5:1)', () => {
  const pairs: Array<[string, keyof typeof COLORS, keyof typeof COLORS]> = [
    ['body copy', 'slate-900', 'white'],
    ['body copy on app background', 'slate-900', 'slate-50'],
    ['muted copy', 'slate-600', 'white'],
    ['muted copy on app background', 'slate-600', 'slate-50'],
    ['brand link', 'emerald-700', 'white'],
    ['brand link on app background', 'emerald-700', 'slate-50'],
    ['primary button label', 'white', 'emerald-700'],
    ['error text', 'red-700', 'white'],
  ];

  it.each(pairs)('%s', (_label, fg, bg) => {
    expect(contrast(COLORS[fg], COLORS[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it('amber badge label on its amber-50 background', () => {
    expect(contrast(COLORS['amber-800'], '#fffbeb')).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS['amber-700'], '#fffbeb')).toBeGreaterThanOrEqual(4.5);
  });

  it('documents why the rejected tokens are rejected', () => {
    // These are the exact values the original UI shipped with.
    expect(contrast(COLORS['emerald-600'], COLORS.white)).toBeLessThan(4.5);
    expect(contrast(COLORS.white, COLORS['emerald-600'])).toBeLessThan(4.5);
    expect(contrast(COLORS['slate-400'], COLORS.white)).toBeLessThan(4.5);
    // slate-500 squeaks past AA on pure white (4.76) but falls below it on any
    // tinted panel, which is why muted copy uses slate-600 everywhere.
    expect(contrast(COLORS['slate-500'], COLORS.white)).toBeLessThan(5);
    expect(contrast(COLORS['slate-500'], '#f1f5f9')).toBeLessThan(4.5);
    // amber-600 is the value that failed on the amber-50 badge background;
    // amber-700/800 replaced it.
    expect(contrast('#e17100', '#fffbeb')).toBeLessThan(4.5);
  });
});

describe('permanently dark surfaces keep light text', () => {
  it('footer body copy', () => {
    expect(contrast(COLORS['slate-300'], COLORS['slate-900'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS['slate-400'], COLORS['slate-900'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS['white'], COLORS['emerald-800'])).toBeGreaterThanOrEqual(4.5);
  });

  it('hero card and prayer widget', () => {
    expect(contrast(COLORS['slate-300'], COLORS['slate-950'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS['amber-300'], COLORS['slate-950'])).toBeGreaterThanOrEqual(4.5);
  });

  it('dark theme app shell', () => {
    expect(contrast(COLORS['slate-300'], COLORS['slate-900'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS['emerald-400'], COLORS['slate-900'])).toBeGreaterThanOrEqual(4.5);
    expect(contrast(COLORS['amber-300'], COLORS['slate-900'])).toBeGreaterThanOrEqual(4.5);
  });
});

describe('source scan guards the regressions that already shipped', () => {
  const srcRoot = path.resolve(__dirname, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.tsx?$/.test(entry.name)) files.push(full);
    }
  };
  walk(srcRoot);

  /**
   * Files whose background is dark in both themes, so a `dark:` variant never
   * applies and dark-only tokens render unreadable. Footer qualifies; the
   * header is only dark in its thin top strip, which is checked separately.
   */
  const permanentlyDark = ['components/common/Footer.tsx'];

  it('never puts dark-only text tokens on permanently dark surfaces', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const rel = path.relative(srcRoot, file).replaceAll('\\', '/');
      if (!permanentlyDark.includes(rel)) continue;
      const source = fs.readFileSync(file, 'utf8');
      for (const token of ['text-slate-600', 'text-slate-700', 'text-slate-800', 'text-emerald-700']) {
        if (source.includes(token)) offenders.push(`${rel}: ${token}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('never puts dark-only text tokens inside a permanently dark bar', () => {
    const header = fs.readFileSync(
      path.join(srcRoot, 'components/common/HeaderNavbar.tsx'),
      'utf8',
    );
    // The announcement strip is `bg-slate-900` in both themes.
    const darkStrip = header
      .split(String.fromCharCode(10))
      .filter((line) => line.includes('bg-slate-900') && line.includes('text-slate-'));
    expect(darkStrip.every((line) => !line.includes('text-slate-6') && !line.includes('text-slate-7'))).toBe(true);
  });

  it('never uses placeholder colours below AA in the dark theme', () => {    const offenders: string[] = [];
    for (const file of files) {
      const source = fs.readFileSync(file, 'utf8');
      if (source.includes('dark:placeholder:text-slate-500')) {
        offenders.push(path.relative(srcRoot, file).replaceAll('\\', '/'));
      }
    }
    expect(offenders).toEqual([]);
  });

  it('keeps fixed-dark surfaces on a light text tone', () => {
    // The desktop dashboard sidebar is `bg-slate-900`/`bg-slate-950` in both
    // themes, so `text-slate-600 dark:text-slate-300` resolves to the light
    // value (#45556c) on a dark surface: 2.3:1. Axe caught it on /dashboard.
    const sidebar = fs
      .readFileSync(path.join(srcRoot, 'components/dashboard/shell/DashboardSidebar.tsx'), 'utf8')
      .replaceAll('\r\n', '\n');
    const lines = sidebar.split('\n');
    const asideStart = lines.findIndex((line) => line.includes('<aside'));
    const asideEnd = lines.findIndex((line, index) => index > asideStart && line.includes('</aside>'));
    expect(asideStart).toBeGreaterThan(-1);
    expect(asideEnd).toBeGreaterThan(asideStart);

    const offenders = lines
      .slice(asideStart, asideEnd)
      .filter((line) => /text-slate-6\d\d/.test(line));
    expect(offenders).toEqual([]);
  });
});
