<?php

namespace App\Models;

use App\Traits\BelongsToMasjid;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['donor_name', 'phone', 'email', 'donation_campaign_id', 'amount', 'method', 'date', 'status', 'proof_url', 'is_anonymous', 'order_id', 'snap_token', 'payment_status', 'client_ref', 'fund_id'])]
class DonorRecord extends Model
{
    use BelongsToMasjid;

    /**
     * Personal contact details, payment references and transfer proofs are not
     * for every role that can read donations. Controllers that are allowed to
     * show them call `makeVisible()` explicitly.
     */
    protected $hidden = ['snap_token', 'order_id', 'payment_status', 'proof_url', 'phone', 'email'];

    public function donationCampaign(): BelongsTo
    {
        return $this->belongsTo(DonationCampaign::class, 'donation_campaign_id');
    }

    public function fund(): BelongsTo
    {
        return $this->belongsTo(Fund::class);
    }
}
