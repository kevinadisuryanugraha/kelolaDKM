<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\DonationCampaign;
use App\Models\DonorRecord;
use App\Models\FinancialTransaction;
use App\Models\Fund;
use App\Models\InventoryItem;
use App\Models\KajianEvent;
use App\Models\RoomBooking;
use App\Services\CurrentMasjid;
use App\Traits\ApiResponses;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class DashboardController extends Controller
{
    use ApiResponses;

    /** Roles allowed to see financial aggregates on the dashboard overview. */
    private const FINANCIAL_ROLES = ['super_admin', 'ketua_dkm', 'wakil_ketua', 'bendahara', 'admin_keuangan'];

    /** Roles allowed to see recent audit logs on the dashboard overview. */
    private const OVERSEER_ROLES = ['super_admin', 'ketua_dkm', 'wakil_ketua'];

    private const CACHE_TTL_SECONDS = 60;

    public function overview(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = [];

        // Cache keys are per masjid: a shared key would serve one masjid's
        // totals to another masjid's treasurer for the whole TTL.
        $tenant = 'm'.app(CurrentMasjid::class)->id().':';

        // Financial aggregates — sensitive. Only money-handling roles.
        if ($user->hasAnyRole(self::FINANCIAL_ROLES)) {
            $data['financial'] = Cache::remember($tenant.'dashboard:financial', self::CACHE_TTL_SECONDS, function () {
                return [
                    'total_transactions' => FinancialTransaction::count(),
                    'total_donations' => (int) DonorRecord::sum('amount'),
                    'total_campaigns' => DonationCampaign::count(),
                    // Computed from the ledger, not from a stored balance column.
                    'fund_balances' => Fund::query()
                        ->active()
                        ->orderBy('code')
                        ->get()
                        ->map(fn (Fund $fund) => [
                            'code' => $fund->code,
                            'name' => $fund->name,
                            'restricted' => $fund->restricted,
                            'balance' => $fund->ledgerBalance(),
                        ])
                        ->values()
                        ->all(),
                ];
            });
        }

        // Operational counts — safe for any authenticated staff.
        $data['operational'] = Cache::remember($tenant.'dashboard:operational', self::CACHE_TTL_SECONDS, function () {
            return [
                'total_inventory' => InventoryItem::count(),
                'total_room_bookings' => RoomBooking::count(),
                'total_kajian_events' => KajianEvent::count(),
            ];
        });

        // Recent audit trail — leadership oversight only.
        if ($user->hasAnyRole(self::OVERSEER_ROLES)) {
            $data['recent_audit_logs'] = AuditLog::latest()->take(10)->get();
        }

        return $this->ok($data);
    }
}
