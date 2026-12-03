<?php

use App\Enums\Fulfillment;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\PrescriptionStatus;
use App\Models\Order;
use App\Models\Prescription;
use App\Models\Product;
use App\Models\User;

beforeEach(function () {
    $this->customer = User::factory()->customer()->create();
    $this->apoteker = User::factory()->apoteker()->create();
    $this->admin = User::factory()->admin()->create();
});

function staff(User $user)
{
    return test()->actingAs($user)->withHeaders(spa());
}

function heldRxOrder(User $customer): Order
{
    $rx = Prescription::factory()->create(['user_id' => $customer->id]);
    $product = Product::factory()->prescription()->create(['price' => 20000, 'stock' => 4]);
    $order = Order::factory()->create([
        'user_id' => $customer->id, 'status' => OrderStatus::MenungguVerifikasiResep, 'requires_prescription' => true,
        'prescription_id' => $rx->id, 'payment_due_at' => null, 'subtotal' => 20000, 'total' => 20000,
    ]);
    $order->items()->create([
        'product_id' => $product->id, 'product_name' => $product->name, 'unit' => $product->unit, 'golongan' => 'keras',
        'requires_prescription' => true, 'price' => 20000, 'quantity' => 1, 'line_total' => 20000,
    ]);

    return $order;
}

it('lets the pharmacist approve a prescription, which opens payment with a deadline', function () {
    $order = heldRxOrder($this->customer);

    staff($this->apoteker)->postJson("/api/staff/orders/{$order->code}/prescription-review", ['decision' => 'approve'])
        ->assertOk()
        ->assertJsonPath('data.status', 'menunggu_pembayaran')
        ->assertJsonPath('data.can_be_paid', true);

    $order->refresh();
    expect($order->prescription->status)->toBe(PrescriptionStatus::Disetujui)
        ->and($order->prescription->reviewed_by)->toBe($this->apoteker->id)
        ->and($order->payment_due_at->isFuture())->toBeTrue();
});

it('requires a reason to reject, then cancels and releases stock', function () {
    $order = heldRxOrder($this->customer);
    $product = Product::find($order->items->first()->product_id);

    staff($this->apoteker)->postJson("/api/staff/orders/{$order->code}/prescription-review", ['decision' => 'reject'])
        ->assertUnprocessable()->assertJsonValidationErrors('note');

    staff($this->apoteker)->postJson("/api/staff/orders/{$order->code}/prescription-review", ['decision' => 'reject', 'note' => 'Resep sudah kedaluwarsa.'])
        ->assertOk()->assertJsonPath('data.status', 'dibatalkan');

    expect($order->fresh()->prescription->status)->toBe(PrescriptionStatus::Ditolak)
        ->and($order->fresh()->prescription->review_note)->toBe('Resep sudah kedaluwarsa.')
        ->and($product->fresh()->stock)->toBe(5);
});

it('keeps prescription review and order handling away from customers and couriers', function () {
    $order = heldRxOrder($this->customer);

    foreach ([$this->customer, User::factory()->kurir()->create()] as $user) {
        staff($user)->getJson('/api/staff/orders')->assertForbidden();
        staff($user)->postJson("/api/staff/orders/{$order->code}/prescription-review", ['decision' => 'approve'])->assertForbidden();
        staff($user)->postJson("/api/staff/orders/{$order->code}/status", ['status' => 'diproses'])->assertForbidden();
    }
    auth()->forgetGuards();
    $this->withHeaders(spa())->getJson('/api/staff/orders')->assertUnauthorized();
    expect($order->fresh()->status)->toBe(OrderStatus::MenungguVerifikasiResep);
});

it('walks a pickup order to done and records the cash taken at the counter', function () {
    $order = Order::factory()->create(['user_id' => $this->customer->id, 'fulfillment' => Fulfillment::Ambil]);
    test()->actingAs($this->customer)->withHeaders(spa())->postJson("/api/orders/{$order->code}/pay", ['method' => 'bayar_di_apotek'])->assertOk();

    staff($this->apoteker)->postJson("/api/staff/orders/{$order->code}/status", ['status' => 'siap_diantar'])->assertUnprocessable();
    staff($this->apoteker)->postJson("/api/staff/orders/{$order->code}/status", ['status' => 'selesai'])->assertUnprocessable();

    staff($this->apoteker)->postJson("/api/staff/orders/{$order->code}/status", ['status' => 'siap_diambil'])
        ->assertOk()->assertJsonPath('data.next_statuses.0.value', 'selesai');
    staff($this->apoteker)->postJson("/api/staff/orders/{$order->code}/status", ['status' => 'selesai'])->assertOk();

    $order->refresh();
    expect($order->status)->toBe(OrderStatus::Selesai)
        ->and($order->payment_status)->toBe(PaymentStatus::Paid)
        ->and($order->payments()->first()->status)->toBe(PaymentStatus::Paid);
});

it('does not let unpaid online orders skip ahead', function () {
    $order = Order::factory()->create(['user_id' => $this->customer->id]);

    staff($this->admin)->postJson("/api/staff/orders/{$order->code}/status", ['status' => 'diproses'])->assertUnprocessable();
    staff($this->admin)->postJson("/api/staff/orders/{$order->code}/status", ['status' => 'siap_diambil'])->assertUnprocessable();
});

it('leaves delivery steps to the courier side, except for admins', function () {
    $order = Order::factory()->create([
        'user_id' => $this->customer->id, 'fulfillment' => Fulfillment::Antar, 'status' => OrderStatus::SiapDiantar,
    ]);

    staff($this->apoteker)->postJson("/api/staff/orders/{$order->code}/status", ['status' => 'sedang_diantar'])->assertForbidden();
    staff($this->admin)->postJson("/api/staff/orders/{$order->code}/status", ['status' => 'sedang_diantar'])->assertOk();
});

it('lets staff cancel with a reason and lists active orders', function () {
    $order = heldRxOrder($this->customer);
    Order::factory()->create(['status' => OrderStatus::Selesai]);

    staff($this->apoteker)->getJson('/api/staff/orders?aktif=1')->assertOk()->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.customer.name', $this->customer->name);

    staff($this->admin)->postJson("/api/staff/orders/{$order->code}/cancel")->assertUnprocessable()->assertJsonValidationErrors('note');
    staff($this->admin)->postJson("/api/staff/orders/{$order->code}/cancel", ['note' => 'Stok rusak'])->assertOk()
        ->assertJsonPath('data.status', 'dibatalkan');
});
