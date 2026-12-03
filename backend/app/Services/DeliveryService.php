<?php

namespace App\Services;

use App\Enums\Fulfillment;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\Role;
use App\Events\CourierLocationUpdated;
use App\Models\CourierLocation;
use App\Models\Order;
use App\Models\User;
use App\Notifications\CourierAssigned;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Courier assignment, the courier's own steps, and live position. */
class DeliveryService
{
    public const PROOF_DISK = 'local';

    public function __construct(private OrderWorkflow $workflow) {}

    public function assign(Order $order, User $courier): Order
    {
        if (! $courier->hasAppRole(Role::Kurir) || ! $courier->is_active) {
            throw ValidationException::withMessages(['courier_id' => 'Pilih akun kurir yang aktif.']);
        }

        $changed = DB::transaction(function () use ($order, $courier) {
            $order = Order::query()->lockForUpdate()->findOrFail($order->id);
            if ($order->fulfillment !== Fulfillment::Antar) {
                throw ValidationException::withMessages(['courier_id' => 'Pesanan ini diambil sendiri, tidak perlu kurir.']);
            }
            if (! in_array($order->status, [OrderStatus::Diproses, OrderStatus::SiapDiantar], true)) {
                throw ValidationException::withMessages(['courier_id' => 'Kurir hanya bisa ditugaskan sebelum pesanan berangkat.']);
            }
            $changed = $order->courier_id !== $courier->id;
            $order->update(['courier_id' => $courier->id]);

            return $changed;
        });

        $order->refresh();
        if ($changed) {
            DB::afterCommit(fn () => $courier->notify(new CourierAssigned($order)));
        }

        return $order;
    }

    public function start(Order $order, User $courier): Order
    {
        $this->assertAssigned($order, $courier);
        if ($order->status !== OrderStatus::SiapDiantar) {
            throw ValidationException::withMessages(['order' => 'Pesanan belum siap diantar.']);
        }
        $order = $this->workflow->advance($order, $courier, OrderStatus::SedangDiantar, 'Kurir berangkat.');
        $order->update(['delivery_started_at' => now()]);

        return $order;
    }

    /** One GPS point. Only accepted while the order is on its way: no tracking before or after. */
    public function recordLocation(Order $order, User $courier, float $lat, float $lng, ?int $accuracy): array
    {
        $this->assertAssigned($order, $courier);
        if ($order->status !== OrderStatus::SedangDiantar) {
            throw ValidationException::withMessages(['order' => 'Lokasi hanya dikirim selama pesanan sedang diantar.']);
        }

        $location = CourierLocation::create([
            'order_id' => $order->id,
            'courier_id' => $courier->id,
            'latitude' => $lat,
            'longitude' => $lng,
            'accuracy_m' => $accuracy !== null ? min($accuracy, 65535) : null,
            'recorded_at' => now(),
        ]);

        $payload = CourierLocationUpdated::present($location, $this->remainingKm($order, $location));
        CourierLocationUpdated::dispatch($order->code, $payload);

        return $payload;
    }

    public function complete(Order $order, User $courier, ?UploadedFile $photo, bool $cashCollected): Order
    {
        $this->assertAssigned($order, $courier);
        if ($order->status !== OrderStatus::SedangDiantar) {
            throw ValidationException::withMessages(['order' => 'Pesanan ini tidak sedang diantar.']);
        }
        $cashDue = $order->payment_method?->isOffline() && $order->payment_status !== PaymentStatus::Paid;
        if ($cashDue && ! $cashCollected) {
            throw ValidationException::withMessages(['cash_collected' => 'Konfirmasi bahwa pembayaran tunai sudah diterima.']);
        }

        $path = $photo?->storeAs("deliveries/{$order->id}", Str::uuid().'.'.$photo->extension(), self::PROOF_DISK);

        $order = $this->workflow->advance($order, $courier, OrderStatus::Selesai, 'Diterima pembeli.');
        $order->update(['delivered_at' => now(), 'proof_photo_path' => $path]);

        return $order;
    }

    public function remainingKm(Order $order, ?CourierLocation $location): ?float
    {
        if (! $location || $order->latitude === null || $order->longitude === null) {
            return null;
        }

        return round(DeliveryCalculator::haversine($location->latitude, $location->longitude, $order->latitude, $order->longitude), 2);
    }

    private function assertAssigned(Order $order, User $courier): void
    {
        abort_unless($courier->can('delivers', $order), 403, 'Pesanan ini tidak ditugaskan kepada Anda.');
    }
}
