<?php

namespace Database\Factories;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/** @extends Factory<Product> */
class ProductFactory extends Factory
{
    public function definition(): array
    {
        $name = 'Produk '.fake()->unique()->words(3, true);

        return [
            'category_id' => Category::factory(),
            'name' => $name,
            'slug' => Str::slug($name),
            'golongan' => 'bebas',
            'requires_prescription' => false,
            'price' => 10000,
            'stock' => 50,
            'unit' => 'strip isi 10',
            'is_active' => true,
        ];
    }

    /** An obat keras: prescription only. */
    public function prescription(): static
    {
        return $this->state(fn () => ['golongan' => 'keras', 'requires_prescription' => true]);
    }

    public function nonDrug(): static
    {
        return $this->state(fn () => ['golongan' => null]);
    }
}
