<?php

namespace App\Http\Controllers;

use App\Models\DonorRecord;
use App\Services\MidtransService;
use App\Traits\ApiResponses;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class MidtransWebhookController extends Controller
{
    use ApiResponses;

    public function __construct(private MidtransService $midtrans)
    {
    }

    /**
     * Midtrans payment notification handler.
     * POST /api/midtrans/webhook  (public, signature-verified, idempotent)
     */
    public function handle(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'order_id' => ['required', 'string'],
            'status_code' => ['required', 'string'],
            'gross_amount' => ['required', 'string'],
            'transaction_status' => ['required', 'string'],
            'signature_key' => ['required', 'string'],
            'fraud_status' => ['nullable', 'string'],
        ]);

        $donor = DonorRecord::where('order_id', $validated['order_id'])->first();

        if (! $donor) {
            return $this->error('Order tidak ditemukan.', 404);
        }

        $signatureValid = $this->midtrans->verifySignature(
            $validated['order_id'],
            $validated['status_code'],
            $validated['gross_amount'],
            $validated['signature_key'],
        );

        if (! $signatureValid) {
            return $this->error('Signature webhook tidak valid.', 403);
        }

        try {
            $this->midtrans->applyWebhookStatus(
                $donor,
                $validated['transaction_status'],
                $validated['fraud_status'] ?? 'accept',
            );
        } catch (Throwable $e) {
            report($e);

            // Return 500 so Midtrans retries the notification.
            return $this->error('Gagal memproses notifikasi pembayaran.', 500);
        }

        return $this->ok([
            'order_id' => $donor->order_id,
            'status' => $donor->status,
            'payment_status' => $donor->payment_status,
        ], 'Notifikasi pembayaran diproses.');
    }
}
