#!/usr/bin/env bash
# ── KelolaDKM API — Restore Drill ───────────────────────────────────────────
# Bukti bahwa backup bisa dipulihkan, bukan hanya "file-nya ada".
#
# Logikanya ada di `php artisan dkm:restore-drill` (memakai PDO SQLite), bukan di
# skrip ini, karena CLI `sqlite3` sering tidak terpasang — dan drill yang tidak
# pernah bisa jalan sama saja dengan tidak ada drill.
#
# Usage:
#   ./scripts/restore-drill.sh                     # backup terbaru
#   ./scripts/restore-drill.sh --file=/path.sqlite # backup tertentu
#
# Exit code: 0 = drill lolos, 1 = drill gagal.
# ────────────────────────────────────────────────────────────────────────────

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(dirname "$SCRIPT_DIR")"

cd "$APP_DIR"

exec php artisan dkm:restore-drill "$@"
