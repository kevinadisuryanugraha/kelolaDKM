<?php

namespace Tests\Feature;

use App\Models\DonationCampaign;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/**
 * An offline write is replayed once the connection returns. The server must
 * treat the replay as the same write: one row, one balance/campaign movement.
 */
class IdempotentWriteTest extends TestCase
{
    use RefreshDatabase;

    private string $csrf;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\RoleSeeder::class);

        // RoleSeeder derives the sample password from DEFAULT_ADMIN_PASSWORD, which
          // differs between local .env and CI (.env.example). Pin it so this test
          // proves idempotency and not whatever the environment happens to hold.
        User::where('email', 'bendahara@masjidnuruliman.or.id')->firstOrFail()
            ->forceFill(['password' => Hash::make('password123')])
            ->save();

        $login = $this->postJson('/api/login', [
            'email' => 'bendahara@masjidnuruliman.or.id',
            'password' => 'password123',
        ])->assertStatus(200);

        $this->csrf = $login->getCookie(config('dkm.csrf_cookie'), false)->getValue();
        $this->withCredentials()
            ->withUnencryptedCookie(config('dkm.session_cookie'), $login->getCookie(config('dkm.session_cookie'), false)->getValue())
            ->withUnencryptedCookie(config('dkm.csrf_cookie'), $this->csrf)
            ->withHeader('X-XSRF-TOKEN', $this->csrf);
    }

    private function campaign(): DonationCampaign
    {
        return DonationCampaign::create([
            'title' => 'Renovasi Tempat Wudhu',
            'category' => 'Pembangunan',
            'description' => 'Perbaikan tempat wudhu jamaah',
            'target_amount' => 50000000,
            'collected_amount' => 0,
            'donor_count' => 0,
            'deadline' => now()->addMonth()->toDateString(),
            'is_active' => true,
        ]);
    }

    public function test_replayed_donation_is_stored_once(): void
    {
        $campaign = $this->campaign();

        $payload = [
            'donor_name' => 'Hamba Allah',
            'phone' => '081200000000',
            'donation_campaign_id' => $campaign->id,
            'amount' => 250000,
            'method' => 'Transfer BSI',
            'status' => 'Diterima',
            'client_ref' => 'DNR-LOCAL-1',
        ];

        $this->postJson('/api/donor-records', $payload)->assertStatus(201);
        $this->postJson('/api/donor-records', $payload)->assertStatus(200);

        $this->assertDatabaseCount('donor_records', 1);
        // The campaign total may only move once, otherwise the public progress
        // bar reports money that was never received.
        $this->assertDatabaseHas('donation_campaigns', [
            'id' => $campaign->id,
            'collected_amount' => 250000,
            'donor_count' => 1,
        ]);
    }

    public function test_unverified_donation_does_not_move_campaign_totals(): void
    {
        $campaign = $this->campaign();

        $this->postJson('/api/donor-records', [
            'donor_name' => 'Bapak Uji',
            'phone' => '081200000001',
            'donation_campaign_id' => $campaign->id,
            'amount' => 100000,
            'method' => 'QRIS',
            'client_ref' => 'DNR-LOCAL-2',
        ])->assertStatus(201);

        $this->assertDatabaseHas('donor_records', ['client_ref' => 'DNR-LOCAL-2', 'status' => 'Verifikasi']);
        $this->assertDatabaseHas('donation_campaigns', ['id' => $campaign->id, 'collected_amount' => 0]);
    }

    public function test_replayed_transaction_does_not_move_the_balance_twice(): void
    {
        \App\Models\FinancialAccount::create([
            'code' => '401.01',
            'name' => 'Infaq Umum',
            'type' => 'Penerimaan',
            'balance' => 0,
        ]);

        $payload = [
            'date' => now()->toDateString(),
            'type' => 'Masuk',
            'account_code' => '401.01',
            'account_name' => 'Infaq Umum',
            'description' => 'Infaq Jumat',
            'amount' => 150000,
            'category' => 'Infaq / Donasi',
            'recorded_by' => 'Bendahara DKM',
            'client_ref' => 'TRX-LOCAL-1',
        ];

        $this->postJson('/api/financial-transactions', $payload)->assertStatus(201);
        $this->postJson('/api/financial-transactions', $payload)->assertStatus(200);

        $this->assertDatabaseCount('financial_transactions', 1);
        $balance = (float) DB::table('financial_accounts')->where('code', '401.01')->value('balance');
        $this->assertSame(150000.0, $balance);
    }
}
