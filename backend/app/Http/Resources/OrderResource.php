<?php

namespace App\Http\Resources;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\Role;
use App\Services\PaymentService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Order */
class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'code' => $this->code,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'fulfillment' => $this->fulfillment->value,
            'fulfillment_label' => $this->fulfillment->label(),
            'recipient_name' => $this->recipient_name,
            'recipient_phone' => $this->recipient_phone,
            'address_line' => $this->address_line,
            'address_notes' => $this->address_notes,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'distance_km' => $this->distance_km,
            'subtotal' => $this->subtotal,
            'shipping_fee' => $this->shipping_fee,
            'total' => $this->total,
            'requires_prescription' => $this->requires_prescription,
            'can_be_paid' => $this->canBePaid(),
            'can_cancel' => $this->canBeCancelledByCustomer(),
            'payment_method' => $this->payment_method?->value,
            'payment_method_label' => $this->payment_method?->label(),
            'payment_status' => $this->payment_status?->value,
            'payment_status_label' => $this->payment_status?->label(),
            'paid_at' => $this->paid_at?->toIso8601String(),
            'payment_due_at' => $this->payment_due_at?->toIso8601String(),
            'customer' => $this->whenLoaded('user', fn () => ['name' => $this->user->name, 'phone' => $this->user->phone]),
            'courier' => $this->whenLoaded('courier', fn () => $this->courier ? ['id' => $this->courier->id, 'name' => $this->courier->name] : null),
            'courier_id' => $this->courier_id,
            'delivery_started_at' => $this->delivery_started_at?->toIso8601String(),
            'delivered_at' => $this->delivered_at?->toIso8601String(),
            'proof_url' => $this->proof_photo_path ? "/api/orders/{$this->code}/proof" : null,
            $this->mergeWhen($this->isOwner($request) && $this->relationLoaded('payments'), fn () => $this->ownerPayment()),
            $this->mergeWhen($this->isStaff($request), fn () => [
                'next_statuses' => collect($this->status->nextFor($this->fulfillment))
                    ->map(fn (OrderStatus $s) => ['value' => $s->value, 'label' => $s->label()])->all(),
                'payments' => $this->whenLoaded('payments', fn () => $this->payments->map(fn ($p) => [
                    'method' => $p->method->value,
                    'method_label' => $p->method->label(),
                    'status' => $p->status->value,
                    'status_label' => $p->status->label(),
                    'amount' => $p->amount,
                    'reference' => $p->reference,
                    'payment_type' => $p->payment_type,
                    'needs_refund' => $p->needs_refund,
                    'paid_at' => $p->paid_at?->toIso8601String(),
                ])),
            ]),
            'notes' => $this->notes,
            'created_at' => $this->created_at?->toIso8601String(),
            'items_count' => $this->whenCounted('items'),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($i) => [
                'product_id' => $i->product_id,
                'product_name' => $i->product_name,
                'unit' => $i->unit,
                'golongan' => $i->golongan,
                'requires_prescription' => $i->requires_prescription,
                'price' => $i->price,
                'quantity' => $i->quantity,
                'line_total' => $i->line_total,
            ])),
            'prescription' => new PrescriptionResource($this->whenLoaded('prescription')),
            'history' => $this->whenLoaded('histories', fn () => $this->histories->map(fn ($h) => [
                'status' => $h->status->value,
                'status_label' => $h->status->label(),
                'note' => $h->note,
                'at' => $h->created_at?->toIso8601String(),
            ])),
        ];
    }

    private function isOwner(Request $request): bool
    {
        return $request->user()?->id === $this->user_id;
    }

    private function isStaff(Request $request): bool
    {
        return (bool) $request->user()?->hasAppRole(Role::Admin, Role::Apoteker);
    }

    /** What the buyer needs to pay or resume paying. */
    private function ownerPayment(): array
    {
        $service = app(PaymentService::class);
        $open = $this->payments->first(fn ($p) => $p->method === PaymentMethod::Midtrans && $p->snap_token && $p->isOpen());

        return [
            'payment_methods' => $this->canBePaid() ? $service->methodsFor($this->resource) : [],
            'open_payment' => $open ? [
                'id' => $open->id,
                'mode' => $service->gatewayMode(),
                'snap_token' => $open->snap_token,
                'redirect_url' => $open->redirect_url,
                'expires_at' => $open->expires_at?->toIso8601String(),
            ] + $service->clientConfig() : null,
        ];
    }
}
