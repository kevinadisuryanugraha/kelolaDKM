<?php

namespace App\Http\Controllers;

use App\Models\FinancialAccount;
use App\Models\FinancialTransaction;
use App\Models\Fund;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class FinancialTransactionController extends BaseApiController
{
    protected $model = FinancialTransaction::class;

    protected $searchable = ['description', 'ref_number', 'account_name', 'category'];

    protected $rules = [
        'date' => 'required|date',
        'type' => 'required|in:Masuk,Keluar',
        'account_code' => 'required|string|max:20',
        'account_name' => 'required|string',
        'description' => 'required|string',
        'amount' => 'required|integer|min:1',
        'category' => 'required|string',
        'recorded_by' => 'required|string',
        'status' => 'in:Pending,Approved,Rejected',
        'user_id' => 'nullable|exists:users,id',
        // Idempotency key supplied by an offline client retry.
        'client_ref' => 'nullable|string|max:100',
        // Money must land in a fund. Omitted = the masjid's operational fund.
        'fund_id' => 'nullable|integer',
        // A restricted fund (zakat, wakaf) may only be spent with an explicit
        // acknowledgement, because spending it on the wrong thing is a
        // religious problem, not just an accounting one.
        'restricted_expense_ack' => 'sometimes|boolean',
    ];

    public function store(Request $request)
    {
        $data = $request->validate($this->rules);

        $data['fund_id'] = $this->resolveFundId($data, $request);
        unset($data['restricted_expense_ack']);

        // A replayed offline write must not create a second transaction or move
        // the balance twice. Return the row the first attempt created.
        if (! empty($data['client_ref'])) {
            $existing = FinancialTransaction::where('client_ref', $data['client_ref'])->first();
            if ($existing) {
                return $this->ok($existing);
            }
        }

        $record = DB::transaction(function () use ($request, $data) {
            $data['ref_number'] = ($data['type'] === 'Masuk' ? 'INV/' : 'EXP/')
                .date('Ymd').'/'.str_pad((FinancialTransaction::max('id') ?? 0) + 1, 3, '0', STR_PAD_LEFT);

            // Retry on unique collision
            $attempts = 0;
            $newRecord = null;
            while ($attempts < 5) {
                try {
                    $newRecord = FinancialTransaction::create($data);
                    break;
                } catch (UniqueConstraintViolationException $e) {
                    $attempts++;
                    $data['ref_number'] = ($data['type'] === 'Masuk' ? 'INV/' : 'EXP/')
                        .date('Ymd').'/'.str_pad((FinancialTransaction::max('id') ?? 0) + 1 + $attempts, 3, '0', STR_PAD_LEFT);
                }
            }

            if (! $newRecord) {
                $newRecord = FinancialTransaction::create($data);
            }

            // Sync account balance if account exists
            $account = FinancialAccount::where('code', $data['account_code'])->first();
            if ($account) {
                if ($data['type'] === 'Masuk') {
                    $account->increment('balance', $data['amount']);
                } else {
                    $account->decrement('balance', $data['amount']);
                }
            }

            AuditLogController::log(
                $request,
                'CREATE_TRANSACTION',
                'Keuangan',
                "Transaksi {$data['type']} ({$newRecord->ref_number}): Rp ".number_format($data['amount'], 0, ',', '.')
            );

            return $newRecord;
        });

        return $this->created($record);
    }

    /**
     * Same fund authorization as store(): an update must not move a row into
     * another masjid's fund, nor silently spend a restricted fund.
     */
    public function update(Request $request, $id)
    {
        $record = FinancialTransaction::findOrFail($id);
        $rules = collect($this->rules)->map(fn ($rule) => str_replace('{id}', $id, $rule))->all();
        $data = $request->validate($rules);

        $data['fund_id'] = $this->resolveFundId(
            ['fund_id' => $data['fund_id'] ?? $record->fund_id, 'type' => $data['type'] ?? $record->type],
            $request,
        );
        unset($data['restricted_expense_ack']);

        $record->update($data);

        return $this->ok($record, 'Updated');
    }

    public function publicIndex()
    {
        // Public transparency endpoint — whitelist fields only so internal /
        // sensitive columns (status, recorded_by, user_id, receipt) never leak.
        return $this->ok(
            FinancialTransaction::query()
                ->where('status', 'Approved')
                ->latest()
                ->take(50)
                ->get(['ref_number', 'date', 'type', 'account_name', 'description', 'amount', 'category', 'fund_id'])
        );
    }

    /**
     * Resolve and authorize the fund for this write.
     *
     * `Fund::find()` runs through the tenant global scope, so a fund id from
     * another masjid resolves to null instead of being written across tenants.
     */
    private function resolveFundId(array $data, Request $request): int
    {
        $fundId = $data['fund_id'] ?? null;

        $fund = $fundId === null
            ? Fund::query()->active()->where('code', 'OPS')->first() ?? Fund::query()->active()->orderBy('id')->first()
            : Fund::query()->find($fundId);

        if (! $fund) {
            throw ValidationException::withMessages([
                'fund_id' => 'Dana tidak ditemukan untuk masjid ini.',
            ]);
        }

        if ($fund->restricted && ($data['type'] ?? null) === 'Keluar' && ! $request->boolean('restricted_expense_ack')) {
            throw ValidationException::withMessages([
                'fund_id' => "Dana {$fund->name} dibatasi. Kirim restricted_expense_ack=true bila pengeluaran ini memang untuk {$fund->name}.",
            ]);
        }

        return $fund->id;
    }
}
