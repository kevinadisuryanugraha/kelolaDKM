<?php

namespace Tests\Feature;

use App\Models\CMSArticle;
use App\Models\DonationCampaign;
use App\Models\DonorRecord;
use App\Models\FinancialTransaction;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Guards for the API issues found in the audit: drafts leaking through the
 * public CMS feed, wildcard search abuse, donor PII reachable by volunteers,
 * the double-role delete route, and a webhook that trusted its own amount.
 */
class ApiHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(\RoleSeeder::class);
    }

    private function actingAsRole(string $role): void
    {
        $user = User::factory()->create(['password' => bcrypt('password123')]);
        $user->assignRole($role);

        $login = $this->postJson('/api/login', [
            'email' => $user->email,
            'password' => 'password123',
        ])->assertStatus(200);

        $csrf = $login->getCookie(config('dkm.csrf_cookie'), false)->getValue();

        $this->withCredentials()
            ->withUnencryptedCookie(config('dkm.session_cookie'), $login->getCookie(config('dkm.session_cookie'), false)->getValue())
            ->withUnencryptedCookie(config('dkm.csrf_cookie'), $csrf)
            ->withHeader('X-XSRF-TOKEN', $csrf);
    }

    private function article(string $title, bool $published): CMSArticle
    {
        return CMSArticle::create([
            'title' => $title,
            'category' => 'Berita',
            'author' => 'Sekretaris',
            'date' => now()->toDateString(),
            'summary' => $title,
            'content' => 'Isi artikel '.$title,
            'is_published' => $published,
            'views' => 0,
        ]);
    }

    private function campaign(): DonationCampaign
    {
        return DonationCampaign::create([
            'title' => 'Renovasi Tempat Wudhu',
            'category' => 'Pembangunan',
            'description' => 'Perbaikan tempat wudhu',
            'target_amount' => 50000000,
            'collected_amount' => 0,
            'donor_count' => 0,
            'deadline' => now()->addMonth()->toDateString(),
            'is_active' => true,
        ]);
    }

    public function test_public_cms_feed_hides_unpublished_drafts(): void
    {
        $this->article('Draf Internal', false);
        $this->article('Berita Terbit', true);

        $response = $this->getJson('/api/cms-articles')->assertStatus(200);

        $titles = collect($response->json('data.data'))->pluck('title');
        $this->assertTrue($titles->contains('Berita Terbit'));
        $this->assertFalse($titles->contains('Draf Internal'), 'A draft leaked into the public feed.');
    }

    public function test_public_cms_cannot_fetch_a_draft_by_id(): void
    {
        $draft = $this->article('Draf Terlarang', false);

        $this->getJson('/api/cms-articles/'.$draft->id)->assertStatus(404);
    }

    public function test_search_wildcards_do_not_match_every_row(): void
    {
        $this->actingAsRole('bendahara');

        FinancialTransaction::create([
            'ref_number' => 'INV/20260101/001',
            'date' => now()->toDateString(),
            'type' => 'Masuk',
            'account_code' => '401.01',
            'account_name' => 'Infaq Umum',
            'description' => 'Infaq Jumat',
            'amount' => 100000,
            'category' => 'Infaq / Donasi',
            'recorded_by' => 'Bendahara DKM',
            'status' => 'Pending',
        ]);

        $this->getJson('/api/financial-transactions?search=%25')
            ->assertStatus(200)
            ->assertJsonPath('data.total', 0);

        $this->getJson('/api/financial-transactions?search=Jumat')
            ->assertStatus(200)
            ->assertJsonPath('data.total', 1);
    }

    public function test_volunteer_cannot_read_donor_contact_fields(): void
    {
        $this->actingAsRole('relawan');
        $campaign = $this->campaign();

        DonorRecord::create([
            'donor_name' => 'Ibu Aisyah',
            'phone' => '081200000123',
            'email' => 'aisyah@example.com',
            'donation_campaign_id' => $campaign->id,
            'amount' => 150000,
            'method' => 'Transfer BSI',
            'date' => now()->toDateString(),
            'status' => 'Verifikasi',
            'proof_url' => 'https://example.com/bukti.jpg',
            'order_id' => 'ORDER-123',
        ]);

        $row = $this->getJson('/api/donor-records')->assertStatus(200)->json('data.data.0');

        // Volunteers need the phone to follow up; payment references and the
        // transfer proof are treasurer-only.
        $this->assertSame('081200000123', $row['phone']);
        $this->assertArrayNotHasKey('email', $row);
        $this->assertArrayNotHasKey('proof_url', $row);
        $this->assertArrayNotHasKey('order_id', $row);
        $this->assertArrayNotHasKey('snap_token', $row);
    }

    public function test_treasurer_may_delete_a_donation_record(): void
    {
        $this->actingAsRole('bendahara');
        $campaign = $this->campaign();

        $record = DonorRecord::create([
            'donor_name' => 'Bapak Uji',
            'phone' => '081200000999',
            'donation_campaign_id' => $campaign->id,
            'amount' => 100000,
            'method' => 'Cash / Tunai',
            'date' => now()->toDateString(),
            'status' => 'Verifikasi',
        ]);

        $this->deleteJson('/api/donor-records/'.$record->id)->assertStatus(200);
        $this->assertDatabaseMissing('donor_records', ['id' => $record->id]);
    }

    public function test_volunteer_may_not_delete_a_donation_record(): void
    {
        $this->actingAsRole('relawan');
        $campaign = $this->campaign();

        $record = DonorRecord::create([
            'donor_name' => 'Bapak Uji',
            'phone' => '081200000998',
            'donation_campaign_id' => $campaign->id,
            'amount' => 100000,
            'method' => 'Cash / Tunai',
            'date' => now()->toDateString(),
            'status' => 'Verifikasi',
        ]);

        $this->deleteJson('/api/donor-records/'.$record->id)->assertStatus(403);
    }

    public function test_webhook_rejects_a_gross_amount_that_differs_from_the_donation(): void
    {
        // Kunci harus diisi: dengan kunci kosong signature menjadi hash data
        // publik, dan webhook sengaja menolak sebelum memeriksa nominal.
        config(['services.midtrans.server_key' => 'test-server-key']);

        $campaign = $this->campaign();

        $donor = DonorRecord::create([
            'donor_name' => 'Bapak Uji',
            'phone' => '081200000777',
            'donation_campaign_id' => $campaign->id,
            'amount' => 100000,
            'method' => 'QRIS',
            'date' => now()->toDateString(),
            'status' => 'Verifikasi',
            'order_id' => 'ORDER-AMOUNT-1',
        ]);

        $statusCode = '200';
        $grossAmount = '1000.00'; // One thousand, not the recorded one hundred thousand.
        $signature = hash('sha512', 'ORDER-AMOUNT-1'.$statusCode.$grossAmount.config('services.midtrans.server_key'));

        $this->postJson('/api/midtrans/webhook', [
            'order_id' => 'ORDER-AMOUNT-1',
            'status_code' => $statusCode,
            'gross_amount' => $grossAmount,
            'transaction_status' => 'settlement',
            'signature_key' => $signature,
            'fraud_status' => 'accept',
        ])->assertStatus(422);

        $this->assertSame('Verifikasi', $donor->fresh()->status);
    }
}
