import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Dashboard writes must never claim more than the server confirmed.
 *
 * The pre-audit code called `mutate()`, swallowed the error, queued the payload
 * and then unconditionally showed "berhasil dicatat!". These guards keep that
 * failure mode from coming back: a write reports `ok`, `queued` or `failed`, the
 * optimistic row is marked `pendingSync`, and the UI shows the un-synced state.
 */

const root = path.resolve(__dirname, '..', '..');
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');

const DATA_SERVICE = read('src/api/dataService.ts');
// Provider dan aksi tulisnya dipisah (AppContext hanya merangkai), jadi guard
// membaca keduanya sebagai satu sumber.
const APP_CONTEXT = [
  read('src/context/AppContext.tsx'),
  read('src/context/app/useDataActions.ts'),
].join('\n');
const DASHBOARD = [
  read('src/components/dashboard/DashboardMain.tsx'),
  read('src/components/dashboard/shell/DashboardPanels.tsx'),
  read('src/components/dashboard/shell/DashboardSidebar.tsx'),
].join('\n');
// Modul keuangan dipecah: kolom tabel (termasuk label "Belum tersinkron") pindah
// ke keuangan/columns.tsx, jadi guard membaca shell + kolom sekaligus.
const KEUANGAN = [
  read('src/components/dashboard/KeuanganModule.tsx'),
  read('src/components/dashboard/keuangan/columns.tsx'),
].join('\n');

describe('mutation outcomes are explicit', () => {
  it('mutate() returns ok | queued | failed instead of null', () => {
    expect(DATA_SERVICE).toContain('export type MutationOutcome<T = ApiRecord> =');
    expect(DATA_SERVICE).toContain("status: 'ok'");
    expect(DATA_SERVICE).toContain("status: 'queued'");
    expect(DATA_SERVICE).toContain("status: 'failed'");
    expect(DATA_SERVICE).not.toMatch(/return null;\s*\n\s*\}\s*\n\s*\}/);
  });

  it('does not queue permanent client errors (4xx) for endless retry', () => {
    expect(DATA_SERVICE).toMatch(/status >= 400 && status < 500/);
  });

  it('carries a client reference on queued writes so a retry is traceable', () => {
    expect(DATA_SERVICE).toContain('clientId');
    expect(APP_CONTEXT).toContain('client_ref: id');
  });

  it('reports remaining queue depth after a flush', () => {
    expect(DATA_SERVICE).toContain('remainingCount');
    expect(APP_CONTEXT).toContain('setPendingSyncCount(result.remainingCount)');
  });
});

describe('the browser never fabricates an audit trail', () => {
  it('removes the client-side addAuditLog helper', () => {
    expect(APP_CONTEXT).not.toContain('const addAuditLog');
    expect(APP_CONTEXT).not.toContain('CREATE_TRANSACTION');
  });

  it('removes the fabricated client IP address', () => {
    expect(APP_CONTEXT).not.toContain('180.252.110.15');
  });
});

describe('approval and unsaved records', () => {
  it('approving a transaction calls the API', () => {
    expect(APP_CONTEXT).toContain('apiUpdateTransaction(target.id, { status: \'Approved\' })');
  });

  it('refuses to approve a record the server has not accepted', () => {
    expect(APP_CONTEXT).toContain('if (target.pendingSync)');
  });

  it('marks the optimistic row as pendingSync', () => {
    expect(APP_CONTEXT).toContain('pendingSync: true');
  });

  it('only moves campaign totals after the server accepted the donation', () => {
    const actions = read('src/context/app/useDataActions.ts');
    const block = actions.slice(
      actions.indexOf('const addDonorRecord'),
      actions.indexOf('const addQurbanParticipant'),
    );
    expect(block).toContain("outcome.status === 'ok'");
    expect(block).toContain('collectedAmount: c.collectedAmount + donor.amount');
  });
});

describe('the UI shows what is not saved yet', () => {
  it('dashboard surfaces the pending sync count with a retry action', () => {
    expect(DASHBOARD).toContain('pendingSyncCount');
    expect(DASHBOARD).toContain('retryPendingSync');
    expect(DASHBOARD).toContain('catatan belum tersinkron ke server');
  });

  it('the transaction table labels unsynced rows', () => {
    expect(KEUANGAN).toContain('Belum tersinkron');
    expect(KEUANGAN).toContain('tx.pendingSync');
  });

  it('no module claims success on its own after a write', () => {
    expect(KEUANGAN).not.toContain("showToast('Transaksi kas baru berhasil dicatat");
    expect(KEUANGAN).not.toContain("showToast('Transaksi berhasil di-approve'");
    expect(read('src/components/dashboard/InventarisSarprasModule.tsx')).not.toContain(
      'berhasil dicatat dan label QR otomatis digenerate',
    );
    expect(read('src/components/dashboard/SuratDokumenModule.tsx')).not.toContain(
      'berhasil diregistrasi',
    );
  });
});
