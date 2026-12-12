<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardOverviewTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    private function createTokenForRole(string $role): string
    {
        $user = User::factory()->create(['role' => $role]);
        $user->assignRole($role);
        return $user->createToken('test-' . $role)->plainTextToken;
    }

    public function test_guest_gets_401(): void
    {
        $this->getJson('/api/dashboard/overview')->assertStatus(401);
    }

    public function test_bendahara_sees_financial_overview(): void
    {
        $token = $this->createTokenForRole('bendahara');

        $response = $this->withToken($token)->getJson('/api/dashboard/overview');

        $response->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'success',
                'data' => [
                    'financial' => ['total_transactions', 'total_donations', 'total_campaigns'],
                    'operational' => ['total_inventory', 'total_room_bookings'],
                ],
            ]);
    }

    public function test_super_admin_sees_financial_overview(): void
    {
        $token = $this->createTokenForRole('super_admin');

        $this->withToken($token)->getJson('/api/dashboard/overview')
            ->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'success',
                'data' => ['financial' => ['total_transactions', 'total_donations']],
            ]);
    }

    public function test_relawan_does_NOT_see_financial_figures(): void
    {
        $token = $this->createTokenForRole('relawan');

        $response = $this->withToken($token)->getJson('/api/dashboard/overview');

        $response->assertStatus(200)->assertJsonPath('success', true);

        $data = $response->json('data');
        $this->assertArrayNotHasKey('financial', $data, 'Relawan tidak boleh melihat ringkasan finansial.');
        $this->assertArrayHasKey('operational', $data, 'Relawan tetap melihat data operasional.');
    }

    public function test_sekretaris_does_NOT_see_financial_figures(): void
    {
        $token = $this->createTokenForRole('sekretaris');

        $data = $this->withToken($token)->getJson('/api/dashboard/overview')->json('data');

        $this->assertArrayNotHasKey('financial', $data);
        $this->assertArrayHasKey('operational', $data);
    }

    public function test_recent_audit_logs_are_not_exposed_to_non_overseers(): void
    {
        // Audit log terakhir hanya untuk super_admin/ketua/wakil.
        $token = $this->createTokenForRole('relawan');

        $data = $this->withToken($token)->getJson('/api/dashboard/overview')->json('data');

        $this->assertArrayNotHasKey('recent_audit_logs', $data);
    }

    public function test_response_is_cached_within_ttl_window(): void
    {
        $token = $this->createTokenForRole('bendahara');

        $first = $this->withToken($token)->getJson('/api/dashboard/overview');
        $second = $this->withToken($token)->getJson('/api/dashboard/overview');

        $first->assertStatus(200);
        $second->assertStatus(200);
        // Same payload (cache hit) — deterministic aggregates.
        $this->assertSame($first->json('data'), $second->json('data'));
    }
}
