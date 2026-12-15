/**
 * Regression guard for the axe `heading-order` finding of 15 Des 2026.
 *
 * The deployed site failed exactly one accessibility rule, on every public
 * route: a heading run started at <h3> (or <h4>) right after the page's <h1>.
 * Causes were spread across components — the navbar brand was an <h1>
 * competing with the page title, the footer started at <h3>, staff cards used
 * <h4> under an <h2>, and the About page jumped straight to <h3>.
 *
 * The browser audit (axe-core 4.12.1 against the real build) remains the
 * authority. This test pins the structural part that regressed, component by
 * component, because rendering the whole AppShell in jsdom does not reliably
 * mount the lazy sections — a green run there would prove nothing.
 *
 * Rules asserted per component:
 *   1. the first heading is h1 or h2 — never h3+, which is exactly what axe
 *      flags when a section opens two levels below the page title;
 *   2. no heading skips a level inside the component.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import React from 'react';

import { AboutSection } from '../components/public/AboutSection';
import { OrganizationStructure } from '../components/public/OrganizationStructure';
import { ImamMuadzinKhatib } from '../components/public/ImamMuadzinKhatib';
import { DownloadsFAQContactPage } from '../components/public/DownloadsFAQContactPage';
import { Footer } from '../components/common/Footer';

// Footer memakai konteks app + i18n; cukup di-stub, yang diuji hierarki heading.
vi.mock('../context/AppContext', () => ({
  useApp: () => ({ setPublicSubTab: () => {}, activeAppTab: 'public', isAuthenticated: false }),
}));
vi.mock('../i18n/I18nContext', () => ({
  useI18n: () => ({ t: (key: string) => key, language: 'id' }),
}));

const CASES: Array<[string, React.FC]> = [
  ['AboutSection (/tentang)', AboutSection],
  ['OrganizationStructure (/struktur)', OrganizationStructure],
  ['ImamMuadzinKhatib (/pengurus)', ImamMuadzinKhatib],
  ['DownloadsFAQContactPage (/faq-kontak)', DownloadsFAQContactPage],
  ['Footer (semua rute)', Footer],
];

const headingsIn = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((heading) => ({
    level: Number(heading.tagName.slice(1)),
    text: (heading.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 60),
  }));

describe('aksesibilitas — hierarki heading komponen publik', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  afterEach(() => {
    cleanup();
  });

  it.each(CASES)('%s membuka heading pada level yang sah tanpa lompatan', (_name, Component) => {
    const { container } = render(<Component />);
    const headings = headingsIn(container);

    expect(headings.length).toBeGreaterThan(0);

    const first = headings[0];
    expect(
      first.level,
      `heading pertama "${first.text}" memakai h${first.level}; halaman sudah punya h1, jadi bagian ini harus dibuka dengan h2`,
    ).toBeLessThanOrEqual(2);

    const skips: string[] = [];
    let previous = 0;
    for (const heading of headings) {
      if (previous > 0 && heading.level > previous + 1) {
        skips.push(`h${previous} → h${heading.level} ("${heading.text}")`);
      }
      previous = heading.level;
    }
    expect(skips, `lompatan level heading: ${skips.join('; ')}`).toEqual([]);
  });
});
