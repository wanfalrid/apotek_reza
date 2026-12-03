<?php

namespace App\Services\Payments;

use App\Models\Order;
use App\Models\Payment;
use Illuminate\Support\Str;

/**
 * Local stand-in for Midtrans when no keys are configured (never in production). The order page
 * offers "succeed / fail" buttons that feed PaymentService::applyGatewayStatus, the same code a
 * real Midtrans notification runs through.
 */
class SimulatedGateway implements PaymentGateway
{
    public function mode(): string
    {
        return 'simulation';
    }

    public function available(): bool
    {
        return true;
    }

    public function createTransaction(Order $order, Payment $payment): array
    {
        return ['token' => 'sim-'.Str::random(24), 'redirect_url' => ''];
    }

    /** Simulation never accepts webhooks: nothing outside the app can mark an order paid. */
    public function verifyNotification(array $payload): bool
    {
        return false;
    }

    public function fetchStatus(Payment $payment): ?array
    {
        return null;
    }

    public function cancel(Payment $payment): void {}

    public function clientConfig(): array
    {
        return [];
    }
}
