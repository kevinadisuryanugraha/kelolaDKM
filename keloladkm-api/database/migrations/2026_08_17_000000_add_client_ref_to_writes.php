<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Offline retries need an idempotency key.
 *
 * The frontend queues a write when the API is unreachable and replays it later.
 * Without a stable key the replay creates a second row and, worse, increments
 * the account balance / campaign total a second time, so the ledger shows money
 * that was never received.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('financial_transactions', function (Blueprint $table) {
            $table->string('client_ref', 100)->nullable()->unique()->after('ref_number');
        });

        Schema::table('donor_records', function (Blueprint $table) {
            $table->string('client_ref', 100)->nullable()->unique()->after('id');
        });
    }

    public function down(): void
    {
        Schema::table('financial_transactions', function (Blueprint $table) {
            $table->dropUnique(['client_ref']);
            $table->dropColumn('client_ref');
        });

        Schema::table('donor_records', function (Blueprint $table) {
            $table->dropUnique(['client_ref']);
            $table->dropColumn('client_ref');
        });
    }
};
