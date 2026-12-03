<?php

namespace App\Events;

use App\Models\CourierLocation;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;

class CourierLocationUpdated implements ShouldBroadcast
{
    use Dispatchable;

    /** @param array<string, mixed> $tracking same shape as GET /api/orders/{code}/tracking → location */
    public function __construct(public string $orderCode, public array $tracking) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('orders.'.$this->orderCode)];
    }

    public function broadcastAs(): string
    {
        return 'courier.location';
    }

    public function broadcastWith(): array
    {
        return $this->tracking;
    }

    public static function present(CourierLocation $l, ?float $remainingKm): array
    {
        return [
            'latitude' => $l->latitude,
            'longitude' => $l->longitude,
            'accuracy_m' => $l->accuracy_m,
            'recorded_at' => $l->recorded_at->toIso8601String(),
            'distance_remaining_km' => $remainingKm,
        ];
    }
}
