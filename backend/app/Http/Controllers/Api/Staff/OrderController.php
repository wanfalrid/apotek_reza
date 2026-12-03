<?php

namespace App\Http\Controllers\Api\Staff;

use App\Enums\OrderStatus;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\OrderWorkflow;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

/** Pharmacist and admin side of the order flow. */
class OrderController extends Controller
{
    public function __construct(private OrderWorkflow $workflow) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        Gate::authorize('manage', Order::class);
        $data = $request->validate([
            'status' => ['nullable', Rule::enum(OrderStatus::class)],
            'aktif' => ['nullable', 'boolean'],
            'q' => ['nullable', 'string', 'max:40'],
        ]);

        $orders = Order::query()
            ->with(['user:id,name,phone', 'prescription', 'items', 'payments', 'courier:id,name'])
            ->withCount('items')
            ->when($data['status'] ?? null, fn ($q, $s) => $q->where('status', $s))
            ->when($request->boolean('aktif'), fn ($q) => $q->whereNotIn('status', [OrderStatus::Selesai->value, OrderStatus::Dibatalkan->value]))
            ->when($data['q'] ?? null, fn ($q, $term) => $q->where(fn ($w) => $w
                ->where('code', 'like', '%'.strtoupper($term).'%')
                ->orWhereHas('user', fn ($u) => $u->where('name', 'like', "%{$term}%"))))
            ->oldest()
            ->paginate(20);

        return OrderResource::collection($orders);
    }

    public function reviewPrescription(Request $request, Order $order): OrderResource
    {
        Gate::authorize('manage', Order::class);

        $data = $request->validate([
            'decision' => ['required', Rule::in(['approve', 'reject'])],
            'note' => ['nullable', 'required_if:decision,reject', 'string', 'max:500'],
        ], ['note.required_if' => 'Tulis alasan penolakan agar pembeli tahu apa yang perlu diperbaiki.']);

        $order = $this->workflow->reviewPrescription($order, $request->user(), $data['decision'] === 'approve', $data['note'] ?? null);

        return $this->full($order);
    }

    public function advance(Request $request, Order $order): OrderResource
    {
        Gate::authorize('manage', Order::class);
        $data = $request->validate([
            'status' => ['required', Rule::enum(OrderStatus::class)],
            'note' => ['nullable', 'string', 'max:500'],
        ]);
        $to = OrderStatus::from($data['status']);

        // Delivery steps belong to the courier (phase 6); until then only an admin may record them.
        if (in_array($to, [OrderStatus::SedangDiantar], true) || ($to === OrderStatus::Selesai && $order->status === OrderStatus::SedangDiantar)) {
            abort_unless($request->user()->hasAppRole(Role::Admin), 403, 'Langkah pengantaran dicatat oleh kurir.');
        }

        return $this->full($this->workflow->advance($order, $request->user(), $to, $data['note'] ?? null));
    }

    public function cancel(Request $request, Order $order): OrderResource
    {
        Gate::authorize('manage', Order::class);
        $data = $request->validate(['note' => ['required', 'string', 'max:500']], ['note.required' => 'Tulis alasan pembatalan.']);

        return $this->full($this->workflow->cancel($order, $request->user(), 'Dibatalkan apotek: '.$data['note']));
    }

    private function full(Order $order): OrderResource
    {
        return new OrderResource($order->load(['items', 'histories', 'prescription', 'payments', 'user:id,name,phone', 'courier:id,name']));
    }
}
