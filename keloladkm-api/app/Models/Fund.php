<?php

namespace App\Models;

use App\Traits\BelongsToMasjid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A purpose-bound pot of money: operasional, infaq, zakat, wakaf, amil.
 *
 * `restricted` is not decoration: it is what lets a report answer "was zakat
 * spent on the electricity bill?" and lets a future policy refuse a restricted
 * fund as the source of an operational expense.
 */
#[Fillable(['masjid_id', 'code', 'name', 'kind', 'restricted', 'is_active'])]
class Fund extends Model
{
    use BelongsToMasjid;

    public const KINDS = ['operasional', 'infaq-sedekah', 'zakat', 'wakaf', 'amil'];

    protected function casts(): array
    {
        return [
            'restricted' => 'boolean',
            'is_active' => 'boolean',
        ];
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(FinancialTransaction::class);
    }

    public function donations(): HasMany
    {
        return $this->hasMany(DonorRecord::class);
    }

    public function budgetPlans(): HasMany
    {
        return $this->hasMany(BudgetPlan::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    /**
     * Money that has actually moved in the ledger for this fund.
     *
     * Only the manual ledger counts. A donation is a promise until a treasurer
     * records the deposit; adding both would double the same rupiah. Donations
     * are reported separately by FundController as `donations_recorded`.
     */
    public function ledgerBalance(): int
    {
        $in = (int) $this->transactions()->where('type', 'Masuk')->where('status', 'Approved')->sum('amount');
        $out = (int) $this->transactions()->where('type', 'Keluar')->where('status', 'Approved')->sum('amount');

        return $in - $out;
    }
}
