<?php

namespace Database\Factories;

use App\Models\Address;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Address> */
class AddressFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'label' => 'Rumah',
            'recipient_name' => fake()->name(),
            'phone' => '081234567890',
            'address_line' => 'Jl. Contoh No. 1, Purwakarta',
            // ~1 km from the default store point in config/store.php
            'latitude' => -6.5345,
            'longitude' => 107.4470,
            'is_default' => true,
        ];
    }

    /** Roughly 25 km from the store: outside the 10 km delivery radius. */
    public function farAway(): static
    {
        return $this->state(fn () => ['latitude' => -6.7600, 'longitude' => 107.4470]);
    }
}
