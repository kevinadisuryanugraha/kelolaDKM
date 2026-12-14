<?php

namespace App\Http\Controllers;

use App\Models\DonationCampaign;
use App\Models\DonorRecord;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DonorRecordController extends BaseApiController
{
    protected $model = DonorRecord::class;

    protected $searchable = ['donor_name', 'phone'];

    protected $rules = [
        'donor_name' => 'required|string',
        'phone' => 'required|string|max:20',
        'email' => 'nullable|email',
        'donation_campaign_id' => 'required|exists:donation_campaigns,id',
        'amount' => 'required|integer|min:1000',
        'method' => 'required|in:QRIS,Transfer BSI,Transfer Mandiri,Cash / Tunai',
        'status' => 'in:Verifikasi,Diterima,Ditolak',
        'proof_url' => 'nullable|string',
        'is_anonymous' => 'boolean',
        'client_ref' => 'nullable|string|max:100',
    ];

    /** Roles that may see donor contact details, payment references and proofs. */
    private const FINANCIAL_ROLES = [
        'super_admin', 'ketua_dkm', 'wakil_ketua', 'bendahara', 'admin_keuangan',
    ];

    private function canSeeFinancialDetails(Request $request): bool
    {
        return (bool) $request->user()?->hasAnyRole(self::FINANCIAL_ROLES);
    }

    public function index(Request $request)
    {
        $query = DonorRecord::query();

        if ($request->filled('search') && $this->searchable) {
            $search = str_replace(['%', '_', chr(92)], '', (string) $request->input('search'));
            if ($search === '') {
                $query->whereRaw('1 = 0');
            } else {
                $query->where(function ($q) use ($search) {
                    foreach ($this->searchable as $col) {
                        $q->orWhere($col, 'like', "%{$search}%");
                    }
                });
            }
        }

        $perPage = (int) $request->input('per_page', 50);
        $pages = $query->latest()->paginate(min($perPage, 200));

        // `phone` stays visible for volunteers (they must call the donor back);
        // email, transfer proof and gateway references are treasurer-only.
        $visible = $this->canSeeFinancialDetails($request)
            ? ['phone', 'email', 'proof_url', 'payment_status', 'order_id']
            : ['phone'];

        $pages->getCollection()->each(fn (DonorRecord $record) => $record->makeVisible($visible));

        return $this->ok($pages);
    }

    public function show($id)
    {
        $record = DonorRecord::findOrFail($id);

        return $this->ok($record->makeVisible(['phone']));
    }

    public function store(Request $request)
    {
        if (! $request->has('donation_campaign_id') && $request->has('campaign_id')) {
            $request->merge(['donation_campaign_id' => $request->input('campaign_id')]);
        }
        $data = $request->validate($this->rules);

        // Replayed offline write: return the existing row and leave the campaign
        // totals untouched, otherwise the same donation is counted twice.
        if (! empty($data['client_ref'])) {
            $existing = DonorRecord::where('client_ref', $data['client_ref'])->first();
            if ($existing) {
                return $this->ok($existing);
            }
        }

        $data['date'] = now()->toDateString();
        // The amil verifies a transfer before it counts as received.
        $data['status'] = $data['status'] ?? 'Verifikasi';
        $record = DonorRecord::create($data);

        // Campaign totals only move for a verified donation.
        $campaign = $data['status'] === 'Diterima'
            ? DonationCampaign::find($data['donation_campaign_id'])
            : null;
        if ($campaign) {
            $campaign->increment('collected_amount', $data['amount']);
            $campaign->increment('donor_count');
        }

        AuditLogController::log($request, 'DONATION_RECEIVED', 'Donasi',
            "Donasi dari {$data['donor_name']}: Rp ".number_format($data['amount'], 0, ',', '.'));

        return $this->created($record->makeVisible(['phone']));
    }

    /**
     * Verifying (or rejecting) a donation moves the campaign totals with it, so
     * the public progress bar can never count money that was not verified.
     */
    public function update(Request $request, $id)
    {
        $record = DonorRecord::findOrFail($id);
        $previousStatus = $record->status;
        $data = $request->validate($this->rules);
        $nextStatus = $data['status'] ?? $previousStatus;

        DB::transaction(function () use ($record, $data, $previousStatus, $nextStatus) {
            $record->update($data);

            if ($previousStatus === $nextStatus) {
                return;
            }

            $campaign = DonationCampaign::find($record->donation_campaign_id);
            if (! $campaign) {
                return;
            }

            if ($nextStatus === 'Diterima') {
                $campaign->increment('collected_amount', $record->amount);
                $campaign->increment('donor_count');
            } elseif ($previousStatus === 'Diterima') {
                $campaign->decrement('collected_amount', $record->amount);
                $campaign->decrement('donor_count');
            }
        });

        AuditLogController::log($request, 'UPDATE_DONATION', 'Donasi',
            "Donasi #{$record->id} ({$record->donor_name}) status: {$previousStatus} → {$nextStatus}");

        return $this->ok($record->fresh()->makeVisible(['phone', 'email', 'proof_url', 'payment_status', 'order_id']));
    }
}
