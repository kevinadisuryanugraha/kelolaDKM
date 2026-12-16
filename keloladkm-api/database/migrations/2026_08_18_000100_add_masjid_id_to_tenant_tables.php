<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Add `masjid_id` to every tenant-owned table, backfill, then tighten.
 *
 * Order matters: add nullable → backfill → keep nullable in the DB while the
 * application fills it from the current masjid context. Making the column
 * NOT NULL in the same release would fail on any writer that has not been
 * switched over yet, and on SQLite it rewrites the whole table.
 */
return new class extends Migration
{
    /** Tables that hold data owned by exactly one masjid. */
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
    ];

    public function up(): void
    {
        $defaultMasjidId = DB::table('masjids')->orderBy('id')->value('id');

        foreach (self::TABLES as $table) {
            if (! Schema::hasTable($table) || Schema::hasColumn($table, 'masjid_id')) {
                continue;
            }

            Schema::table($table, function (Blueprint $blueprint) {
                $blueprint->foreignId('masjid_id')->nullable()->constrained('masjids')->nullOnDelete();
            });

            // Existing rows belong to the only masjid that exists today.
            if ($defaultMasjidId !== null) {
                DB::table($table)->whereNull('masjid_id')->update(['masjid_id' => $defaultMasjidId]);
            }

            Schema::table($table, function (Blueprint $blueprint) {
                $blueprint->index('masjid_id');
            });
        }

        // Account codes must be unique *per masjid*. A global unique index makes
        // the second masjid collide on "KAS" and "BANK".
        //
        // Caveat: SQL treats two NULLs as distinct, so this index does not stop
        // duplicate codes for rows whose masjid_id is still NULL. That is one
        // more reason the next migration must backfill NULLs before the column
        // is made NOT NULL.
        $this->replaceUniqueWithComposite('financial_accounts', 'financial_accounts_code_unique');
    }

    public function down(): void
    {
        foreach (self::TABLES as $table) {
            if (! Schema::hasTable($table) || ! Schema::hasColumn($table, 'masjid_id')) {
                continue;
            }

            Schema::table($table, function (Blueprint $blueprint) use ($table) {
                $blueprint->dropIndex([$table.'_masjid_id_index']);
                $blueprint->dropConstrainedForeignId('masjid_id');
            });
        }
    }

    private function replaceUniqueWithComposite(string $table, string $indexName): void
    {
        try {
            Schema::table($table, function (Blueprint $blueprint) use ($indexName) {
                $blueprint->dropUnique($indexName);
            });
        } catch (Throwable $e) {
            // Index name differs between drivers (Postgres may have been created
            // by an older migration). A missing index is not fatal: adding the
            // composite unique below still prevents duplicates per masjid.
            report($e);
        }

        Schema::table($table, function (Blueprint $blueprint) {
            $blueprint->unique(['masjid_id', 'code'], 'financial_accounts_masjid_code_unique');
        });
    }
};
