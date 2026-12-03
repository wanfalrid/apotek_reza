<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\Payment;
use App\Services\Payments\PaymentGateway;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Starting payments and applying what the gateway reports. The amount always comes from the
 * order row in the database; an order only moves to "Diproses" once money is confirmed
 * (online) or the customer has committed to paying cash on handover (COD / at the counter).
 */
class PaymentService
{
    public function __construct(private PaymentGateway $gateway) {}

    /** @return list<array{value: string, label: string}> */
    public function methodsFor(Order $order): array
    {
        return collect(PaymentMethod::cases())
            ->filter(fn (PaymentMethod $m) => $m->allowedFor($order->fulfillment))
            ->filter(fn (PaymentMethod $m) => $m !== PaymentMethod::Midtrans || $this->gateway->available())
            ->map(fn (PaymentMethod $m) => ['value' => $m->value, 'label' => $m->label()])
            ->values()->all();
    }

    public function gatewayMode(): string
    {
        return $this->gateway->mode();
    }

    /** @return array<string, mixed> */
    public function clientConfig(): array
    {
        return $this->gateway->clientConfig();
    }

    public function start(Order $order, PaymentMethod $method): Payment
    {
        if (! $method->allowedFor($order->fulfillment)) {
            throw ValidationException::withMessages([
                'method' => $method === PaymentMethod::Cod
                    ? 'Bayar tunai ke kurir hanya untuk pesanan yang diantar.'
                    : 'Bayar di apotek hanya untuk pesanan yang diambil sendiri.',
            ]);
        }
        if ($method === PaymentMethod::Midtrans && ! $this->gateway->available()) {
            throw ValidationException::withMessages(['method' => 'Pembayaran online belum tersedia. Pilih cara bayar lain.']);
        }

        [$payment, $abandoned, $reused] = DB::transaction(function () use ($order, $method) {
            $order = Order::query()->with('prescription')->lockForUpdate()->findOrFail($order->id);
            $this->assertPayable($order);

            $open = $order->payments()->lockForUpdate()->get()->filter->isOpen();

            if ($method === PaymentMethod::Midtrans) {
                $existing = $open->first(fn (Payment $p) => $p->method === PaymentMethod::Midtrans && $p->snap_token && $p->amount === $order->total);
                if ($existing) {
                    return [$existing, [], true];
                }

                $payment = $order->payments()->create([
                    'method' => $method,
                    'reference' => $order->code.'-'.($order->payments()->count() + 1),
                    'status' => PaymentStatus::Pending,
                    'amount' => $order->total,
                    'expires_at' => $order->payment_due_at?->isFuture() ? $order->payment_due_at : now()->addMinutes(15),
                ]);

                return [$payment, [], false];
            }

            // Cash on handover: close any online attempt, then start preparing the order.
            $abandoned = [];
            foreach ($open as $p) {
                $p->update(['status' => PaymentStatus::Cancelled]);
                if ($p->method === PaymentMethod::Midtrans) {
                    $abandoned[] = $p;
                }
            }

            $payment = $order->payments()->create([
                'method' => $method,
                'status' => PaymentStatus::Pending,
                'amount' => $order->total,
            ]);
            $order->payment_method = $method;
            $order->payment_status = PaymentStatus::Pending;
            $order->transitionTo(OrderStatus::Diproses, $order->user, $method === PaymentMethod::Cod
                ? 'Bayar tunai ke kurir saat pesanan diterima.'
                : 'Bayar di kasir apotek saat pesanan diambil.');

            return [$payment, $abandoned, false];
        });

        foreach ($abandoned as $p) {
            $this->gateway->cancel($p);
        }

        if ($method !== PaymentMethod::Midtrans || $reused) {
            return $payment;
        }

        // Outside the transaction: no row lock held while waiting on the network.
        try {
            $snap = $this->gateway->createTransaction($order->loadMissing(['items', 'user']), $payment);
        } catch (Throwable $e) {
            report($e);
            $payment->update(['status' => PaymentStatus::Failed]);
            throw ValidationException::withMessages([
                'method' => 'Layanan pembayaran online sedang tidak bisa dihubungi. Coba lagi sebentar lagi, atau pilih cara bayar lain.',
            ]);
        }

        $payment->update(['snap_token' => $snap['token'], 'redirect_url' => $snap['redirect_url'] ?: null]);
        $order->update(['payment_method' => PaymentMethod::Midtrans, 'payment_status' => PaymentStatus::Pending]);

        return $payment;
    }

    /**
     * Pull the transaction state from the gateway, for when a notification is late or never arrives.
     * Throttled per payment so page views do not hammer the gateway.
     */
    public function syncWithGateway(Payment $payment, int $throttleSeconds = 20): void
    {
        if ($payment->method !== PaymentMethod::Midtrans || $payment->status !== PaymentStatus::Pending || ! $payment->snap_token) {
            return;
        }
        if ($throttleSeconds > 0 && ! Cache::add("payment-sync:{$payment->id}", true, $throttleSeconds)) {
            return;
        }

        $data = $this->gateway->fetchStatus($payment);
        if ($data === null) {
            return;
        }

        $this->applyGatewayStatus(
            $payment,
            (string) $data['transaction_status'],
            $data['fraud_status'] ?? null,
            (int) round((float) ($data['gross_amount'] ?? 0)),
            $data['payment_type'] ?? null,
            $data,
        );
    }

    /** A verified Midtrans HTTP notification. Returns false when the reference is unknown. */
    public function handleNotification(array $payload): bool
    {
        $payment = Payment::where('reference', (string) ($payload['order_id'] ?? ''))->first();
        if (! $payment) {
            return false;
        }

        $this->applyGatewayStatus(
            $payment,
            (string) ($payload['transaction_status'] ?? ''),
            $payload['fraud_status'] ?? null,
            (int) round((float) ($payload['gross_amount'] ?? 0)),
            $payload['payment_type'] ?? null,
            $payload,
        );

        return true;
    }

    /**
     * Idempotent: Midtrans may send the same notification several times, and out of order.
     * A payment that is already paid is never downgraded.
     */
    public function applyGatewayStatus(Payment $payment, string $status, ?string $fraud, int $amount, ?string $type, array $payload = []): void
    {
        DB::transaction(function () use ($payment, $status, $fraud, $amount, $type, $payload) {
            $order = Order::query()->lockForUpdate()->findOrFail($payment->order_id);
            $payment = Payment::query()->lockForUpdate()->findOrFail($payment->id);

            $payment->fill(['provider_status' => $status, 'payment_type' => $type ?? $payment->payment_type, 'payload' => $payload]);

            if ($amount !== $payment->amount) {
                Log::error('Payment amount mismatch', ['reference' => $payment->reference, 'expected' => $payment->amount, 'got' => $amount]);
                $payment->save();

                return;
            }

            $paid = $status === 'settlement' || ($status === 'capture' && in_array($fraud, [null, 'accept'], true));

            if ($paid) {
                if ($payment->status === PaymentStatus::Paid) {
                    $payment->save();

                    return;
                }
                $payment->status = PaymentStatus::Paid;
                $payment->paid_at = now();

                if ($order->status === OrderStatus::MenungguPembayaran && $order->payment_status !== PaymentStatus::Paid) {
                    $payment->save();
                    $order->payments()->whereKeyNot($payment->id)->where('status', PaymentStatus::Pending->value)
                        ->update(['status' => PaymentStatus::Cancelled->value]);
                    $order->payment_method = PaymentMethod::Midtrans;
                    $order->payment_status = PaymentStatus::Paid;
                    $order->paid_at = now();
                    $order->transitionTo(OrderStatus::Diproses, null, 'Pembayaran online diterima'.($type ? ' ('.str_replace('_', ' ', $type).')' : '').'.');

                    return;
                }

                // Paid after the order was cancelled or settled another way.
                $payment->needs_refund = true;
                $payment->save();
                Log::warning('Payment received for an order that no longer awaits payment', ['reference' => $payment->reference, 'order' => $order->code]);

                return;
            }

            $closed = match ($status) {
                'expire' => PaymentStatus::Expired,
                'cancel' => PaymentStatus::Cancelled,
                'deny', 'failure' => PaymentStatus::Failed,
                default => null,
            };

            if ($closed && $payment->status === PaymentStatus::Pending) {
                $payment->status = $closed;
                $payment->save();

                $stillOpen = $order->payments()->where('status', PaymentStatus::Pending->value)->exists();
                if (! $stillOpen && $order->payment_status === PaymentStatus::Pending && $order->payment_method === PaymentMethod::Midtrans) {
                    $order->update(['payment_status' => PaymentStatus::Unpaid]);
                }

                return;
            }

            $payment->save();
        });
    }

    private function assertPayable(Order $order): void
    {
        if ($order->canBePaid()) {
            return;
        }

        $message = match (true) {
            $order->payment_status === PaymentStatus::Paid => 'Pesanan ini sudah dibayar.',
            $order->status === OrderStatus::MenungguVerifikasiResep,
            $order->requires_prescription && ! $order->prescription?->isApproved() => 'Obat resep baru bisa dibayar setelah resep disetujui apoteker.',
            default => 'Pesanan ini tidak sedang menunggu pembayaran.',
        };

        throw ValidationException::withMessages(['order' => $message]);
    }
}
