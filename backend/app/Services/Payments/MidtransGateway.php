<?php

namespace App\Services\Payments;

use App\Models\Order;
use App\Models\Payment;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/** Midtrans Snap over its REST API (no SDK needed). */
class MidtransGateway implements PaymentGateway
{
    /** @param list<string> $signatureKeys secrets accepted for notification signatures, current first */
    public function __construct(
        private string $serverKey,
        private string $clientKey,
        private bool $production = false,
        private array $signatureKeys = [],
    ) {}

    public function mode(): string
    {
        return 'snap';
    }

    public function available(): bool
    {
        return $this->serverKey !== '' && $this->clientKey !== '';
    }

    public function createTransaction(Order $order, Payment $payment): array
    {
        $items = $order->items->map(fn ($i) => [
            'id' => (string) ($i->product_id ?? 'item'),
            'price' => $i->price,
            'quantity' => $i->quantity,
            'name' => mb_substr($i->product_name, 0, 50),
        ])->all();
        if ($order->shipping_fee > 0) {
            $items[] = ['id' => 'ongkir', 'price' => $order->shipping_fee, 'quantity' => 1, 'name' => 'Ongkos kirim'];
        }

        $minutes = max(15, (int) ceil(now()->diffInMinutes($payment->expires_at, false)));

        $request = Http::withBasicAuth($this->serverKey, '')->acceptJson()->timeout(15);
        // Tell Midtrans where to send this transaction's notifications, so it does not depend on the
        // dashboard setting. Skipped for non-public URLs (local development).
        $notifyUrl = rtrim((string) config('app.url'), '/').'/api/payments/midtrans/notification';
        if (str_starts_with($notifyUrl, 'https://') && ! str_contains($notifyUrl, 'localhost')) {
            $request = $request->withHeaders(['X-Override-Notification' => $notifyUrl]);
        }

        $response = $request->post($this->snapBase().'/snap/v1/transactions', [
                'transaction_details' => ['order_id' => $payment->reference, 'gross_amount' => $payment->amount],
                'item_details' => $items,
                'customer_details' => [
                    'first_name' => mb_substr($order->recipient_name ?? $order->user->name, 0, 50),
                    'email' => $order->user->email,
                    'phone' => $order->recipient_phone ?? $order->user->phone,
                ],
                'callbacks' => ['finish' => rtrim(config('app.frontend_url'), '/').'/pesanan/'.$order->code],
                'expiry' => ['unit' => 'minutes', 'duration' => $minutes],
            ]);

        if (! $response->successful() || ! $response->json('token')) {
            Log::warning('Midtrans Snap transaction failed', ['reference' => $payment->reference, 'status' => $response->status(), 'body' => $response->json()]);
            throw new RuntimeException('Midtrans menolak transaksi.');
        }

        return ['token' => $response->json('token'), 'redirect_url' => $response->json('redirect_url')];
    }

    /**
     * signature_key = SHA512(order_id + status_code + gross_amount + Signature Secret Key).
     * Falls back to the Server Key when no Signature Secret Key is configured (older accounts).
     */
    public function verifyNotification(array $payload): bool
    {
        $given = $payload['signature_key'] ?? null;
        if (! $this->available() || ! is_string($given)) {
            return false;
        }

        $base = ($payload['order_id'] ?? '').($payload['status_code'] ?? '').($payload['gross_amount'] ?? '');
        $secrets = array_values(array_filter($this->signatureKeys)) ?: [$this->serverKey];
        foreach ($secrets as $secret) {
            if (hash_equals(hash('sha512', $base.$secret), $given)) {
                return true;
            }
        }

        return false;
    }

    /** GET /v2/{order_id}/status, authenticated with the Server Key over TLS. */
    public function fetchStatus(Payment $payment): ?array
    {
        try {
            $response = Http::withBasicAuth($this->serverKey, '')->acceptJson()->timeout(10)
                ->get($this->apiBase().'/v2/'.urlencode($payment->reference).'/status');
        } catch (\Throwable $e) {
            Log::info('Midtrans status check failed', ['reference' => $payment->reference, 'error' => $e->getMessage()]);

            return null;
        }
        $data = $response->json();
        // status_code 404 in the body: no payment method chosen yet, nothing to sync.
        if (! $response->successful() || ! is_array($data) || ($data['status_code'] ?? null) === '404' || empty($data['transaction_status'])) {
            return null;
        }

        return $data;
    }

    public function cancel(Payment $payment): void
    {
        try {
            Http::withBasicAuth($this->serverKey, '')->acceptJson()->timeout(10)
                ->post($this->apiBase().'/v2/'.urlencode($payment->reference).'/cancel');
        } catch (\Throwable $e) {
            Log::info('Midtrans cancel skipped', ['reference' => $payment->reference, 'error' => $e->getMessage()]);
        }
    }

    public function clientConfig(): array
    {
        return [
            'client_key' => $this->clientKey,
            'snap_js' => $this->snapBase().'/snap/snap.js',
        ];
    }

    private function snapBase(): string
    {
        return $this->production ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com';
    }

    private function apiBase(): string
    {
        return $this->production ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
    }
}
