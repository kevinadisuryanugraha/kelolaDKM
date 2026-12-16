<?php

namespace App\Http\Controllers;

use App\Models\Fund;
use App\Traits\ApiResponses;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Fund (pot of money) reporting.
 *
 * The balance shown here is derived from the ledger every time it is asked for.
 * `financial_accounts.balance` is a stored column and can drift; a report that
 * people trust must not inherit that drift.
 */
class FundController extends Controller
{
    use ApiResponses;

    /** Roles allowed to manage funds and see per-fund detail. */
    private const FINANCIAL_ROLES = ['super_admin', 'ketua_dkm', 'wakil_ketua', 'bendahara', 'admin_keuangan'];

    public function index(Request $request): JsonResponse
    {
        $funds = Fund::query()
            ->active()
            ->orderBy('code')
            ->get()
            ->map(fn (Fund $fund) => $this->present($fund, withDonations: true));

        return $this->ok($funds);
    }

    /**
     * Public transparency endpoint.
     *
     * Whitelisted fields only: no donor rows, no descriptions, no account
     * numbers. A reader learns how much sits in each fund, nothing about people.
     */
    public function publicSummary(): JsonResponse
    {
        $funds = Fund::query()
            ->active()
            ->orderBy('code')
            ->get()
            ->map(fn (Fund $fund) => $this->present($fund, withDonations: false));

        return $this->ok([
            'funds' => $funds,
            'generated_at' => now()->toIso8601String(),
            'note' => 'Saldo dihitung dari transaksi berstatus disetujui. Donasi yang belum disetor bendahara tidak termasuk.',
        ]);
    }

    private function present(Fund $fund, bool $withDonations): array
    {
        $row = [
            'id' => $fund->id,
            'code' => $fund->code,
            'name' => $fund->name,
            'kind' => $fund->kind,
            'restricted' => $fund->restricted,
            'balance' => $fund->ledgerBalance(),
        ];

        if ($withDonations) {
            // Reported separately and never added to `balance`: a donation is a
            // promise until a treasurer records the deposit in the ledger.
            $row['donations_recorded'] = (int) $fund->donations()
                ->whereIn('status', ['Verifikasi', 'Diterima'])
                ->sum('amount');
        }

        return $row;
    }
}
