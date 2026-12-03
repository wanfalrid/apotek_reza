<?php

namespace App\Http\Controllers\Api\Shop;

use App\Enums\OrderStatus;
use App\Events\CourierLocationUpdated;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\DeliveryService;
use App\Services\StoreSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TrackingController extends Controller
{
    /** Map data for /pesanan/:kode. The courier's position is only shared while the order is on its way. */
    public function show(Order $order, DeliveryService $delivery, StoreSettings $settings): JsonResponse
    {
        Gate::authorize('view', $order);
        $onTheWay = $order->status === OrderStatus::SedangDiantar;
        $location = $onTheWay ? $order->latestLocation : null;

        return response()->json(['data' => [
            'status' => $order->status->value,
            'courier' => $order->courier ? ['name' => $order->courier->name] : null,
            'store' => ['latitude' => (float) $settings->get('latitude'), 'longitude' => (float) $settings->get('longitude')],
            'destination' => $order->latitude !== null ? ['latitude' => $order->latitude, 'longitude' => $order->longitude] : null,
            'location' => $location ? CourierLocationUpdated::present($location, $delivery->remainingKm($order, $location)) : null,
            'delivery_started_at' => $order->delivery_started_at?->toIso8601String(),
            'delivered_at' => $order->delivered_at?->toIso8601String(),
        ]]);
    }

    public function proof(Order $order): StreamedResponse
    {
        Gate::authorize('view', $order);
        abort_unless($order->proof_photo_path && Storage::disk(DeliveryService::PROOF_DISK)->exists($order->proof_photo_path), 404);

        return Storage::disk(DeliveryService::PROOF_DISK)->response($order->proof_photo_path, null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
