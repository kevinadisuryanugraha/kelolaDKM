<?php

namespace Tests\Feature;

use App\Models\FinancialTransaction;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicFinancialApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
    }

    public function test_public_endpoint_requires_no_authentication(): void
    {
        $this->getJson('/api/financial-transactions/public')->assertStatus(200);
    }

    public function test_public_endpoint_only_returns_approved_transactions(): void
    {
        FinancialTransaction::create([
            'ref_number' => 'INV/20260101/001', 'date' => '2026-01-01', 'type' => 'Masuk',
            'account_code' => '1-1000', 'account_name' => 'Kas Operasional',
            'description' => 'Infaq Jumat', 'amount' => 500000, 'category' => 'Infaq',
            'recorded_by' => 'Bendahara', 'status' => 'Approved',
        ]);
        FinancialTransaction::create([
            'ref_number' => 'EXP/20260102/002', 'date' => '2026-01-02', 'type' => 'Keluar',
            'account_code' => '1-1000', 'account_name' => 'Kas Operasional',
            'description' => 'Belanja ATK', 'amount' => 100000, 'category' => 'Operasional',
            'recorded_by' => 'Bendahara', 'status' => 'Pending',
        ]);

        $rows = $this->getJson('/api/financial-transactions/public')->json('data');

        $this->assertCount(1, $rows, 'Hanya transaksi Approved yang tampil publik.');
        $this->assertSame('INV/20260101/001', $rows[0]['ref_number']);
    }

    public function test_public_endpoint_does_not_leak_internal_fields(): void
    {
        FinancialTransaction::create([
            'ref_number' => 'INV/20260103/003', 'date' => '2026-01-03', 'type' => 'Masuk',
            'account_code' => '1-1000', 'account_name' => 'Kas Operasional',
            'description' => 'Donasi pembangunan', 'amount' => 1000000, 'category' => 'Pembangunan',
            'recorded_by' => 'Rahasia', 'status' => 'Approved',
        ]);

        $row = $this->getJson('/api/financial-transactions/public')->json('data.0');

        // Public transparency fields — allowed.
        foreach (['ref_number', 'date', 'type', 'account_name', 'description', 'amount', 'category'] as $field) {
            $this->assertArrayHasKey($field, $row);
        }
        // Internal / sensitive fields — must never leak.
        foreach (['status', 'recorded_by', 'user_id', 'receipt_url', 'account_code', 'created_at', 'updated_at'] as $field) {
            $this->assertArrayNotHasKey($field, $row, "Field internal '$field' tidak boleh bocor ke publik.");
        }
    }
}
