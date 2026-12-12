<?php

namespace Tests\Feature;

use App\Models\DonationCampaign;
use App\Models\DonorRecord;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Donation domain CRUD + RBAC.
 *
 * RM review flagged: relawan had full apiResource access on donor-records,
 * including destroy. A volunteer must be able to RECORD donations (proof
 * checking work) but not delete financial records.
 */
class DonationApiTest extends TestCase
{
    use RefreshDatabase;

    private function tokenFor(string $role): string
    {
        $this->seed(\Database\Seeders\RoleSeeder::class);
        $user = User::factory()->create(['role' => $role]);
        $user->assignRole($role);

        return $user->createToken('test')->plainTextToken;
    }

    private function createCampaign(): DonationCampaign
    {
        return DonationCampaign::create([
            'title' => 'Renovasi Tempat Wudhu',
            'category' => 'Pembangunan',
            'target_amount' => 50_000_000,
            'collected_amount' => 0,
            'donor_count' => 0,
            'deadline' => now()->addMonth()->toDateString(),
        ]);
    }

    private function donorPayload(int $campaignId): array
    {
        return [
            'donor_name' => 'Budi Santoso',
            'phone' => '081234567890',
            'donation_campaign_id' => $campaignId,
            'amount' => 100_000,
            'method' => 'QRIS',
            'date' => now()->toDateString(),
            'status' => 'Verifikasi',
            'is_anonymous' => false,
        ];
    }

    // ── Campaign (public read) ──────────────────────────────────────────

    public function test_campaign_list_is_public(): void
    {
        $this->createCampaign();

        $this->getJson('/api/donation-campaigns')
            ->assertOk()
            ->assertJsonFragment(['title' => 'Renovasi Tempat Wudhu']);
    }

    // ── Donor records ───────────────────────────────────────────────────

    public function test_relawan_can_record_a_donation(): void
    {
        $campaign = $this->createCampaign();
        $token = $this->tokenFor('relawan');

        $this->withToken($token)->postJson('/api/donor-records', $this->donorPayload($campaign->id))
            ->assertCreated();
    }

    public function test_relawan_cannot_delete_a_donation_record(): void
    {
        $campaign = $this->createCampaign();
        $donor = DonorRecord::create($this->donorPayload($campaign->id));
        $token = $this->tokenFor('relawan');

        $this->withToken($token)->deleteJson("/api/donor-records/{$donor->id}")
            ->assertStatus(403);
    }

    public function test_bendahara_can_delete_a_donation_record(): void
    {
        $campaign = $this->createCampaign();
        $donor = DonorRecord::create($this->donorPayload($campaign->id));
        $token = $this->tokenFor('bendahara');

        $this->withToken($token)->deleteJson("/api/donor-records/{$donor->id}")
            ->assertOk();
    }

    public function test_sekretaris_cannot_access_donor_records(): void
    {
        $this->createCampaign();
        $token = $this->tokenFor('sekretaris');

        $this->withToken($token)->getJson('/api/donor-records')->assertStatus(403);
    }
}
