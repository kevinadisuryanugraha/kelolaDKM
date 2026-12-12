<?php

namespace App\Services;

use App\Models\DonorRecord;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class MidtransService
{
    private function serverKey(): string
    {
        return (string) config('services.midtrans.server_key');
    }

    private function apiBase(): string
    {
        return config('services.midtrans.is_production')
            ? 'https://app.midtrans.com'
            : 'https://app.sandbox.midtrans.com';
    }

    /**
     * Verify the webhook signature:
     * sha512(order_id + status_code + gross_amount + server_key).
     */
    public function verifySignature(string $orderId, string $statusCode, string $grossAmount, string $signature): bool
    {
        $expected = hash('sha512', $orderId . $statusCode . $grossAmount . $this->serverKey());

        return hash_equals($expected, $signature);
    }

    /**
     * Create a Snap transaction token for a pending donor record.
     *
     * @return array{token: string, redirect_url: string|null}
     */
    public function createSnapToken(DonorRecord $donor): array
    {
        if (! $donor->order_id) {
            $donor->order_id = sprintf('DON-%d-%s', $donor->id, Str::lower(Str::random(8)));
            $donor->save();
        }

        $response = Http::withHeaders([
            'Accept' => 'application/json',
            'Content-Type' => 'application/json',
            'Authorization' => 'Basic ' . base64_encode($this->serverKey() . ':'),
        ])->post($this->apiBase() . '/v2/transactions', [
            'transaction_details' => [
                'order_id' => $donor->order_id,
                'gross_amount' => (int) $donor->amount,
            ],
            'customer_details' => array_filter([
                'first_name' => $donor->is_anonymous ? 'Hamba Allah' : $donor->donor_name,
                'phone' => $donor->phone,
                'email' => $donor->email,
            ]),
        ]);

        if ($response->failed()) {
            abort(502, 'Gagal membuat token pembayaran Midtrans.');
        }

        $token = (string) $response->json('token');
        $redirectUrl = $response->json('redirect_url');

        $donor->forceFill([
            'snap_token' => $token,
            'payment_status' => 'pending',
        ])->save();

        return ['token' => $token, 'redirect_url' => $redirectUrl];
    }

    /**
     * Map a Midtrans transaction status to the donor record's verification
     * status and update the campaign aggregates exactly once.
     */
    public function applyWebhookStatus(DonorRecord $donor, string $transactionStatus, string $fraudStatus): void
    {
        // Idempotency: only act the first time a status lands on the record.
        if ($donor->payment_status === $transactionStatus) {
            return;
        }

        $previousStatus = $donor->payment_status;
        $donor->payment_status = $transactionStatus;

        match ($transactionStatus) {
            'capture', 'settlement' => $this->acceptDonation($donor, $fraudStatus),
            'expire', 'cancel', 'deny', 'refund' => $this->rejectDonation($donor, $previousStatus),
            default => null, // 'pending' and other in-flight statuses
        };

        $donor->save();
    }

    private function acceptDonation(DonorRecord $donor, string $fraudStatus): void
    {
        if ($fraudStatus === 'challenge') {
            $donor->status = 'Verifikasi';

            return;
        }

        $alreadyAccepted = $donor->status === 'Diterima';
        $donor->status = 'Diterima';

        if ($alreadyAccepted) {
            return;
        }

        $campaign = $donor->donationCampaign;
        $campaign->collected_amount += (int) $donor->amount;
        $campaign->donor_count += 1;
        $campaign->save();
    }

    private function rejectDonation(DonorRecord $donor, ?string $previousStatus): void
    {
        // If we previously accepted this donation (e.g. a later refund), roll
        // the campaign aggregates back so the books stay honest.
        if ($previousStatus === 'settlement' || $previousStatus === 'capture') {
            $campaign = $donor->donationCampaign;
            $campaign->collected_amount = max(0, $campaign->collected_amount - (int) $donor->amount);
            $campaign->donor_count = max(0, $campaign->donor_count - 1);
            $campaign->save();
        }

        $donor->status = 'Ditolak';
    }
}
