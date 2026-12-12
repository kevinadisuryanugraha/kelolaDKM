<?php

namespace App\Http\Controllers;

use App\Models\DonorRecord;
use App\Services\MidtransService;
use App\Traits\ApiResponses;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PaymentController extends Controller
{
    use ApiResponses;

    public function __construct(private MidtransService $midtrans)
    {
    }

    /**
     * Create a Midtrans Snap token for a pending donor record.
     * POST /api/payments/snap-token  (auth:sanctum, throttle:10,1)
     */
    public function snapToken(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'donor_record_id' => ['required', 'integer', 'exists:donor_records,id'],
        ]);

        $donor = DonorRecord::findOrFail($validated['donor_record_id']);

        if ($donor->status !== 'Verifikasi') {
            return $this->error('Donasi ini sudah diverifikasi dan tidak dapat dibuatkan token pembayaran baru.', 422);
        }

        $snap = $this->midtrans->createSnapToken($donor);

        return $this->ok([
            'token' => $snap['token'],
            'redirect_url' => $snap['redirect_url'],
            'order_id' => $donor->order_id,
        ], 'Token pembayaran berhasil dibuat.');
    }
}
