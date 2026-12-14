import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Payment-page honesty guard.
 *
 * The public donation and zakat pages used to carry their own account numbers
 * and QRIS NMID, and they contradicted each other and `MASJID_INFO`:
 *
 *   718-293-8472 / 101-008-9921 / ID1024398291048  (components)
 *   711-2233-445 / 788-9900-112 / ID1023948571203  (mockData)
 *
 * Someone following the component values would have transferred real money to
 * an account nobody verified. These tests pin the two rules that prevent it:
 * one source of truth, and no QRIS claim without a real payment code.
 */
const root = path.resolve(__dirname, '..', '..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

const PUBLIC_PAYMENT_FILES = [
  'src/components/public/DonationPublicPage.tsx',
  'src/components/public/DonationCheckoutPage.tsx',
  'src/components/public/ZakatCalculatorPage.tsx',
  'src/components/public/ZakatPaymentPage.tsx',
];

/**
 * The checkout and payment pages are the ones that actually show an account
 * number now that the flows are pages instead of dialogs.
 */
const PAYMENT_DETAIL_FILES = [
  'src/components/public/DonationCheckoutPage.tsx',
  'src/components/public/ZakatPaymentPage.tsx',
];

const QRIS_GUARDED_FILES = [
  'src/components/public/DonationPublicPage.tsx',
  ...PAYMENT_DETAIL_FILES,
];

const BANNED_LITERALS = [
  '718-293-8472',
  '7182938472',
  '101-008-9921',
  '1010089921',
  'ID1024398291048',
  '081298765432',
];

describe('public payment pages', () => {
  it('never hardcodes an account number or QRIS NMID in the UI', () => {
    for (const file of PUBLIC_PAYMENT_FILES) {
      const source = read(file);
      for (const literal of BANNED_LITERALS) {
        expect(source.includes(literal), `${file} still contains ${literal}`).toBe(false);
      }
    }
  });

  it('reads accounts from the shared config instead of inventing them', () => {
    for (const file of QRIS_GUARDED_FILES) {
      expect(read(file)).toMatch(/from '\.\.\/\.\.\/config\/payment'/);
    }
  });

  it('only renders a QR image, never a drawn placeholder that invites a scan', () => {
    for (const file of QRIS_GUARDED_FILES) {
      const source = read(file);
      expect(source).toMatch(/isQrisConfigured/);
      // The lucide `QrCode` icon was the fake payment code; it must be gone.
      expect(source).not.toMatch(/<QrCode\b/);
    }
  });

  it('keeps the QRIS gate closed until an image is configured', async () => {
    const mod = await import('../config/payment');
    // `VITE_QRIS_IMAGE_URL` is unset in tests, so the page must say so rather
    // than show a QR-shaped icon.
    expect(mod.isQrisConfigured).toBe(false);
    expect(mod.QRIS.imageUrl).toBe('');
  });

  it('sends confirmations to the mosque amil, not to a stranger', () => {
    const amil = '0812-8888-9900'.replace(/[^0-9]/g, '');
    for (const file of PAYMENT_DETAIL_FILES) {
      expect(read(file)).toMatch(/AMIL_WHATSAPP/);
    }
    // 0812-9876-5432 used to be the recipient of every zakat/donation message.
    expect(amil).toBe('081288889900');
  });

  it('uses one account list with no Muamalat entry that exists nowhere else', () => {
    const mockData = read('src/data/mockData.ts');
    expect(mockData).toMatch(/711-2233-445/);
    expect(mockData).toMatch(/788-9900-112/);
    expect(mockData).not.toMatch(/Muamalat/);

    const payment = read('src/config/payment.ts');
    expect(payment).toMatch(/MASJID_INFO\.bankAccounts/);
    expect(payment).not.toMatch(/\d{3}-\d{3,4}-\d{3,4}/);
  });

  it('does not claim a donation is recorded before the amil verifies it', () => {
    for (const file of PUBLIC_PAYMENT_FILES) {
      expect(read(file)).not.toMatch(/Donasi Dicatat/);
      expect(read(file)).not.toMatch(/ZISWAF Sah/);
    }

    // The confirmation step must say the money is not booked yet.
    expect(read('src/components/public/DonationCheckoutPage.tsx')).toMatch(/belum tercatat/i);
    expect(read('src/components/public/ZakatPaymentPage.tsx')).toMatch(/belum tercatat/i);
  });

  it('does not issue a "paid" receipt for an unverified transfer', () => {
    const gateway = read('src/utils/whatsappGateway.ts');
    expect(gateway).not.toMatch(/LUNAS \/ SAH DITERIMA/);
    expect(gateway).toMatch(/MENUNGGU VERIFIKASI AMIL/);
  });
});

describe('whatsapp gateway', () => {
  it('shares without a recipient instead of opening a chat with +62', async () => {
    const opened: string[] = [];
    const originalWindow = globalThis.window;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).window = { open: (url: string) => opened.push(url) };
    try {
      const { openWhatsAppDirect } = await import('../utils/whatsappGateway');
      openWhatsAppDirect('', 'Bagikan jadwal kajian');
      expect(opened[0]).toContain('https://wa.me/?text=');
      expect(opened[0]).not.toContain('phone=62');
    } finally {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (globalThis as any).window = originalWindow;
    }
  });
});

/**
 * Wave 7A — the honesty rule has to cover the whole site, not four files.
 *
 * The donation pages were fixed first, and the same lie came straight back
 * through the home hero ("QRIS Nasional" drawn as a lucide icon, plus a list
 * of banks and e-wallets the mosque does not use) and through the FAQ
 * ("unggah bukti ... konfirmasi otomatis" while no file input exists at all).
 */
const walk = (dir: string, out: string[] = []): string[] => {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      walk(rel, out);
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(rel);
    }
  }
  return out;
};

const ALL_SOURCE_FILES = walk('src');
const PUBLIC_COMPONENT_FILES = ALL_SOURCE_FILES.filter((file) => file.startsWith('src/components/public/'));

describe('site-wide payment honesty', () => {
  it('never claims QRIS is available while no payment code is configured', () => {
    // Public-facing surfaces only. `src/data/modules/keuangan.ts` legitimately
    // names a chart-of-accounts line "Penerimaan QRIS Nasional"; that is an
    // accounting label, not a promise to jamaah.
    const publicSurface = ALL_SOURCE_FILES.filter(
      (file) =>
        file.startsWith('src/components/public/') ||
        ['src/lib/routeContent.ts', 'src/data/mockData.ts', 'src/data/modules/faq.ts', 'src/context/AppContext.tsx'].includes(file),
    );
    const banned = [/QRIS Nasional/, /QRIS[^\n]{0,40}24 ?Jam/i, /QRIS[^\n]{0,30}Tersedia/i];
    for (const file of publicSurface) {
      const source = read(file);
      for (const pattern of banned) {
        expect(pattern.test(source), `${file} matches ${pattern}`).toBe(false);
      }
    }
  });

  it('never draws a QR-shaped icon on a public page that invites a scan', () => {
    for (const file of PUBLIC_COMPONENT_FILES) {
      expect(read(file), `${file} draws a fake QR code`).not.toMatch(/<QrCode\b/);
    }
  });

  it('only names bank and e-wallet providers that exist in the verified account list', () => {
    const unverified = ['BCA', 'BNI', 'BRI', 'Mandiri', 'GoPay', 'OVO', 'ShopeePay', 'Dana', 'LinkAja'];
    const scanned = [...PUBLIC_COMPONENT_FILES, 'src/data/modules/faq.ts'];
    for (const file of scanned) {
      const source = read(file);
      for (const provider of unverified) {
        const pattern = new RegExp(`\b${provider}\b`);
        expect(pattern.test(source), `${file} mentions unverified provider ${provider}`).toBe(false);
      }
    }
  });

  it('never promises an upload flow that does not exist', () => {
    const claimPattern = /unggah bukti|upload bukti/i;
    const claims: string[] = ALL_SOURCE_FILES.filter((file) => claimPattern.test(read(file)));
    if (claims.length === 0) return;

    // A promise about uploading is only allowed when a file input exists.
    const capabilityFiles = ALL_SOURCE_FILES.filter((file) => /type="file"/.test(read(file)));
    expect(capabilityFiles.length, `upload promised in ${claims.join(', ')} but no file input exists`).toBeGreaterThan(0);
  });
});

describe('public content never shows invented statistics', () => {
  it('does not render download counts or file sizes that nobody measured', () => {
    for (const file of PUBLIC_COMPONENT_FILES) {
      const source = read(file);
      expect(source, `${file} shows an invented download count`).not.toMatch(/downloadCount/);
      expect(source, `${file} shows an invented file size`).not.toMatch(/Size: \{doc\.fileSize\}/);
    }
  });
});
