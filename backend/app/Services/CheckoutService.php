<?php

namespace App\Services;

use App\Enums\Fulfillment;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\PrescriptionStatus;
use App\Models\Address;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\Prescription;
use App\Models\Product;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Turns a customer's cart into an order. Prices, stock, delivery range and prescription
 * requirements are all decided here from the database, never from what the client sent.
 */
class CheckoutService
{
    public function __construct(private DeliveryCalculator $delivery) {}

    /**
     * Totals and problems for the current cart, without changing anything.
     *
     * @return array<string, mixed>
     */
    public function preview(User $user, Fulfillment $fulfillment, ?Address $address): array
    {
        $items = $this->cart($user);
        $subtotal = $items->sum(fn (CartItem $i) => $i->product->price * $i->quantity);
        $issues = [];

        foreach ($items as $item) {
            if (! $this->isPurchasable($item->product)) {
                $issues[] = "{$item->product->name} sedang tidak dijual.";
            } elseif ($item->product->stock < $item->quantity) {
                $issues[] = "Stok {$item->product->name} tersisa {$item->product->stock} {$item->product->unit}.";
            }
        }

        $quote = null;
        if ($fulfillment === Fulfillment::Antar && $address) {
            $quote = $this->delivery->quote($address->latitude, $address->longitude);
            if (! $quote['within_radius']) {
                $issues[] = $this->outOfRangeMessage($quote['distance_km']);
            }
        }

        $shipping = $quote['fee'] ?? 0;

        return [
            'items_count' => $items->sum('quantity'),
            'subtotal' => $subtotal,
            'shipping_fee' => $shipping,
            'total' => $subtotal + $shipping,
            'requires_prescription' => $items->contains(fn (CartItem $i) => $i->product->requires_prescription),
            'delivery' => $quote,
            'issues' => $issues,
        ];
    }

    /**
     * @param  array{fulfillment: string, address_id?: int|null, prescription_id?: int|null, notes?: string|null}  $input
     */
    public function placeOrder(User $user, array $input): Order
    {
        $fulfillment = Fulfillment::from($input['fulfillment']);

        return DB::transaction(function () use ($user, $input, $fulfillment) {
            $items = $this->cart($user);
            if ($items->isEmpty()) {
                throw ValidationException::withMessages(['cart' => 'Keranjang Anda kosong.']);
            }

            // Lock the product rows: two shoppers cannot both buy the last unit.
            $products = Product::query()
                ->whereIn('id', $items->pluck('product_id'))
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $lines = [];
            $subtotal = 0;
            $needsPrescription = false;

            foreach ($items as $item) {
                $product = $products[$item->product_id];

                if (! $this->isPurchasable($product)) {
                    throw ValidationException::withMessages(['cart' => "{$product->name} sedang tidak dijual. Hapus dari keranjang untuk melanjutkan."]);
                }
                if ($product->stock < $item->quantity) {
                    throw ValidationException::withMessages(['cart' => "Stok {$product->name} tersisa {$product->stock} {$product->unit}."]);
                }

                $lineTotal = $product->price * $item->quantity;
                $subtotal += $lineTotal;
                $needsPrescription = $needsPrescription || $product->requires_prescription;
                $lines[] = [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'unit' => $product->unit,
                    'golongan' => $product->golongan?->value,
                    'requires_prescription' => $product->requires_prescription,
                    'price' => $product->price,
                    'quantity' => $item->quantity,
                    'line_total' => $lineTotal,
                ];
            }

            $prescription = $needsPrescription ? $this->resolvePrescription($user, $input['prescription_id'] ?? null) : null;
            $delivery = $fulfillment === Fulfillment::Antar ? $this->resolveDelivery($user, $input['address_id'] ?? null) : null;
            $shipping = $delivery['fee'] ?? 0;

            $order = Order::create([
                'code' => Order::newCode(),
                'user_id' => $user->id,
                'status' => $needsPrescription ? OrderStatus::MenungguVerifikasiResep : OrderStatus::MenungguPembayaran,
                'fulfillment' => $fulfillment,
                'recipient_name' => $delivery['address']->recipient_name ?? $user->name,
                'recipient_phone' => $delivery['address']->phone ?? $user->phone,
                'address_line' => $delivery['address']->address_line ?? null,
                'address_notes' => $delivery['address']->notes ?? null,
                'latitude' => $delivery['address']->latitude ?? null,
                'longitude' => $delivery['address']->longitude ?? null,
                'distance_km' => $delivery['distance_km'] ?? null,
                'subtotal' => $subtotal,
                'shipping_fee' => $shipping,
                'total' => $subtotal + $shipping,
                'requires_prescription' => $needsPrescription,
                'prescription_id' => $prescription?->id,
                'notes' => $input['notes'] ?? null,
                'payment_status' => PaymentStatus::Unpaid,
                // Prescription orders get their deadline when the pharmacist approves them.
                'payment_due_at' => $needsPrescription ? null : now()->addHours(config('payment.due_hours')),
            ]);

            $order->items()->createMany($lines);
            foreach ($lines as $line) {
                $products[$line['product_id']]->decrement('stock', $line['quantity']);
            }

            $order->histories()->create([
                'status' => $order->status->value,
                'actor_id' => $user->id,
                'note' => $needsPrescription ? 'Pesanan dibuat. Resep menunggu diperiksa apoteker.' : 'Pesanan dibuat.',
                'created_at' => now(),
            ]);

            $user->cartItems()->delete();

            return $order->load(['items', 'histories', 'prescription', 'payments']);
        });
    }

    /** @return Collection<int, CartItem> */
    private function cart(User $user): Collection
    {
        return $user->cartItems()->with('product.category')->orderBy('id')->get();
    }

    private function isPurchasable(Product $product): bool
    {
        return $product->is_active && (bool) $product->category?->is_active;
    }

    private function resolvePrescription(User $user, mixed $id): Prescription
    {
        $prescription = $id ? $user->prescriptions()->find($id) : null;

        if (! $prescription) {
            throw ValidationException::withMessages([
                'prescription_id' => 'Keranjang berisi obat resep. Unggah atau pilih foto resep terlebih dahulu.',
            ]);
        }
        if ($prescription->status === PrescriptionStatus::Ditolak) {
            throw ValidationException::withMessages([
                'prescription_id' => 'Resep ini ditolak apoteker. Unggah resep lain.',
            ]);
        }

        return $prescription;
    }

    /** @return array{address: Address, distance_km: float, fee: int} */
    private function resolveDelivery(User $user, mixed $addressId): array
    {
        $address = $addressId ? $user->addresses()->find($addressId) : null;
        if (! $address) {
            throw ValidationException::withMessages(['address_id' => 'Pilih alamat pengantaran.']);
        }

        $quote = $this->delivery->quote($address->latitude, $address->longitude);
        if (! $quote['within_radius']) {
            throw ValidationException::withMessages(['address_id' => $this->outOfRangeMessage($quote['distance_km'])]);
        }

        return ['address' => $address, 'distance_km' => $quote['distance_km'], 'fee' => $quote['fee']];
    }

    private function outOfRangeMessage(float $distance): string
    {
        $radius = rtrim(rtrim(number_format($this->delivery->radiusKm(), 1, ',', ''), '0'), ',');
        $km = number_format($distance, 1, ',', '');

        return "Alamat ini berjarak {$km} km dari apotek, di luar jangkauan antar {$radius} km. Pilih ambil di apotek atau alamat lain.";
    }
}
