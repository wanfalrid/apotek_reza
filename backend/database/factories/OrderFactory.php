<?php

namespace Database\Factories;

use App\Enums\Fulfillment;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Order> */
class OrderFactory extends Factory
{
    public function definition(): array
    {
        return [
            'code' => Order::newCode(),
            'user_id' => User::factory(),
            'status' => OrderStatus::MenungguPembayaran,
            'fulfillment' => Fulfillment::Ambil,
            'subtotal' => 10000,
            'shipping_fee' => 0,
            'total' => 10000,
            'requires_prescription' => false,
            'payment_status' => PaymentStatus::Unpaid,
            'payment_due_at' => now()->addDay(),
        ];
    }
}
