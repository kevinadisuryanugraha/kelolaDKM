<?php

namespace App\Http\Controllers;

use App\Traits\ApiResponses;
use App\Models\AuditLog;use App\Models\DonationCampaign;
use App\Models\DonorRecord;
use App\Models\FinancialTransaction;
use App\Models\InventoryItem;
use App\Models\KajianEvent;
use App\Models\RoomBooking;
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

        // Financial aggregates — sensitive. Only money-handling roles.
        if ($user->hasAnyRole(self::FINANCIAL_ROLES)) {
            $data['financial'] = Cache::remember('dashboard:financial', self::CACHE_TTL_SECONDS, function () {
                return [
                    'total_transactions' => FinancialTransaction::count(),
                    'total_donations' => (int) DonorRecord::sum('amount'),
                    'total_campaigns' => DonationCampaign::count(),
                ];
            });
        }

        // Operational counts — safe for any authenticated staff.
        $data['operational'] = Cache::remember('dashboard:operational', self::CACHE_TTL_SECONDS, function () {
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
