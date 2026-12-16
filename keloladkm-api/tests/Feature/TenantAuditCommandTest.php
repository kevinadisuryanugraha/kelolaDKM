<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/**
 * A tenant row with a NULL masjid_id is invisible to every scoped query, so it
 * never shows up in a bug report. The audit command is the only thing that
 * looks for them.
 */
class TenantAuditCommandTest extends TestCase
{
    use RefreshDatabase;

    private function masjidId(): int
    {
        return (int) DB::table('masjids')->orderBy('id')->value('id');
    }

    private function orphanFinancialAccount(): int
    {
        // Raw insert: bypasses the model hook on purpose, exactly like a legacy
        // import script would.
        return DB::table('financial_accounts')->insertGetId([
            'masjid_id' => null,
            'code' => 'ORPHAN',
            'name' => 'Kas Tanpa Masjid',
            'type' => 'Aset',
            'balance' => 0,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function test_reports_clean_database_as_success(): void
    {
        $this->artisan('dkm:tenant-audit')
            ->expectsOutputToContain('Bersih')
            ->assertExitCode(0);
    }

    public function test_fails_and_lists_tables_when_orphan_rows_exist(): void
    {
        $this->orphanFinancialAccount();

        $this->artisan('dkm:tenant-audit')
            ->expectsOutputToContain('financial_accounts')
            ->assertExitCode(1);
    }

    public function test_fix_backfills_orphans_into_the_target_masjid(): void
    {
        $id = $this->orphanFinancialAccount();
        $masjidId = $this->masjidId();

        $this->artisan('dkm:tenant-audit', ['--fix' => true])->assertExitCode(0);

        $this->assertSame($masjidId, (int) DB::table('financial_accounts')->where('id', $id)->value('masjid_id'));
    }

    public function test_fix_honours_an_explicit_masjid_option_and_rejects_unknown_ids(): void
    {
        $otherId = DB::table('masjids')->insertGetId([
            'slug' => 'masjid-kedua-uji',
            'name' => 'Masjid Kedua',
            'status' => 'uji',
            'timezone' => 'Asia/Jakarta',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $rowId = $this->orphanFinancialAccount();

        $this->artisan('dkm:tenant-audit', ['--fix' => true, '--masjid' => $otherId])->assertExitCode(0);
        $this->assertSame($otherId, (int) DB::table('financial_accounts')->where('id', $rowId)->value('masjid_id'));

        DB::table('financial_accounts')->where('id', $rowId)->update(['masjid_id' => null]);
        $this->artisan('dkm:tenant-audit', ['--fix' => true, '--masjid' => 99999])->assertExitCode(1);
    }
}
