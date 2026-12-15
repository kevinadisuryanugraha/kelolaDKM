<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\File;
use Tests\TestCase;

/**
 * Drill restore hanya berguna kalau ia benar-benar bisa gagal.
 *
 * Backup yang tidak pernah dipulihkan adalah asumsi; drill yang selalu hijau
 * adalah asumsi yang lebih berbahaya. Test ini menjalankan perintahnya pada file
 * SQLite sungguhan: satu backup sehat, satu file rusak, satu backup yang datanya
 * tidak konsisten.
 */
class RestoreDrillTest extends TestCase
{
    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();

        $this->dir = sys_get_temp_dir().'/dkm-drill-test-'.uniqid();
        File::ensureDirectoryExists($this->dir);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->dir);

        parent::tearDown();
    }

    /** Bangun file SQLite dengan skema minimum yang diperiksa drill. */
    private function makeBackup(string $name, array $tables, ?callable $after = null): string
    {
        $path = $this->dir.'/'.$name;
        $pdo = new \PDO('sqlite:'.$path, null, null, [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION]);

        foreach ($tables as $sql) {
            $pdo->exec($sql);
        }

        if ($after) {
            $after($pdo);
        }

        $pdo = null;

        return $path;
    }

    /** @return array<int, string> */
    private function coreSchema(): array
    {
        return [
            'CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT)',
            'CREATE TABLE donation_campaigns (id INTEGER PRIMARY KEY, title TEXT)',
            'CREATE TABLE donor_records (id INTEGER PRIMARY KEY, status TEXT, payment_status TEXT)',
            'CREATE TABLE migrations (id INTEGER PRIMARY KEY, migration TEXT, batch INTEGER)',
        ];
    }

    public function test_drill_passes_on_a_healthy_backup(): void
    {
        $migration = '2026_08_17_000000_add_client_ref_to_writes';

        $path = $this->makeBackup('keloladkm-ok.sqlite', $this->coreSchema(), function (\PDO $pdo) use ($migration): void {
            $pdo->exec("INSERT INTO users (email) VALUES ('bendahara@masjidnuruliman.or.id')");
            $pdo->exec("INSERT INTO donor_records (status, payment_status) VALUES ('Diterima', 'settlement')");
            $pdo->exec("INSERT INTO migrations (migration, batch) VALUES ('{$migration}', 1)");
        });

        $this->artisan('dkm:restore-drill', ['--file' => $path])
            ->expectsOutputToContain('integrity_check: ok')
            ->expectsOutputToContain('DRILL LOLOS')
            ->assertExitCode(0);
    }

    public function test_drill_fails_on_a_corrupt_file(): void
    {
        $path = $this->dir.'/keloladkm-corrupt.sqlite';
        File::put($path, 'this is not a database');

        $this->artisan('dkm:restore-drill', ['--file' => $path])
            ->expectsOutputToContain('DRILL GAGAL')
            ->assertExitCode(1);
    }

    public function test_drill_fails_when_an_accepted_donation_carries_a_rejected_gateway_status(): void
    {
        $path = $this->makeBackup('keloladkm-inconsistent.sqlite', $this->coreSchema(), function (\PDO $pdo): void {
            $pdo->exec("INSERT INTO donor_records (status, payment_status) VALUES ('Diterima', 'expire')");
        });

        $this->artisan('dkm:restore-drill', ['--file' => $path])
            ->expectsOutputToContain('DRILL GAGAL')
            ->assertExitCode(1);
    }

    public function test_drill_fails_when_the_backup_is_newer_than_the_code(): void
    {
        $path = $this->makeBackup('keloladkm-future.sqlite', $this->coreSchema(), function (\PDO $pdo): void {
            $pdo->exec("INSERT INTO migrations (migration, batch) VALUES ('9999_99_99_999999_migrasi_entah_dari_mana', 1)");
        });

        $this->artisan('dkm:restore-drill', ['--file' => $path])
            ->expectsOutputToContain('tidak ada di repo')
            ->assertExitCode(1);
    }

    public function test_drill_reports_missing_backup_instead_of_crashing(): void
    {
        $this->artisan('dkm:restore-drill', ['--dir' => [$this->dir]])
            ->expectsOutputToContain('Tidak ada file backup')
            ->assertExitCode(1);
    }
}
