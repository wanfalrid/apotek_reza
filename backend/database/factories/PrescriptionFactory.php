<?php

namespace Database\Factories;

use App\Enums\PrescriptionStatus;
use App\Models\Prescription;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<Prescription> */
class PrescriptionFactory extends Factory
{
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'file_path' => 'prescriptions/test/'.fake()->uuid().'.jpg',
            'original_name' => 'resep.jpg',
            'mime' => 'image/jpeg',
            'size' => 120000,
            'status' => PrescriptionStatus::Menunggu,
        ];
    }

    public function approved(): static
    {
        return $this->state(fn () => ['status' => PrescriptionStatus::Disetujui, 'reviewed_at' => now()]);
    }
}
