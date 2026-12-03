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
    public function __construct(
        private string $serverKey,
        private string $clientKey,
        private bool $production = false,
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

        $response = Http::withBasicAuth($this->serverKey, '')
            ->acceptJson()
            ->timeout(15)
            ->post($this->snapBase().'/snap/v1/transactions', [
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

    /** signature_key = SHA512(order_id + status_code + gross_amount + server key) */
    public function verifyNotification(array $payload): bool
    {
        if (! $this->available()) {
            return false;
        }

        $expected = hash('sha512', ($payload['order_id'] ?? '').($payload['status_code'] ?? '').($payload['gross_amount'] ?? '').$this->serverKey);

        return is_string($payload['signature_key'] ?? null) && hash_equals($expected, $payload['signature_key']);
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
