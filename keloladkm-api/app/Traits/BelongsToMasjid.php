<?php

namespace App\Traits;

use App\Models\Masjid;
use App\Services\CurrentMasjid;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Layer 1 and 2 of tenant isolation.
 *
 * Layer 1 (this file): a global scope filters reads by the current masjid and
 * fills `masjid_id` on insert, so application code cannot forget it.
 * Layer 2: policies / explicit ownership checks for update and delete.
 * Layer 3: the database foreign key and NOT NULL constraints.
 *
 * A global scope is not security on its own — raw DB::table() queries and
 * `withoutGlobalScopes()` bypass it. The leak test in
 * tests/Feature/MultiTenantIsolationTest.php exists to keep the scoped paths
 * honest.
 */
trait BelongsToMasjid
{
    public static function bootBelongsToMasjid(): void
    {
        static::addGlobalScope('masjid', function (Builder $builder) {
            $model = $builder->getModel();
            $builder->where($model->qualifyColumn('masjid_id'), app(CurrentMasjid::class)->id());
        });

        static::creating(function (Model $model) {
            // An explicit value (seeder, migration, cross-tenant test) wins.
            if ($model->getAttribute('masjid_id') === null) {
                $model->setAttribute('masjid_id', app(CurrentMasjid::class)->id());
            }
        });
    }

    public function masjid(): BelongsTo
    {
        return $this->belongsTo(Masjid::class);
    }

    public function scopeForMasjid(Builder $query, int $masjidId): Builder
    {
        return $query->withoutGlobalScope('masjid')->where($this->qualifyColumn('masjid_id'), $masjidId);
    }
}
