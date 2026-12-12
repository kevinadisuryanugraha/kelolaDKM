<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['donor_name', 'phone', 'email', 'donation_campaign_id', 'amount', 'method', 'date', 'status', 'proof_url', 'is_anonymous', 'order_id', 'snap_token', 'payment_status'])]
class DonorRecord extends Model
{
    public function donationCampaign(): BelongsTo
    {
        return $this->belongsTo(DonationCampaign::class, 'donation_campaign_id');
    }
}
