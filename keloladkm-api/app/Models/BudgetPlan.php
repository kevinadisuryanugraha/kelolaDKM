<?php

namespace App\Models;

use App\Traits\BelongsToMasjid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['category', 'allocated_amount', 'used_amount', 'period', 'fund_id'])]
class BudgetPlan extends Model
{
    use BelongsToMasjid;
}
