<?php

use App\Enums\Fulfillment;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\DeliveryCalculator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->admin = User::factory()->admin()->create();
});

function asAdmin()
{
    return test()->actingAs(test()->admin)->withHeaders(spa());
}

function settingsPayload(array $overrides = []): array
{
    return array_replace([
        'address' => 'Jl. Contoh No. 1, Sindangkasih, Purwakarta',
        'maps_url' => 'https://maps.app.goo.gl/contoh',
        'latitude' => -6.55,
        'longitude' => 107.45,
        'delivery_radius_km' => 8,
        'shipping_flat' => 4000,
        'shipping_per_km' => 2000,
        'whatsapp' => '0812-3456-7890',
        'sia_number' => 'SIA/123',
        'sipa_number' => 'SIPA/456',
        'pharmacist_name' => 'Usep Supriatna, S.Farm., Apt.',
        'low_stock_threshold' => 5,
        'opening_hours' => [null, ['open' => '07:00', 'close' => '21:00'], ['open' => '07:00', 'close' => '21:00'],
            ['open' => '07:00', 'close' => '21:00'], ['open' => '07:00', 'close' => '21:00'], ['open' => '07:00', 'close' => '21:00'],
            ['open' => '08:00', 'close' => '15:00']],
    ], $overrides);
}

/*
| Access (required test: admin endpoints refuse non-admins)
*/
it('refuses every admin endpoint to non-admins', function () {
    $category = Category::factory()->create();
    $product = Product::factory()->create();
    $endpoints = [
        ['get', '/api/admin/dashboard'], ['get', '/api/admin/settings'], ['put', '/api/admin/settings'],
        ['get', '/api/admin/categories'], ['post', '/api/admin/categories'], ['patch', "/api/admin/categories/{$category->id}"],
        ['delete', "/api/admin/categories/{$category->id}"], ['get', '/api/admin/products'], ['post', '/api/admin/products'],
        ['get', "/api/admin/products/{$product->id}"], ['post', "/api/admin/products/{$product->id}/update"],
        ['delete', "/api/admin/products/{$product->id}"], ['get', '/api/admin/prescriptions'],
        ['get', '/api/admin/reports/sales?from=2026-01-01&to=2026-01-31'], ['get', '/api/admin/reports/sales.csv?from=2026-01-01&to=2026-01-31'],
        ['get', '/api/admin/users'],
    ];

    foreach ([User::factory()->customer()->create(), User::factory()->apoteker()->create(), User::factory()->kurir()->create()] as $user) {
        foreach ($endpoints as [$method, $url]) {
            $this->actingAs($user)->withHeaders(spa())->json($method, $url)->assertForbidden();
        }
    }
    auth()->forgetGuards();
    foreach ($endpoints as [$method, $url]) {
        $this->withHeaders(spa())->json($method, $url)->assertUnauthorized();
    }
    expect(Category::whereKey($category->id)->exists())->toBeTrue()->and(Product::whereKey($product->id)->exists())->toBeTrue();
});

/*
| Settings
*/
it('saves store settings and the public site and delivery rules follow them', function () {
    asAdmin()->putJson('/api/admin/settings', settingsPayload())
        ->assertOk()
        ->assertJsonPath('data.whatsapp', '6281234567890')
        ->assertJsonPath('data.coordinates_confirmed', true)
        ->assertJsonPath('data.opening_hours.0', null)
        ->assertJsonPath('data.opening_hours.6.close', '15:00');

    $this->getJson('/api/store')
        ->assertJsonPath('data.address', 'Jl. Contoh No. 1, Sindangkasih, Purwakarta')
        ->assertJsonPath('data.delivery_radius_km', 8)
        ->assertJsonPath('data.whatsapp', '6281234567890')
        ->assertJsonPath('data.opening_hours_confirmed', true);

    $calc = app(DeliveryCalculator::class);
    $quote = $calc->quote(-6.55, 107.45 + 0.05); // ≈ 5.5 km east
    expect($quote['within_radius'])->toBeTrue()
        ->and($quote['fee'])->toBe(4000 + 6 * 2000)
        ->and($calc->quote(-6.55, 107.45 + 0.08)['within_radius'])->toBeFalse(); // ≈ 8.8 km, beyond the new 8 km
});

it('validates settings', function () {
    asAdmin()->putJson('/api/admin/settings', settingsPayload([
        'latitude' => 51.5, 'whatsapp' => '12345', 'delivery_radius_km' => 0,
        'opening_hours' => [null, ['open' => '21:00', 'close' => '08:00'], null, null, null, null, null],
    ]))->assertUnprocessable()->assertJsonValidationErrors(['latitude', 'whatsapp', 'delivery_radius_km', 'opening_hours.1.close']);
});

/*
| Categories and products
*/
it('manages categories and will not delete one that still has products', function () {
    $res = asAdmin()->postJson('/api/admin/categories', ['name' => 'Herbal & jamu', 'icon' => 'vitamin'])
        ->assertCreated()->assertJsonPath('data.slug', 'herbal-jamu');
    $id = $res->json('data.id');

    asAdmin()->patchJson("/api/admin/categories/{$id}", ['is_active' => false])->assertOk()->assertJsonPath('data.is_active', false);

    Product::factory()->create(['category_id' => $id]);
    asAdmin()->deleteJson("/api/admin/categories/{$id}")->assertUnprocessable();
});

it('creates a product with a photo, and obat keras always needs a prescription', function () {
    Storage::fake('public');
    $category = Category::factory()->create();

    $res = asAdmin()->post('/api/admin/products', [
        'category_id' => $category->id, 'name' => 'Cefadroxil 500 mg kapsul', 'golongan' => 'keras',
        'requires_prescription' => 'false', 'price' => 12000, 'stock' => 30, 'unit' => 'strip isi 10',
        'is_active' => 'true', 'image' => UploadedFile::fake()->image('foto.jpg', 600, 600),
    ])->assertCreated()
        ->assertJsonPath('data.slug', 'cefadroxil-500-mg-kapsul')
        ->assertJsonPath('data.requires_prescription', true);

    $product = Product::find($res->json('data.id'));
    Storage::disk('public')->assertExists($product->image_path);
    expect($res->json('data.image_url'))->toBe('/storage/'.$product->image_path);

    // And it stays off the home page.
    $this->getJson('/api/products/featured')->assertJsonMissing(['slug' => 'cefadroxil-500-mg-kapsul']);
});

it('rejects drug classes that are not sold online', function () {
    asAdmin()->postJson('/api/admin/products', [
        'category_id' => Category::factory()->create()->id, 'name' => 'X', 'golongan' => 'narkotika',
        'price' => 1, 'stock' => 1, 'unit' => 'tablet',
    ])->assertUnprocessable()->assertJsonValidationErrors('golongan');
});

it('updates stock, replaces the photo, and filters low stock', function () {
    Storage::fake('public');
    $product = Product::factory()->create(['stock' => 50]);
    asAdmin()->post("/api/admin/products/{$product->id}/update", ['image' => UploadedFile::fake()->image('a.png')])->assertOk();
    $first = $product->fresh()->image_path;

    asAdmin()->post("/api/admin/products/{$product->id}/update", ['stock' => 3, 'image' => UploadedFile::fake()->image('b.webp')])
        ->assertOk()->assertJsonPath('data.stock', 3);
    Storage::disk('public')->assertMissing($first);

    Product::factory()->create(['stock' => 40]);
    asAdmin()->getJson('/api/admin/products?stok=menipis')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $product->id);
});

it('only deletes products nobody has ordered', function () {
    $ordered = Product::factory()->create();
    $order = Order::factory()->create();
    $order->items()->create(['product_id' => $ordered->id, 'product_name' => 'x', 'unit' => 'x', 'price' => 1, 'quantity' => 1, 'line_total' => 1]);
    $fresh = Product::factory()->create();

    asAdmin()->deleteJson("/api/admin/products/{$ordered->id}")->assertUnprocessable();
    asAdmin()->deleteJson("/api/admin/products/{$fresh->id}")->assertNoContent();
});

/*
| Dashboard and reports
*/
function paidOrder(int $total, string $paidAt, array $extra = []): Order
{
    $order = Order::factory()->create(array_merge([
        'status' => OrderStatus::Selesai, 'payment_status' => PaymentStatus::Paid, 'paid_at' => $paidAt,
        'subtotal' => $total, 'total' => $total, 'fulfillment' => Fulfillment::Ambil,
    ], $extra));
    $order->items()->create(['product_name' => 'Paracetamol', 'unit' => 'strip', 'price' => $total, 'quantity' => 1, 'line_total' => $total]);

    return $order;
}

it('counts only paid, non-cancelled orders as revenue', function () {
    $this->travelTo('2026-12-15 10:00');
    paidOrder(10000, '2026-12-15 08:00');
    paidOrder(20000, '2026-12-02 09:00');
    paidOrder(99000, '2026-12-15 09:00', ['status' => OrderStatus::Dibatalkan]);
    Order::factory()->create(['total' => 55000, 'payment_status' => PaymentStatus::Pending]);
    paidOrder(7000, '2026-11-30 23:00');

    asAdmin()->getJson('/api/admin/dashboard')
        ->assertOk()
        ->assertJsonPath('data.revenue_today', 10000)
        ->assertJsonPath('data.revenue_month', 30000)
        ->assertJsonPath('data.consultations_waiting', 0);
});

it('reports sales per day and exports CSV', function () {
    paidOrder(10000, '2026-12-01 08:00');
    paidOrder(15000, '2026-12-01 18:00');
    paidOrder(5000, '2026-12-03 09:00', ['user_id' => User::factory()->create(['name' => '=HYPERLINK("x")'])->id]);

    asAdmin()->getJson('/api/admin/reports/sales?from=2026-12-01&to=2026-12-03')
        ->assertOk()
        ->assertJsonPath('data.totals.orders', 3)
        ->assertJsonPath('data.totals.total', 30000)
        ->assertJsonPath('data.days.0', ['date' => '2026-12-01', 'orders' => 2, 'subtotal' => 25000, 'shipping' => 0, 'total' => 25000])
        ->assertJsonPath('data.days.1.orders', 0)
        ->assertJsonPath('data.products.0.quantity', 3);

    $csv = asAdmin()->get('/api/admin/reports/sales.csv?from=2026-12-01&to=2026-12-03');
    $csv->assertOk()->assertHeader('content-type', 'text/csv; charset=UTF-8');
    $body = $csv->streamedContent();
    $lines = array_values(array_filter(explode("\n", trim($body))));

    expect(str_starts_with($body, "\xEF\xBB\xBF"))->toBeTrue()
        ->and($lines)->toHaveCount(4)
        ->and($lines[0])->toContain('"Kode pesanan";"Tanggal bayar"')
        ->and($body)->toContain("'=HYPERLINK");

    asAdmin()->getJson('/api/admin/reports/sales?from=2026-12-03&to=2026-12-01')->assertUnprocessable();
});
