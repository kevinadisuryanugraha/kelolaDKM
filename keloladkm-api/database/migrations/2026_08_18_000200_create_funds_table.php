<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Separate the money by purpose.
 *
 * A single cash balance cannot answer "was zakat used for the electricity bill?".
 * Every fund is either restricted (zakat, wakaf) or unrestricted (infaq,
 * operasional), and every income row points at one fund.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('funds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('masjid_id')->nullable()->constrained('masjids')->nullOnDelete();
            // zakat | infaq-sedekah | wakaf | operasional | amil
            $table->string('code', 20);
            $table->string('name');
            $table->string('kind', 30);
            // Restricted funds may only be spent on their own purpose.
            $table->boolean('restricted')->default(false);
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->unique(['masjid_id', 'code'], 'funds_masjid_code_unique');
            $table->index('masjid_id');
        });

        foreach (['financial_transactions', 'donor_records', 'budget_plans'] as $table) {
            if (! Schema::hasTable($table) || Schema::hasColumn($table, 'fund_id')) {
                continue;
            }

            Schema::table($table, function (Blueprint $blueprint) {
                $blueprint->foreignId('fund_id')->nullable()->constrained('funds')->nullOnDelete();
            });
        }

        $masjidId = DB::table('masjids')->orderBy('id')->value('id');

        if ($masjidId === null) {
            return;
        }

        $now = now();
        DB::table('funds')->insert([
            ['masjid_id' => $masjidId, 'code' => 'OPS', 'name' => 'Kas Operasional', 'kind' => 'operasional', 'restricted' => false, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['masjid_id' => $masjidId, 'code' => 'INFAQ', 'name' => 'Infaq & Sedekah', 'kind' => 'infaq-sedekah', 'restricted' => false, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['masjid_id' => $masjidId, 'code' => 'ZAKAT', 'name' => 'Zakat', 'kind' => 'zakat', 'restricted' => true, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
            ['masjid_id' => $masjidId, 'code' => 'WAKAF', 'name' => 'Wakaf', 'kind' => 'wakaf', 'restricted' => true, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now],
        ]);

        // Existing rows are operational money: nothing in the old schema said
        // otherwise, so claiming otherwise would be an invented fact.
        $opsId = DB::table('funds')->where('masjid_id', $masjidId)->where('code', 'OPS')->value('id');

        foreach (['financial_transactions', 'donor_records', 'budget_plans'] as $table) {
            if (Schema::hasTable($table) && Schema::hasColumn($table, 'fund_id')) {
                DB::table($table)->whereNull('fund_id')->update(['fund_id' => $opsId]);
            }
        }
    }

    public function down(): void
    {
        foreach (['financial_transactions', 'donor_records', 'budget_plans'] as $table) {
            if (Schema::hasColumn($table, 'fund_id')) {
                Schema::table($table, function (Blueprint $blueprint) {
                    $blueprint->dropConstrainedForeignId('fund_id');
                });
            }
        }

        Schema::dropIfExists('funds');
    }
};
