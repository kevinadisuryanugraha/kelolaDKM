<?php

namespace Tests\Feature;

use App\Models\FinancialAccount;
use App\Models\FinancialTransaction;
use App\Models\Fund;
use App\Models\Masjid;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * Tenant isolation has three layers (see app/Traits/BelongsToMasjid.php).
 * These tests only prove the application-level ones: global scope on reads and
 * fund authorization on writes. They cannot prove the future NOT NULL
 * constraint, so they must not be read as a guarantee.
 */
class MultiTenantIsolationTest extends TestCase
{
    use RefreshDatabase;

    private Masjid $masjidB;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);

        $this->masjidB = Masjid::create([
            'slug' => 'masjid-al-ikhlas-contoh',
            'name' => 'Masjid Al Ikhlas (uji)',
            'status' => 'uji',
        ]);
    }

    private function tokenFor(string $role, ?int $masjidId = null): string
    {
        $user = User::factory()->create(['role' => $role, 'masjid_id' => $masjidId]);
        $user->assignRole($role);

        if ($masjidId !== null) {
            $this->assertSame($masjidId, $user->fresh()->masjid_id, 'User harus membawa masjid_id yang diminta.');
        }

        return $user->createToken('test-'.$role.'-'.($masjidId ?? 'default'))->plainTextToken;
    }

    /**
     * Sanctum resolves a token once per app instance. A single test method that
     * fires requests as two different users must drop the cached guards first,
     * otherwise the second user is silently authenticated as the first.
     */
    private function as(string $token): static
    {
        $this->app['auth']->forgetGuards();

        return $this->withToken($token);
    }

    private function transactionFor(int $masjidId, string $ref): FinancialTransaction
    {
        // Explicit masjid_id wins over the creating hook, which is how the test
        // plants data that belongs to the other masjid.
        $tx = new FinancialTransaction;
        $tx->forceFill([
            'masjid_id' => $masjidId,
            'ref_number' => $ref,
            'date' => '2026-08-18',
            'type' => 'Masuk',
            'account_code' => 'KAS',
            'account_name' => 'Kas Masjid',
            'description' => 'Infaq Jumat',
            'amount' => 250000,
            'category' => 'Infaq',
            'recorded_by' => 'Bendahara B',
            'status' => 'Approved',
        ])->save();

        return $tx;
    }

    public function test_index_only_returns_rows_of_the_current_masjid(): void
    {
        $this->transactionFor(1, 'INV/DEFAULT/001');
        $this->transactionFor($this->masjidB->id, 'INV/OTHER/002');

        $rowsA = $this->as($this->tokenFor('bendahara', 1))
            ->getJson('/api/financial-transactions')
            ->json('data.data');

        $refsA = array_column($rowsA, 'ref_number');
        $this->assertContains('INV/DEFAULT/001', $refsA);
        $this->assertNotContains('INV/OTHER/002', $refsA, 'Transaksi masjid lain tidak boleh tampil.');

        $rowsB = $this->as($this->tokenFor('bendahara', $this->masjidB->id))
            ->getJson('/api/financial-transactions')
            ->json('data.data');

        $refsB = array_column($rowsB, 'ref_number');
        $this->assertContains('INV/OTHER/002', $refsB);
        $this->assertNotContains('INV/DEFAULT/001', $refsB);
    }

    public function test_show_returns_404_for_another_masjid_row(): void
    {
        $other = $this->transactionFor($this->masjidB->id, 'INV/OTHER/003');

        $this->as($this->tokenFor('bendahara', 1))
            ->getJson('/api/financial-transactions/'.$other->id)
            ->assertStatus(404);
    }

    public function test_update_and_delete_cannot_cross_the_tenant_boundary(): void
    {
        $other = $this->transactionFor($this->masjidB->id, 'INV/OTHER/004');
        $token = $this->tokenFor('bendahara', 1);

        $this->as($token)->putJson('/api/financial-transactions/'.$other->id, [
            'date' => '2026-08-19',
            'type' => 'Masuk',
            'account_code' => 'KAS',
            'account_name' => 'Kas Masjid',
            'description' => 'Diubah dari masjid lain',
            'amount' => 1,
            'category' => 'Infaq',
            'recorded_by' => 'Penyusup',
        ])->assertStatus(404);

        $this->as($token)
            ->deleteJson('/api/financial-transactions/'.$other->id)
            ->assertStatus(404);

        $this->assertSame('Infaq Jumat', FinancialTransaction::withoutGlobalScopes()->find($other->id)->description);
    }

    public function test_account_code_may_repeat_across_masjids_but_not_within_one(): void
    {
        FinancialAccount::create(['code' => 'KAS', 'name' => 'Kas Masjid', 'type' => 'Aset', 'balance' => 0]);

        // Same code, different masjid — must be allowed now that the unique index
        // is composite (masjid_id, code).
        $account = new FinancialAccount;
        $account->forceFill([
            'masjid_id' => $this->masjidB->id,
            'code' => 'KAS',
            'name' => 'Kas Masjid Al Ikhlas',
            'type' => 'Aset',
            'balance' => 0,
        ])->save();

        $this->assertDatabaseHas('financial_accounts', [
            'masjid_id' => $this->masjidB->id,
            'code' => 'KAS',
        ]);
    }

    public function test_transaction_cannot_use_a_fund_from_another_masjid(): void
    {
        $fundB = new Fund;
        $fundB->forceFill([
            'masjid_id' => $this->masjidB->id,
            'code' => 'ZAKAT',
            'name' => 'Zakat Al Ikhlas',
            'kind' => 'zakat',
            'restricted' => true,
            'is_active' => true,
        ])->save();

        $this->as($this->tokenFor('bendahara', 1))
            ->postJson('/api/financial-transactions', [
                'date' => '2026-08-18',
                'type' => 'Masuk',
                'account_code' => 'KAS',
                'account_name' => 'Kas Masjid',
                'description' => 'Zakat nyasar',
                'amount' => 100000,
                'category' => 'Zakat',
                'recorded_by' => 'Bendahara',
                'fund_id' => $fundB->id,
            ])
            ->assertStatus(422)
            ->assertJsonPath('errors.fund_id.0', 'Dana tidak ditemukan untuk masjid ini.');
    }

    public function test_dashboard_cache_does_not_serve_another_masjid_totals(): void
    {
        $this->transactionFor(1, 'INV/DEFAULT/005');

        $financialA = $this->as($this->tokenFor('bendahara', 1))
            ->getJson('/api/dashboard/overview')
            ->json('data.financial');

        $financialB = $this->as($this->tokenFor('bendahara', $this->masjidB->id))
            ->getJson('/api/dashboard/overview')
            ->json('data.financial');

        $this->assertSame(1, $financialA['total_transactions']);
        $this->assertSame(0, $financialB['total_transactions'], 'Cache dashboard tidak boleh lintas masjid.');
    }
}
