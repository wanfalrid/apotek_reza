<?php

use App\Enums\OrderStatus;
use App\Enums\PrescriptionStatus;
use App\Models\Address;
use App\Models\Prescription;
use App\Models\Product;
use App\Models\User;

beforeEach(function () {
    $this->customer = User::factory()->customer()->create();
});

function addToCart(User $user, Product $product, int $quantity = 1)
{
    return test()->actingAs($user)->withHeaders(spa())->postJson('/api/cart', ['product_id' => $product->id, 'quantity' => $quantity]);
}

function checkout(User $user, array $body)
{
    return test()->actingAs($user)->withHeaders(spa())->postJson('/api/checkout', $body);
}

it('charges the current database price, not what the cart or client says', function () {
    $product = Product::factory()->create(['price' => 10000, 'stock' => 10]);
    addToCart($this->customer, $product, 2)->assertCreated();

    $product->update(['price' => 12000]);

    checkout($this->customer, ['fulfillment' => 'ambil', 'subtotal' => 1, 'total' => 1, 'price' => 1])
        ->assertCreated()
        ->assertJsonPath('data.subtotal', 24000)
        ->assertJsonPath('data.total', 24000)
        ->assertJsonPath('data.status', OrderStatus::MenungguPembayaran->value)
        ->assertJsonPath('data.can_be_paid', true);
});

it('takes stock off and empties the cart', function () {
    $product = Product::factory()->create(['stock' => 5]);
    addToCart($this->customer, $product, 3);

    checkout($this->customer, ['fulfillment' => 'ambil'])->assertCreated();

    expect($product->fresh()->stock)->toBe(2)
        ->and($this->customer->cartItems()->count())->toBe(0);
});

it('refuses to sell more than is in stock', function () {
    $product = Product::factory()->create(['stock' => 3]);
    addToCart($this->customer, $product, 3)->assertCreated();
    addToCart($this->customer, $product, 1)->assertUnprocessable();

    // Someone else bought two in the meantime.
    $product->update(['stock' => 1]);

    checkout($this->customer, ['fulfillment' => 'ambil'])->assertUnprocessable()->assertJsonValidationErrors('cart');
    expect($product->fresh()->stock)->toBe(1);
});

it('requires a prescription for prescription drugs, and holds the order for the pharmacist', function () {
    $rx = Product::factory()->prescription()->create();
    addToCart($this->customer, $rx);

    checkout($this->customer, ['fulfillment' => 'ambil'])
        ->assertUnprocessable()->assertJsonValidationErrors('prescription_id');

    $prescription = Prescription::factory()->for($this->customer)->create();

    checkout($this->customer, ['fulfillment' => 'ambil', 'prescription_id' => $prescription->id])
        ->assertCreated()
        ->assertJsonPath('data.status', OrderStatus::MenungguVerifikasiResep->value)
        ->assertJsonPath('data.requires_prescription', true)
        ->assertJsonPath('data.can_be_paid', false);
});

it('does not accept a rejected prescription or someone else\'s', function () {
    $rx = Product::factory()->prescription()->create();
    addToCart($this->customer, $rx);

    $rejected = Prescription::factory()->for($this->customer)->create(['status' => PrescriptionStatus::Ditolak]);
    $foreign = Prescription::factory()->for(User::factory()->customer())->create();

    checkout($this->customer, ['fulfillment' => 'ambil', 'prescription_id' => $rejected->id])->assertJsonValidationErrors('prescription_id');
    checkout($this->customer, ['fulfillment' => 'ambil', 'prescription_id' => $foreign->id])->assertJsonValidationErrors('prescription_id');
});

it('rejects delivery to an address outside the 10 km radius', function () {
    $product = Product::factory()->create();
    addToCart($this->customer, $product);
    $far = Address::factory()->for($this->customer)->farAway()->create();

    checkout($this->customer, ['fulfillment' => 'antar', 'address_id' => $far->id])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('address_id');

    expect($this->customer->orders()->count())->toBe(0)
        ->and($product->fresh()->stock)->toBe(50);
});

it('delivers within the radius and charges flat + per km', function () {
    $product = Product::factory()->create(['price' => 10000]);
    addToCart($this->customer, $product);
    $near = Address::factory()->for($this->customer)->create(); // ~1 km

    $response = checkout($this->customer, ['fulfillment' => 'antar', 'address_id' => $near->id])->assertCreated();

    // flat 5000 + ceil(1.0x km) × 1500
    expect($response->json('data.distance_km'))->toBeLessThan(1.2)
        ->and($response->json('data.shipping_fee'))->toBeIn([6500, 8000])
        ->and($response->json('data.total'))->toBe(10000 + $response->json('data.shipping_fee'));
});

it('does not deliver to another customer\'s saved address', function () {
    addToCart($this->customer, Product::factory()->create());
    $foreign = Address::factory()->for(User::factory()->customer())->create();

    checkout($this->customer, ['fulfillment' => 'antar', 'address_id' => $foreign->id])->assertJsonValidationErrors('address_id');
});

it('only lets customers shop', function (string $role) {
    $staff = User::factory()->{$role}()->create();

    $this->actingAs($staff)->withHeaders(spa())->postJson('/api/cart', ['product_id' => Product::factory()->create()->id])->assertForbidden();
    $this->actingAs($staff)->withHeaders(spa())->postJson('/api/checkout', ['fulfillment' => 'ambil'])->assertForbidden();
})->with(['apoteker', 'kurir', 'admin']);

it('previews totals and flags problems without placing an order', function () {
    $product = Product::factory()->create(['price' => 7000, 'stock' => 2]);
    addToCart($this->customer, $product, 2);
    $product->update(['stock' => 1]);
    $far = Address::factory()->for($this->customer)->farAway()->create();

    $preview = $this->actingAs($this->customer)->withHeaders(spa())
        ->postJson('/api/checkout/preview', ['fulfillment' => 'antar', 'address_id' => $far->id])
        ->assertOk();

    expect($preview->json('data.subtotal'))->toBe(14000)
        ->and($preview->json('data.issues'))->toHaveCount(2)
        ->and($this->customer->orders()->count())->toBe(0);
});
