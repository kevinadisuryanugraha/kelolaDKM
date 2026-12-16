<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Finds tenant rows that belong to no masjid.
 *
 * `masjid_id` is nullable on purpose (see the migration note), which means a
 * row can be written by a path that bypassed the model hook — a raw
 * `DB::table()` insert, an old import, a seeder. Such a row disappears from
 * every scoped query: it is not deleted, it is just invisible, and that is
 * worse because nobody reports it.
 *
 * Run this before making the column NOT NULL.
 */
class TenantAuditCommand extends Command
{
    protected $signature = 'dkm:tenant-audit
                            {--fix : Isi masjid_id yang NULL dengan masjid tujuan}
                            {--masjid= : Id masjid tujuan untuk --fix}';

    protected $description = 'Cari baris tenant yang masjid_id-nya NULL (tidak terlihat oleh scope)';

    /** Tables that must carry a masjid_id. Keep in sync with the migration. */
    private const TABLES = [
        'financial_accounts',
        'financial_transactions',
        'budget_plans',
        'donation_campaigns',
        'donor_records',
        'inventory_items',
        'kajian_events',
        'official_letters',
        'qurban_participants',
        'room_bookings',
        'cms_articles',
        'audit_logs',
        'users',
        'funds',
    ];

    public function handle(): int
    {
        $target = $this->targetMasjidId();

        if ($target === null) {
            $this->error('Tidak ada masjid tujuan. Isi --masjid=<id> atau pastikan tabel masjids berisi data.');

            return self::FAILURE;
        }

        $orphans = [];
        foreach (self::TABLES as $table) {
            if (! Schema::hasTable($table) || ! Schema::hasColumn($table, 'masjid_id')) {
                continue;
            }

            $count = DB::table($table)->whereNull('masjid_id')->count();
            if ($count > 0) {
                $orphans[$table] = $count;
            }
        }

        if ($orphans === []) {
            $this->info('Bersih: semua baris tenant punya masjid_id.');

            return self::SUCCESS;
        }

        $this->warn('Baris tanpa masjid_id (tidak tampil di query ter-scope):');
        $this->table(['tabel', 'baris'], collect($orphans)->map(fn ($n, $t) => [$t, $n])->values()->all());

        if (! $this->option('fix')) {
            $this->line('Jalankan ulang dengan --fix untuk mengisi semuanya ke masjid '.$target.'.');

            return self::FAILURE;
        }

        foreach (array_keys($orphans) as $table) {
            DB::table($table)->whereNull('masjid_id')->update(['masjid_id' => $target]);
        }

        $this->info('Selesai: '.array_sum($orphans).' baris diisi ke masjid '.$target.' (id).');

        return self::SUCCESS;
    }

    private function targetMasjidId(): ?int
    {
        $explicit = $this->option('masjid');
        if ($explicit !== null && $explicit !== '') {
            $id = DB::table('masjids')->where('id', $explicit)->value('id');

            return $id === null ? null : (int) $id;
        }

        $configured = config('dkm.default_masjid_id');
        if ($configured) {
            $id = DB::table('masjids')->where('id', $configured)->value('id');
            if ($id !== null) {
                return (int) $id;
            }
        }

        $id = DB::table('masjids')->orderBy('id')->value('id');

        return $id === null ? null : (int) $id;
    }
}
