<?php

namespace Tests\Feature;

use App\Models\DonationCampaign;
use App\Models\DonorRecord;
use App\Models\FinancialTransaction;
use App\Models\Fund;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * A single cash balance cannot answer "was zakat spent on the electricity
 * bill?". These tests pin the two rules that make the answer possible:
 * balances are derived from the ledger, and restricted funds need an explicit
 * acknowledgement before money leaves them.
 */
class FundSeparationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function token(): string
    {
        $user = User::factory()->create(['role' => 'bendahara', 'masjid_id' => 1]);
        $user->assignRole('bendahara');

        return $user->createToken('test-bendahara')->plainTextToken;
    }

    private function fund(string $code): Fund
    {
        return Fund::query()->where('code', $code)->firstOrFail();
    }

    private function write(string $type, int $amount, string $fundCode, string $status = 'Approved', array $extra = []): FinancialTransaction
    {
        $tx = new FinancialTransaction;
        $tx->forceFill(array_merge([
            'ref_number' => strtoupper($type).'/TEST/'.uniqid(),
            'date' => '2026-08-18',
            'type' => $type,
            'account_code' => 'KAS',
            'account_name' => 'Kas Masjid',
            'description' => 'Uji dana',
            'amount' => $amount,
            'category' => 'Lainnya',
            'recorded_by' => 'Bendahara',
            'status' => $status,
            'fund_id' => $this->fund($fundCode)->id,
        ], $extra))->save();

        return $tx;
    }

    public function test_default_funds_exist_for_the_first_masjid(): void
    {
        $codes = Fund::query()->orderBy('code')->pluck('code')->all();

        $this->assertSame(['INFAQ', 'OPS', 'WAKAF', 'ZAKAT'], $codes);
        $this->assertTrue($this->fund('ZAKAT')->restricted);
        $this->assertTrue($this->fund('WAKAF')->restricted);
        $this->assertFalse($this->fund('OPS')->restricted);
    }

    public function test_balance_is_derived_from_approved_ledger_rows_only(): void
    {
        $this->write('Masuk', 1_000_000, 'OPS');
        $this->write('Keluar', 250_000, 'OPS');
        $this->write('Masuk', 400_000, 'OPS', 'Pending');

        $row = collect($this->withToken($this->token())->getJson('/api/funds')->json('data'))
            ->firstWhere('code', 'OPS');

        $this->assertSame(750_000, $row['balance'], 'Baris Pending tidak boleh menambah saldo.');
    }

    public function test_balances_are_separate_per_fund(): void
    {
        $this->write('Masuk', 900_000, 'OPS');
        $this->write('Masuk', 300_000, 'ZAKAT');
        $this->write('Keluar', 100_000, 'ZAKAT');

        $rows = collect($this->withToken($this->token())->getJson('/api/funds')->json('data'))->keyBy('code');

        $this->assertSame(900_000, $rows['OPS']['balance']);
        $this->assertSame(200_000, $rows['ZAKAT']['balance']);
        $this->assertSame(0, $rows['WAKAF']['balance']);
    }

    public function test_donations_are_reported_separately_and_not_added_to_balance(): void
    {
        $this->write('Masuk', 100_000, 'INFAQ');

        $campaign = DonationCampaign::create([
            'title' => 'Renovasi Tempat Wudhu',
            'category' => 'Pembangunan',
            'target_amount' => 10_000_000,
            'collected_amount' => 0,
            'donor_count' => 0,
            'deadline' => '2026-12-31',
            'description' => 'Uji pemisahan dana',
        ]);

        $donation = new DonorRecord;
        $donation->forceFill([
            'donor_name' => 'Hamba Allah',
            'phone' => '081200000000',
            'donation_campaign_id' => $campaign->id,
            'amount' => 5_000_000,
            'method' => 'Transfer BSI',
            'date' => '2026-08-18',
            'status' => 'Diterima',
            'fund_id' => $this->fund('INFAQ')->id,
        ])->save();

        $row = collect($this->withToken($this->token())->getJson('/api/funds')->json('data'))
            ->firstWhere('code', 'INFAQ');

        // Janji donasi tidak boleh dihitung sebagai uang yang sudah ada di kas.
        $this->assertSame(100_000, $row['balance']);
        $this->assertSame(5_000_000, $row['donations_recorded']);
    }

    public function test_restricted_fund_expense_requires_acknowledgement(): void
    {
        $zakat = $this->fund('ZAKAT');
        $token = $this->token();

        $payload = [
            'date' => '2026-08-18',
            'type' => 'Keluar',
            'account_code' => 'KAS',
            'account_name' => 'Kas Masjid',
            'description' => 'Beli lampu',
            'amount' => 150_000,
            'category' => 'Operasional',
            'recorded_by' => 'Bendahara',
            'fund_id' => $zakat->id,
        ];

        $this->withToken($token)->postJson('/api/financial-transactions', $payload)
            ->assertStatus(422)
            ->assertJsonValidationErrors('fund_id');

        $this->withToken($token)
            ->postJson('/api/financial-transactions', $payload + ['restricted_expense_ack' => true])
            ->assertStatus(201);

        $this->assertSame(-150_000, $this->fund('ZAKAT')->ledgerBalance());
    }

    public function test_transaction_without_fund_lands_in_the_operational_fund(): void
    {
        $this->withToken($this->token())->postJson('/api/financial-transactions', [
            'date' => '2026-08-18',
            'type' => 'Masuk',
            'account_code' => 'KAS',
            'account_name' => 'Kas Masjid',
            'description' => 'Infaq Jumat',
            'amount' => 200_000,
            'category' => 'Infaq',
            'recorded_by' => 'Bendahara',
        ])->assertStatus(201)->assertJsonPath('data.fund_id', $this->fund('OPS')->id);
    }

    public function test_public_summary_exposes_balances_but_no_people(): void
    {
        $this->write('Masuk', 500_000, 'OPS');

        $payload = $this->getJson('/api/funds/public')->assertStatus(200)->json('data');

        $this->assertArrayHasKey('funds', $payload);
        $this->assertArrayHasKey('note', $payload);
        $this->assertArrayHasKey('generated_at', $payload);

        $row = collect($payload['funds'])->firstWhere('code', 'OPS');
        $this->assertSame(500_000, $row['balance']);
        $this->assertArrayNotHasKey('donations_recorded', $row, 'Ringkasan publik tidak memuat angka donasi per orang.');
        foreach ($payload['funds'] as $fund) {
            $this->assertArrayNotHasKey('donor_name', $fund);
            $this->assertArrayNotHasKey('description', $fund);
        }
    }
}
