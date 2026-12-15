<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use PDO;
use Throwable;

/**
 * Membuktikan bahwa backup benar-benar bisa dipulihkan.
 *
 * Backup yang tidak pernah diuji restore adalah asumsi, bukan jaminan. Perintah
 * ini mengambil salinan terbaru (atau file yang diminta), memulihkannya ke file
 * sementara, lalu memeriksa integritas dan konsistensinya. Database hidup tidak
 * pernah disentuh dan hasil restore selalu dihapus di akhir.
 *
 * Sengaja memakai PDO SQLite, bukan CLI `sqlite3`, supaya drill bisa dijalankan
 * di mesin mana pun yang bisa menjalankan Laravel — termasuk Windows, tempat
 * `sqlite3` sering tidak terpasang sehingga drill tidak pernah dijalankan.
 */
class RestoreDrillCommand extends Command
{
    protected $signature = 'dkm:restore-drill
        {--file= : Path file backup tertentu (default: yang terbaru)}
        {--dir=* : Direktori backup yang dipindai (default: storage/backups & storage/app/backups)}';

    protected $description = 'Menguji bahwa file backup SQLite dapat dipulihkan dan konsisten';

    /** @var list<string> */
    private array $failures = [];

    public function handle(): int
    {
        $backupFile = $this->resolveBackupFile();

        if ($backupFile === null) {
            $this->error('Tidak ada file backup yang ditemukan. Jalankan scripts/backup-db.sh atau dkm:backup lebih dulu.');

            return self::FAILURE;
        }

        $this->line('Backup yang diuji: '.$backupFile.' ('.number_format(filesize($backupFile)).' byte)');

        $workFile = tempnam(sys_get_temp_dir(), 'dkm-drill-').'.sqlite';

        try {
            File::copy($backupFile, $workFile);
            $pdo = $this->open($workFile);

            $this->checkIntegrity($pdo);
            $this->checkTables($pdo);
            $this->checkCoreTables($pdo);
            $this->checkMigrations($pdo);
            $this->checkDonationConsistency($pdo);
        } catch (Throwable $e) {
            $this->failures[] = 'gagal membuka/membaca backup: '.$e->getMessage();
        } finally {
            @unlink($workFile);
        }

        if ($this->failures !== []) {
            foreach ($this->failures as $failure) {
                $this->error('DRILL GAGAL: '.$failure);
            }

            return self::FAILURE;
        }

        $this->info('DRILL LOLOS: backup dapat dipulihkan dan konsisten.');

        return self::SUCCESS;
    }

    private function resolveBackupFile(): ?string
    {
        $explicit = $this->option('file');

        if (is_string($explicit) && $explicit !== '') {
            return file_exists($explicit) ? $explicit : null;
        }

        $dirs = $this->option('dir');

        if (! is_array($dirs) || $dirs === []) {
            $dirs = [storage_path('backups'), storage_path('app/backups')];
        }

        $candidates = [];

        foreach ($dirs as $dir) {
            foreach (glob(rtrim((string) $dir, '/\\').'/*.sqlite') ?: [] as $file) {
                $candidates[$file] = filemtime($file) ?: 0;
            }
        }

        if ($candidates === []) {
            return null;
        }

        arsort($candidates);

        return (string) array_key_first($candidates);
    }

    private function open(string $path): PDO
    {
        return new PDO('sqlite:'.$path, null, null, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        ]);
    }

    private function checkIntegrity(PDO $pdo): void
    {
        $result = $pdo->query('PRAGMA integrity_check;')->fetchColumn();

        if ($result !== 'ok') {
            $this->failures[] = 'integrity_check mengembalikan: '.var_export($result, true);

            return;
        }

        $this->line('✓ integrity_check: ok');
    }

    private function checkTables(PDO $pdo): void
    {
        $restored = (int) $pdo->query(
            "SELECT count(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
        )->fetchColumn();

        $livePath = (string) config('database.connections.sqlite.database');

        if ($livePath === '' || ! file_exists($livePath)) {
            $this->line('· database hidup tidak ditemukan; perbandingan jumlah tabel dilewati');

            return;
        }

        $live = (int) $this->open($livePath)->query(
            "SELECT count(*) FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';"
        )->fetchColumn();

        if ($restored !== $live) {
            $this->failures[] = "jumlah tabel berbeda: backup={$restored} hidup={$live}";

            return;
        }

        $this->line("✓ jumlah tabel sama dengan database hidup: {$restored}");
    }

    private function checkCoreTables(PDO $pdo): void
    {
        $counts = [];

        foreach (['users', 'donor_records', 'donation_campaigns', 'migrations'] as $table) {
            $exists = (int) $pdo->query(
                "SELECT count(*) FROM sqlite_master WHERE type='table' AND name='{$table}';"
            )->fetchColumn();

            if ($exists !== 1) {
                $this->failures[] = "tabel inti '{$table}' tidak ada di backup";

                return;
            }

            $counts[$table] = (int) $pdo->query("SELECT count(*) FROM {$table};")->fetchColumn();
        }

        $this->line('✓ tabel inti bisa dibaca: '.implode(', ', array_keys($counts)));
        $this->line('· isi backup: '.collect($counts)->map(fn ($n, $t) => "{$t}={$n}")->implode(' '));
    }

    private function checkMigrations(PDO $pdo): void
    {
        $last = $pdo->query('SELECT migration FROM migrations ORDER BY batch DESC, id DESC LIMIT 1;')
            ->fetchColumn();

        if (! is_string($last) || $last === '') {
            $this->line('· tabel migrations kosong; pemeriksaan migrasi dilewati');

            return;
        }

        if (! file_exists(database_path('migrations/'.$last.'.php'))) {
            $this->failures[] = "backup memuat migrasi '{$last}' yang tidak ada di repo — kode lebih tua dari database";

            return;
        }

        $this->line("✓ migrasi terakhir backup ada di repo: {$last}");
    }

    private function checkDonationConsistency(PDO $pdo): void
    {
        try {
            // Donasi tunai/transfer yang diverifikasi manual memang tidak punya
            // payment_status gateway, jadi itu bukan pelanggaran. Yang janggal
            // adalah donasi berstatus 'Diterima' yang justru membawa status
            // gateway selain capture/settlement (mis. 'expire' atau 'refund').
            $mismatch = (int) $pdo->query(
                "SELECT count(*) FROM donor_records
                 WHERE status = 'Diterima'
                   AND payment_status IS NOT NULL
                   AND payment_status NOT IN ('capture','settlement');"
            )->fetchColumn();
        } catch (Throwable $e) {
            // Kolom payment_status belum ada (backup dari versi lama) — bukan
            // kegagalan restore, tetapi drill tidak bisa memverifikasi apa pun.
            $this->line('· kolom payment_status tidak ada di backup; pemeriksaan status dilewati');

            return;
        }

        if ($mismatch !== 0) {
            $this->failures[] = "{$mismatch} donasi berstatus 'Diterima' tanpa payment_status capture/settlement";

            return;
        }

        $this->line('✓ konsistensi status donasi: 0 baris janggal');
    }
}
