<?php

namespace App\Http\Controllers\Api\Kurir;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\DeliveryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

/** Courier panel: only orders assigned to the signed-in courier. */
class DeliveryController extends Controller
{
    public function __construct(private DeliveryService $delivery) {}

    public function index(Request $request): AnonymousResourceCollection
    {
        $active = [OrderStatus::Diproses->value, OrderStatus::SiapDiantar->value, OrderStatus::SedangDiantar->value];

        $orders = Order::query()
            ->where('courier_id', $request->user()->id)
            ->where(fn ($q) => $q->whereIn('status', $active)->orWhere('delivered_at', '>=', now()->subDays(7)))
            ->with(['user:id,name,phone', 'items'])
            // On the road first, then ready, then being prepared, then recently delivered.
            ->orderByRaw('CASE status WHEN ? THEN 0 WHEN ? THEN 1 WHEN ? THEN 2 ELSE 3 END', [
                OrderStatus::SedangDiantar->value, OrderStatus::SiapDiantar->value, OrderStatus::Diproses->value,
            ])
            ->orderBy('created_at')
            ->limit(50)
            ->get();

        return OrderResource::collection($orders);
    }

    public function show(Request $request, Order $order): OrderResource
    {
        Gate::authorize('delivers', $order);

        return new OrderResource($order->load(['items', 'histories', 'user:id,name,phone', 'payments']));
    }

    public function start(Request $request, Order $order): OrderResource
    {
        Gate::authorize('delivers', $order);

        return new OrderResource($this->delivery->start($order, $request->user())->load(['items', 'histories', 'user:id,name,phone']));
    }

    public function location(Request $request, Order $order): JsonResponse
    {
        Gate::authorize('delivers', $order);
        $data = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-11.5,6.5'],
            'longitude' => ['required', 'numeric', 'between:94.5,141.5'],
            'accuracy' => ['nullable', 'numeric', 'min:0'],
        ]);

        $payload = $this->delivery->recordLocation(
            $order, $request->user(), (float) $data['latitude'], (float) $data['longitude'],
            isset($data['accuracy']) ? (int) round($data['accuracy']) : null,
        );

        return response()->json(['data' => $payload], 201);
    }

    public function complete(Request $request, Order $order): OrderResource
    {
        Gate::authorize('delivers', $order);
        $data = $request->validate([
            'photo' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp,heic', 'max:8192'],
            'cash_collected' => ['nullable', 'boolean'],
        ], ['photo.max' => 'Ukuran foto maksimal 8 MB.']);

        $order = $this->delivery->complete($order, $request->user(), $request->file('photo'), (bool) ($data['cash_collected'] ?? false));

        return new OrderResource($order->load(['items', 'histories', 'user:id,name,phone']));
    }
}
