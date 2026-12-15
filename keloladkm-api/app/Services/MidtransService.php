<?php

namespace App\Services;

use App\Models\DonorRecord;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\DB;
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
        $serverKey = $this->serverKey();

        // Fail closed: with an empty key the "signature" would be sha512 of
        // public data, which anyone can compute. A misconfigured deployment
        // must reject notifications, not accept forged ones.
        if ($serverKey === '') {
            report(new \RuntimeException('MIDTRANS_SERVER_KEY belum diset; notifikasi webhook ditolak.'));

            return false;
        }

        $expected = hash('sha512', $orderId . $statusCode . $grossAmount . $serverKey);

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
     *
     * Midtrans retries notifications and can deliver capture and settlement
     * back to back, so two requests may hold the same donor record loaded with
     * payment_status = 'pending'. Checking the in-memory model alone would let
     * both of them move the campaign totals. The status is therefore re-read
     * inside a transaction with a row lock, and the update is skipped when the
     * database already recorded that status.
     */
    public function applyWebhookStatus(DonorRecord $donor, string $transactionStatus, string $fraudStatus): void
    {
        DB::transaction(function () use ($donor, $transactionStatus, $fraudStatus): void {
            $locked = DonorRecord::whereKey($donor->getKey())->lockForUpdate()->first();

            if (! $locked) {
                return;
            }

            // 'capture' (kartu, fraud_status=accept) dan 'settlement' sama-sama
            // berarti uang sudah masuk, jadi keduanya disimpan sebagai
            // 'settlement'. Kolomnya enum dengan daftar terbatas dan menambah
            // 'capture' berarti migrasi tabel; menormalkan di sini membuat
            // capture+settlement berurutan tetap dihitung sekali.
            $storedStatus = $transactionStatus === 'capture' ? 'settlement' : $transactionStatus;

            // Idempotency: only act the first time a status lands on the record.
            if ($locked->payment_status === $storedStatus) {
                return;
            }

            $previousStatus = $locked->payment_status;
            $locked->payment_status = $storedStatus;

            match ($transactionStatus) {
                'capture', 'settlement' => $this->acceptDonation($locked, $fraudStatus),
                'expire', 'cancel', 'deny', 'refund' => $this->rejectDonation($locked, $previousStatus),
                default => null, // 'pending' and other in-flight statuses
            };

            $locked->save();

            // Caller (webhook controller) reports back the persisted state.
            $donor->setRawAttributes($locked->getAttributes(), true);
        });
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
