<?php

use App\Models\Category;
use App\Models\Product;

it('never offers prescription drugs on the home page or in promotions', function () {
    $otc = Product::factory()->create(['name' => 'Paracetamol uji']);
    $keras = Product::factory()->prescription()->create(['name' => 'Amoksisilin uji']);
    // Even if someone forgets to tick "butuh resep", golongan keras still counts.
    $kerasUnflagged = Product::factory()->create(['name' => 'Keras tanpa centang', 'golongan' => 'keras', 'requires_prescription' => false]);

    $names = collect($this->getJson('/api/products/featured')->assertOk()->json('data'))->pluck('name');

    expect($names)->toContain($otc->name)
        ->not->toContain($keras->name)
        ->not->toContain($kerasUnflagged->name);
});

it('forces requires_prescription on for obat keras', function () {
    $product = Product::factory()->create(['golongan' => 'keras', 'requires_prescription' => false]);

    expect($product->fresh()->requires_prescription)->toBeTrue();
});

it('lists prescription drugs in the catalogue with their flag, and filters by category', function () {
    $rx = Category::factory()->create(['slug' => 'obat-resep']);
    Product::factory()->prescription()->for($rx)->create(['name' => 'Metformin uji']);
    Product::factory()->create(['name' => 'Vitamin uji']);

    $this->getJson('/api/products?kategori=obat-resep')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Metformin uji')
        ->assertJsonPath('data.0.requires_prescription', true)
        ->assertJsonPath('data.0.golongan', 'keras');
});

it('hides inactive products and products in inactive categories', function () {
    Product::factory()->create(['name' => 'Aktif']);
    Product::factory()->create(['name' => 'Nonaktif', 'is_active' => false]);
    Product::factory()->for(Category::factory()->state(['is_active' => false]))->create(['name' => 'Kategori mati']);

    $names = collect($this->getJson('/api/products')->json('data'))->pluck('name');

    expect($names->all())->toBe(['Aktif']);
    $this->getJson('/api/products/'.Product::firstWhere('name', 'Nonaktif')->slug)->assertNotFound();
});

it('sorts by price', function () {
    Product::factory()->create(['name' => 'Mahal', 'price' => 90000]);
    Product::factory()->create(['name' => 'Murah', 'price' => 1000]);

    expect(collect($this->getJson('/api/products?urut=harga_terendah')->json('data'))->pluck('name')->all())->toBe(['Murah', 'Mahal']);
});

it('does not lead the default catalogue with prescription drugs', function () {
    Product::factory()->prescription()->create(['name' => 'Amlodipin uji']);
    Product::factory()->create(['name' => 'Zinc uji']);

    expect(collect($this->getJson('/api/products')->json('data'))->pluck('name')->all())->toBe(['Zinc uji', 'Amlodipin uji']);
});
