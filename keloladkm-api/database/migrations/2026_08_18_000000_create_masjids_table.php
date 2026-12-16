<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Multi-masjid foundation.
 *
 * Every data table gets a `masjid_id`. This migration deliberately only creates
 * the parent table and one default row: the column is added in a later migration
 * so the backfill can run between the two steps without locking a populated
 * table while it is still nullable.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('masjids', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 80)->unique();
            $table->string('name');
            $table->string('legal_name')->nullable();
            $table->text('address')->nullable();
            $table->string('kelurahan', 80)->nullable();
            $table->string('kecamatan', 80)->nullable();
            $table->string('kabupaten', 80)->nullable();
            $table->string('provinsi', 80)->nullable();
            $table->string('kode_pos', 10)->nullable();
            $table->decimal('lat', 9, 6)->nullable();
            $table->decimal('lng', 9, 6)->nullable();
            $table->string('timezone', 40)->default('Asia/Jakarta');
            $table->unsignedInteger('capacity')->nullable();
            // aktif | uji | nonaktif. Kept as text (not enum): Postgres cannot
            // roll back an enum value inside a transaction.
            $table->string('status', 20)->default('aktif');
            $table->foreignId('parent_id')->nullable()->constrained('masjids')->nullOnDelete();
            $table->timestamps();
        });

        // The default row must exist before any tenant FK is satisfiable.
        DB::table('masjids')->insert([
            'slug' => 'masjid-nurul-iman-pejaten',
            'name' => 'Masjid Nurul Iman Pejaten',
            'kecamatan' => 'Pasar Minggu',
            'kabupaten' => 'Jakarta Selatan',
            'provinsi' => 'DKI Jakarta',
            'timezone' => 'Asia/Jakarta',
            'status' => 'aktif',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('masjids');
    }
};
