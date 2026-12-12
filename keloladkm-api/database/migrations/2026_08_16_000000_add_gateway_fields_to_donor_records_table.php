<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('donor_records', function (Blueprint $table) {
            $table->string('order_id')->nullable()->unique()->after('id');
            $table->string('snap_token')->nullable()->after('status');
            $table->enum('payment_status', ['pending', 'settlement', 'expire', 'cancel', 'deny', 'refund'])
                ->nullable()
                ->after('snap_token');
        });
    }

    public function down(): void
    {
        Schema::table('donor_records', function (Blueprint $table) {
            $table->dropColumn(['order_id', 'snap_token', 'payment_status']);
        });
    }
};
