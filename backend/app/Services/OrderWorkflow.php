<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\PrescriptionStatus;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Models\User;
use App\Services\Payments\PaymentGateway;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Every order status change outside of payment goes through here, inside a transaction with
 * the order row locked, so two people clicking at once cannot both act on the same order.
 */
class OrderWorkflow
{
    public function __construct(private PaymentGateway $gateway) {}

    /** Cancel and put the stock back. Pending online payments are closed at the gateway too. */
    public function cancel(Order $order, ?User $actor, string $note): Order
    {
        $abandoned = DB::transaction(function () use ($order, $actor, $note) {
            $order = $this->lock($order);
            if ($order->status->isFinal()) {
                throw ValidationException::withMessages(['order' => 'Pesanan ini sudah '.mb_strtolower($order->status->label()).'.']);
            }

            return $this->cancelLocked($order, $actor, $note);
        });

        foreach ($abandoned as $payment) {
            $this->gateway->cancel($payment);
        }

        return $order->refresh();
    }

    /** The pharmacist's decision on the prescription attached to an order. */
    public function reviewPrescription(Order $order, User $pharmacist, bool $approve, ?string $note): Order
    {
        $abandoned = DB::transaction(function () use ($order, $pharmacist, $approve, $note) {
            $order = $this->lock($order);
            if ($order->status !== OrderStatus::MenungguVerifikasiResep || ! $order->prescription) {
                throw ValidationException::withMessages(['order' => 'Pesanan ini tidak sedang menunggu verifikasi resep.']);
            }

            $order->prescription->update([
                'status' => $approve ? PrescriptionStatus::Disetujui : PrescriptionStatus::Ditolak,
                'review_note' => $note,
                'reviewed_by' => $pharmacist->id,
                'reviewed_at' => now(),
            ]);

            if ($approve) {
                $order->payment_due_at = now()->addHours(config('payment.due_hours'));
                $order->transitionTo(OrderStatus::MenungguPembayaran, $pharmacist, trim('Resep disetujui apoteker. '.($note ?? '')));

                return [];
            }

            return $this->cancelLocked($order, $pharmacist, 'Resep ditolak apoteker: '.$note);
        });

        foreach ($abandoned as $payment) {
            $this->gateway->cancel($payment);
        }

        return $order->refresh();
    }

    /** One step forward along the fulfillment path (see OrderStatus::nextFor). */
    public function advance(Order $order, User $actor, OrderStatus $to, ?string $note = null): Order
    {
        DB::transaction(function () use ($order, $actor, $to, $note) {
            $order = $this->lock($order);
            if (! in_array($to, $order->status->nextFor($order->fulfillment), true)) {
                throw ValidationException::withMessages([
                    'status' => "Pesanan berstatus \"{$order->status->label()}\" tidak bisa diubah menjadi \"{$to->label()}\".",
                ]);
            }

            if ($to === OrderStatus::Selesai && $order->payment_method?->isOffline() && $order->payment_status !== PaymentStatus::Paid) {
                $this->recordCashCollected($order);
                $note = trim(($note ?? '').' Pembayaran tunai diterima.');
            }

            $order->transitionTo($to, $actor, $note ?: null);
        });

        return $order->refresh();
    }

    /** @return list<Payment> online payments to close at the gateway once the transaction commits */
    private function cancelLocked(Order $order, ?User $actor, string $note): array
    {
        foreach ($order->items as $item) {
            if ($item->product_id) {
                Product::whereKey($item->product_id)->increment('stock', $item->quantity);
            }
        }

        $abandoned = [];
        foreach ($order->payments()->lockForUpdate()->get() as $payment) {
            if ($payment->status === PaymentStatus::Pending) {
                $payment->update(['status' => PaymentStatus::Cancelled]);
                if ($payment->method === PaymentMethod::Midtrans) {
                    $abandoned[] = $payment;
                }
            } elseif ($payment->status === PaymentStatus::Paid && $payment->method === PaymentMethod::Midtrans) {
                // Money already received: someone has to send it back.
                $payment->update(['needs_refund' => true]);
                $note .= ' Dana yang sudah dibayar akan dikembalikan.';
            }
        }

        if ($order->payment_status === PaymentStatus::Pending) {
            $order->payment_status = PaymentStatus::Cancelled;
        }
        $order->transitionTo(OrderStatus::Dibatalkan, $actor, $note);

        return $abandoned;
    }

    private function recordCashCollected(Order $order): void
    {
        $payment = $order->payments()->where('status', PaymentStatus::Pending->value)->latest('id')->first();
        $payment?->update(['status' => PaymentStatus::Paid, 'paid_at' => now()]);
        $order->payment_status = PaymentStatus::Paid;
        $order->paid_at = now();
    }

    private function lock(Order $order): Order
    {
        return Order::query()->with(['items', 'prescription'])->lockForUpdate()->findOrFail($order->id);
    }
}
