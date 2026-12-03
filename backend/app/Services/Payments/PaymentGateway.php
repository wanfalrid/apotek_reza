<?php

namespace App\Services\Payments;

use App\Models\Order;
use App\Models\Payment;

interface PaymentGateway
{
    /** 'snap' talks to Midtrans; 'simulation' is the local stand-in when no keys are set. */
    public function mode(): string;

    public function available(): bool;

    /**
     * Open a transaction for this attempt.
     *
     * @return array{token: string, redirect_url: string}
     */
    public function createTransaction(Order $order, Payment $payment): array;

    /** Is this notification really from the gateway? */
    public function verifyNotification(array $payload): bool;

    /**
     * Ask the gateway for the current state of a transaction (fallback when a notification is late or lost).
     * Null when the gateway has no transaction yet (the buyer has not picked a method) or cannot be reached.
     *
     * @return array<string, mixed>|null the same fields as an HTTP notification
     */
    public function fetchStatus(Payment $payment): ?array;

    /** Best effort: close a transaction the customer abandoned. */
    public function cancel(Payment $payment): void;

    /** @return array<string, mixed> Data the browser needs to open the payment popup. */
    public function clientConfig(): array;
}
