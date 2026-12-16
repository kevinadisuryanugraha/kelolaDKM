<?php

namespace App\Models;

use App\Traits\BelongsToMasjid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['ref_number', 'date', 'type', 'account_code', 'account_name', 'description', 'amount', 'category', 'recorded_by', 'status', 'receipt_url', 'user_id', 'client_ref', 'fund_id'])]
class FinancialTransaction extends Model
{
    use BelongsToMasjid, HasFactory;

    public function fund(): BelongsTo
    {
        return $this->belongsTo(Fund::class);
    }
}
