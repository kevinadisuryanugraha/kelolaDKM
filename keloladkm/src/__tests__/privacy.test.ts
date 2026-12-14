import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { NON_INDEXABLE_PATHS, SECTION_META, SUB_TO_PATH } from '../lib/routes';
import { ROUTE_CONTENT } from '../lib/routeContent';

const root = path.resolve(__dirname, '..', '..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

/**
 * UU No. 27 Tahun 2022 (PDP) needs an information notice and a consent step.
 * Without them the donation forms stored phone numbers and transfer proofs with
 * no stated purpose, retention period, or way to ask for deletion.
 */
describe('privacy notice', () => {
  it('has a real, indexable route', () => {
    expect(SUB_TO_PATH.privacy).toBe('/kebijakan-privasi');
    expect(NON_INDEXABLE_PATHS.has('/kebijakan-privasi')).toBe(false);
    expect(SECTION_META.privacy.title).toMatch(/Privasi/i);
  });

  it('is prerendered with real content', () => {
    const content = ROUTE_CONTENT['/kebijakan-privasi'];
    expect(content).toBeDefined();
    expect(content.sections.length).toBeGreaterThan(2);
  });

  it('states purpose, visibility, retention and rights', () => {
    const page = read('src/components/public/PrivacyPolicyPage.tsx');
    expect(page).toMatch(/UU No\. 27 Tahun 2022/);
    expect(page).toMatch(/tidak memakai Google Analytics/);
    expect(page).toMatch(/Nomor telepon|nomor telepon/);
    expect(page).toMatch(/penghapusan/i);
    // The notice must not promise full compliance the DKM has not established.
    expect(page).toMatch(/masih perlu menetapkan penanggung jawab/);
  });

  it('is reachable from the footer', () => {
    const footer = read('src/components/common/Footer.tsx');
    expect(footer).toMatch(/footer\.links\.privacy/);
    const en = read('src/i18n/en.ts');
    const id = read('src/i18n/id.ts');
    expect(en).toMatch(/privacy: 'Privacy Policy'/);
    expect(id).toMatch(/privacy: 'Kebijakan Privasi'/);
  });
});

describe('donation and zakat consent', () => {
  const forms = [
    { file: 'src/components/public/DonationCheckoutPage.tsx', id: 'donation-consent' },
    { file: 'src/components/public/ZakatPaymentPage.tsx', id: 'zakat-consent' },
  ];

  for (const form of forms) {
    it(`${form.file} blocks submit until consent is given`, () => {
      const src = read(form.file);
      expect(src).toContain(`id="${form.id}"`);
      expect(src).toMatch(/if \(!consent\)/);
      expect(src).toMatch(/setConsentError\(true\)/);
      expect(src).toMatch(/Kebijakan Privasi/);
      // Consent must come before the record is created, not after.
      const submitIndex = src.indexOf('if (!consent)');
      const writeIndex = src.indexOf('addDonorRecord(');
      expect(submitIndex).toBeGreaterThan(-1);
      expect(writeIndex).toBeGreaterThan(submitIndex);
    });
  }
});
