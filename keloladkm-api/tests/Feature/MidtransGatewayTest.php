<?php

namespace Tests\Feature;

use App\Models\DonationCampaign;
use App\Models\DonorRecord;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\TestCase;

class MidtransGatewayTest extends TestCase
{
    use RefreshDatabase;

    private string $serverKey = 'test-server-key';

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\Database\Seeders\RoleSeeder::class);
        config(['services.midtrans.server_key' => $this->serverKey]);
    }

    private function signature(string $orderId, string $statusCode, string $grossAmount): string
    {
        return hash('sha512', $orderId . $statusCode . $grossAmount . $this->serverKey);
    }

    private function createDonor(array $attributes = []): DonorRecord
    {
        $campaign = DonationCampaign::create([
            'title' => 'Renovasi Tempat Wudhu',
            'category' => 'Pembangunan',
            'target_amount' => 50_000_000,
            'collected_amount' => 1_000_000,
            'donor_count' => 4,
            'deadline' => now()->addMonth()->toDateString(),
        ]);

        return DonorRecord::create(array_merge([
            'donor_name' => 'Hamba Allah',
            'phone' => '081234567890',
            'donation_campaign_id' => $campaign->id,
            'amount' => 250_000,
            'method' => 'QRIS',
            'date' => now()->toDateString(),
            'status' => 'Verifikasi',
            'is_anonymous' => false,
        ], $attributes));
    }

    private function actingAsSuperAdmin(): User
    {
        $user = User::factory()->create(['role' => 'super_admin']);
        $user->assignRole('super_admin');

        return $user;
    }

    // ── Snap token ──────────────────────────────────────────────────────

    public function test_snap_token_requires_authentication(): void
    {
        $this->postJson('/api/payments/snap-token', ['donor_record_id' => 1])
            ->assertStatus(401);
    }

    public function test_snap_token_created_for_pending_donor_record(): void
    {
        config(['services.midtrans.server_key' => $this->serverKey]);
        Http::fake([
            'app.sandbox.midtrans.com/v2/transactions' => Http::response([
                'token' => 'sb-mock-token-123',
                'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/sb-mock-token-123',
            ], 201),
        ]);

        $donor = $this->createDonor();

        $this->actingAs($this->actingAsSuperAdmin(), 'sanctum')
            ->postJson('/api/payments/snap-token', ['donor_record_id' => $donor->id])
            ->assertOk()
            ->assertJsonStructure(['data' => ['token', 'redirect_url', 'order_id']]);

        $donor->refresh();
        $this->assertNotNull($donor->snap_token);
        $this->assertNotNull($donor->order_id);
        $this->assertSame('pending', $donor->payment_status);
    }

    public function test_snap_token_rejected_for_already_accepted_donor_record(): void
    {
        config(['services.midtrans.server_key' => $this->serverKey]);

        $donor = $this->createDonor(['status' => 'Diterima']);

        $this->actingAs($this->actingAsSuperAdmin(), 'sanctum')
            ->postJson('/api/payments/snap-token', ['donor_record_id' => $donor->id])
            ->assertStatus(422);
    }

    // ── Webhook ─────────────────────────────────────────────────────────

    private function postWebhook(array $payload, ?string $signatureOverride = null): \Illuminate\Testing\TestResponse
    {
        $signature = $signatureOverride
            ?? $this->signature($payload['order_id'], $payload['status_code'], $payload['gross_amount']);

        return $this->postJson('/api/midtrans/webhook', array_merge($payload, ['signature_key' => $signature]));
    }

    public function test_webhook_rejects_invalid_signature(): void
    {
        $donor = $this->createDonor(['order_id' => 'DON-1-abc', 'payment_status' => 'pending']);

        $this->postWebhook([
            'order_id' => 'DON-1-abc',
            'status_code' => '200',
            'gross_amount' => '250000.00',
            'transaction_status' => 'settlement',
            'fraud_status' => 'accept',
        ], $signatureOverride = 'bad-signature')->assertStatus(403);

        $donor->refresh();
        $this->assertSame('Verifikasi', $donor->status);
        $this->assertSame('pending', $donor->payment_status);
    }

    public function test_webhook_settlement_accepts_donation_and_updates_campaign(): void
    {
        $donor = $this->createDonor(['order_id' => 'DON-2-abc', 'payment_status' => 'pending']);
        $campaignId = $donor->donation_campaign_id;

        $this->postWebhook([
            'order_id' => 'DON-2-abc',
            'status_code' => '200',
            'gross_amount' => '250000.00',
            'transaction_status' => 'settlement',
            'fraud_status' => 'accept',
        ])->assertOk();

        $donor->refresh();
        $this->assertSame('Diterima', $donor->status);
        $this->assertSame('settlement', $donor->payment_status);

        $campaign = DonationCampaign::find($campaignId);
        $this->assertSame(1_250_000, $campaign->collected_amount);
        $this->assertSame(5, $campaign->donor_count);
    }

    public function test_webhook_is_idempotent_on_replayed_settlement(): void
    {
        $donor = $this->createDonor(['order_id' => 'DON-3-abc', 'payment_status' => 'pending']);
        $campaignId = $donor->donation_campaign_id;

        $payload = [
            'order_id' => 'DON-3-abc',
            'status_code' => '200',
            'gross_amount' => '250000.00',
            'transaction_status' => 'settlement',
            'fraud_status' => 'accept',
        ];

        $this->postWebhook($payload)->assertOk();
        $this->postWebhook($payload)->assertOk(); // replay

        $campaign = DonationCampaign::find($campaignId);
        $this->assertSame(1_250_000, $campaign->collected_amount);
        $this->assertSame(5, $campaign->donor_count);
        $this->assertSame('Diterima', $donor->refresh()->status);
    }

    public function test_webhook_fails_closed_when_server_key_is_missing(): void
    {
        // With an empty key the signature becomes sha512(public data), so a
        // forged notification would verify. The endpoint must reject instead.
        config(['services.midtrans.server_key' => '']);

        $donor = $this->createDonor(['order_id' => 'DON-NOKEY-abc', 'payment_status' => 'pending']);

        $forged = hash('sha512', 'DON-NOKEY-abc' . '200' . '250000.00');

        $this->postJson('/api/midtrans/webhook', [
            'order_id' => 'DON-NOKEY-abc',
            'status_code' => '200',
            'gross_amount' => '250000.00',
            'transaction_status' => 'settlement',
            'fraud_status' => 'accept',
            'signature_key' => $forged,
        ])->assertStatus(403);

        $donor->refresh();
        $this->assertSame('Verifikasi', $donor->status);
        $this->assertSame('pending', $donor->payment_status);
    }

    public function test_webhook_rejects_gross_amount_mismatch(): void
    {
        $donor = $this->createDonor(['order_id' => 'DON-AMOUNT-abc', 'payment_status' => 'pending']);
        $campaignId = $donor->donation_campaign_id;

        // Signature valid, but the amount is not the one we recorded: a valid
        // signature only proves Midtrans sent it, not what it is for.
        $this->postWebhook([
            'order_id' => 'DON-AMOUNT-abc',
            'status_code' => '200',
            'gross_amount' => '10000.00',
            'transaction_status' => 'settlement',
            'fraud_status' => 'accept',
        ])->assertStatus(422);

        $donor->refresh();
        $this->assertSame('Verifikasi', $donor->status);
        $this->assertSame('pending', $donor->payment_status);

        $campaign = DonationCampaign::find($campaignId);
        $this->assertSame(1_000_000, $campaign->collected_amount);
        $this->assertSame(4, $campaign->donor_count);
    }

    public function test_two_notifications_holding_stale_records_move_totals_once(): void
    {
        // Models the actual race: Midtrans retries (or sends capture and then
        // settlement) while the first request is still in flight, so both
        // handlers start from a record they read as 'pending'. Checking only
        // the in-memory copy would count the donation twice.
        $donor = $this->createDonor(['order_id' => 'DON-RACE-abc', 'payment_status' => 'pending']);
        $campaignId = $donor->donation_campaign_id;

        $first = DonorRecord::findOrFail($donor->id);
        $second = DonorRecord::findOrFail($donor->id);
        $this->assertSame('pending', $first->payment_status);
        $this->assertSame('pending', $second->payment_status);

        $service = app(\App\Services\MidtransService::class);
        $service->applyWebhookStatus($first, 'settlement', 'accept');
        $service->applyWebhookStatus($second, 'settlement', 'accept');

        $campaign = DonationCampaign::find($campaignId);
        $this->assertSame(1_250_000, $campaign->collected_amount);
        $this->assertSame(5, $campaign->donor_count);
        $this->assertSame('Diterima', $donor->refresh()->status);
        $this->assertSame('settlement', $donor->payment_status);
    }

    public function test_capture_then_settlement_counts_the_donation_once(): void
    {
        $donor = $this->createDonor(['order_id' => 'DON-CAP-abc', 'payment_status' => 'pending']);
        $campaignId = $donor->donation_campaign_id;

        $payload = [
            'order_id' => 'DON-CAP-abc',
            'status_code' => '200',
            'gross_amount' => '250000.00',
            'fraud_status' => 'accept',
        ];

        $this->postWebhook($payload + ['transaction_status' => 'capture'])->assertOk();
        $this->postWebhook($payload + ['transaction_status' => 'settlement'])->assertOk();

        $campaign = DonationCampaign::find($campaignId);
        $this->assertSame(1_250_000, $campaign->collected_amount);
        $this->assertSame(5, $campaign->donor_count);

        // capture disimpan sebagai settlement: kolomnya enum terbatas, dan
        // keduanya sama-sama berarti uang sudah masuk.
        $this->assertSame('settlement', $donor->refresh()->payment_status);
    }

    public function test_webhook_expire_rejects_donation_without_campaign_change(): void
    {
        $donor = $this->createDonor(['order_id' => 'DON-4-abc', 'payment_status' => 'pending']);
        $campaignId = $donor->donation_campaign_id;

        $this->postWebhook([
            'order_id' => 'DON-4-abc',
            'status_code' => '200',
            'gross_amount' => '250000.00',
            'transaction_status' => 'expire',
        ])->assertOk();

        $donor->refresh();
        $this->assertSame('Ditolak', $donor->status);
        $this->assertSame('expire', $donor->payment_status);

        $campaign = DonationCampaign::find($campaignId);
        $this->assertSame(1_000_000, $campaign->collected_amount);
        $this->assertSame(4, $campaign->donor_count);
    }

    public function test_webhook_returns_404_for_unknown_order(): void
    {
        $this->postWebhook([
            'order_id' => 'DON-UNKNOWN-999',
            'status_code' => '200',
            'gross_amount' => '250000.00',
            'transaction_status' => 'settlement',
        ])->assertStatus(404);
    }
}
