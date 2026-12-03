<?php

use App\Enums\Fulfillment;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\PrescriptionStatus;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Prescription;
use App\Models\Product;
use App\Models\User;
use App\Services\Payments\PaymentGateway;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    $this->customer = User::factory()->customer()->create();
});

/** An order with one line, built the way checkout builds it (stock already taken off). */
function placedOrder(User $customer, array $attributes = [], int $quantity = 2): Order
{
    $product = Product::factory()->create(['price' => 15000, 'stock' => 10 - $quantity]);
    $order = Order::factory()->create(array_merge([
        'user_id' => $customer->id,
        'subtotal' => 15000 * $quantity,
        'total' => 15000 * $quantity,
    ], $attributes));
    $order->items()->create([
        'product_id' => $product->id, 'product_name' => $product->name, 'unit' => $product->unit,
        'golongan' => $product->golongan?->value, 'requires_prescription' => $product->requires_prescription,
        'price' => 15000, 'quantity' => $quantity, 'line_total' => 15000 * $quantity,
    ]);

    return $order;
}

function rxOrder(User $customer, PrescriptionStatus $prescription, OrderStatus $status): Order
{
    $rx = Prescription::factory()->create(['user_id' => $customer->id, 'status' => $prescription]);

    return placedOrder($customer, ['requires_prescription' => true, 'prescription_id' => $rx->id, 'status' => $status]);
}

function payOrder(User $user, Order $order, string $method)
{
    return test()->actingAs($user)->withHeaders(spa())->postJson("/api/orders/{$order->code}/pay", ['method' => $method]);
}

function useMidtrans(): void
{
    config(['payment.midtrans.server_key' => 'SB-Mid-server-test', 'payment.midtrans.client_key' => 'SB-Mid-client-test']);
    app()->forgetInstance(PaymentGateway::class);
}

function midtransNotification(Payment $payment, string $status, ?int $amount = null, string $key = 'SB-Mid-server-test'): array
{
    $gross = number_format($amount ?? $payment->amount, 2, '.', '');
    $code = in_array($status, ['settlement', 'capture'], true) ? '200' : ($status === 'pending' ? '201' : '202');

    return [
        'order_id' => $payment->reference,
        'status_code' => $code,
        'gross_amount' => $gross,
        'transaction_status' => $status,
        'payment_type' => 'bank_transfer',
        'fraud_status' => 'accept',
        'signature_key' => hash('sha512', $payment->reference.$code.$gross.$key),
    ];
}

/*
| Prescription gate (required test)
*/
it('will not take payment for prescription drugs before the prescription is approved', function () {
    $waiting = rxOrder($this->customer, PrescriptionStatus::Menunggu, OrderStatus::MenungguVerifikasiResep);
    payOrder($this->customer, $waiting, 'bayar_di_apotek')
        ->assertUnprocessable()
        ->assertJsonPath('errors.order.0', 'Obat resep baru bisa dibayar setelah resep disetujui apoteker.');

    // Even if the order were moved to "awaiting payment" without approval, the gate holds.
    $sneaky = rxOrder($this->customer, PrescriptionStatus::Menunggu, OrderStatus::MenungguPembayaran);
    payOrder($this->customer, $sneaky, 'midtrans')->assertUnprocessable()->assertJsonValidationErrors('order');

    $rejected = rxOrder($this->customer, PrescriptionStatus::Ditolak, OrderStatus::MenungguPembayaran);
    payOrder($this->customer, $rejected, 'bayar_di_apotek')->assertUnprocessable();

    expect(Payment::count())->toBe(0)
        ->and($sneaky->fresh()->status)->toBe(OrderStatus::MenungguPembayaran);
});

it('takes payment once the prescription is approved', function () {
    $order = rxOrder($this->customer, PrescriptionStatus::Disetujui, OrderStatus::MenungguPembayaran);

    payOrder($this->customer, $order, 'bayar_di_apotek')
        ->assertOk()
        ->assertJsonPath('data.mode', 'offline')
        ->assertJsonPath('data.order.status', OrderStatus::Diproses->value);
});

/*
| Methods
*/
it('offers COD only for delivery and pay-at-counter only for pickup', function () {
    $pickup = placedOrder($this->customer, ['fulfillment' => Fulfillment::Ambil]);
    $delivery = placedOrder($this->customer, ['fulfillment' => Fulfillment::Antar, 'shipping_fee' => 8000, 'total' => 38000]);

    payOrder($this->customer, $pickup, 'cod')->assertUnprocessable()->assertJsonValidationErrors('method');
    payOrder($this->customer, $delivery, 'bayar_di_apotek')->assertUnprocessable()->assertJsonValidationErrors('method');

    $this->actingAs($this->customer)->withHeaders(spa())->getJson("/api/orders/{$delivery->code}")
        ->assertJsonPath('data.payment_methods.*.value', ['midtrans', 'cod']);

    payOrder($this->customer, $delivery, 'cod')->assertOk()
        ->assertJsonPath('data.order.status', 'diproses')
        ->assertJsonPath('data.order.payment_status', 'pending')
        ->assertJsonPath('data.order.payment_method', 'cod');
});

it('lets only the buyer pay, and only once', function () {
    $order = placedOrder($this->customer);
    $other = User::factory()->customer()->create();

    payOrder($other, $order, 'bayar_di_apotek')->assertForbidden();
    payOrder(User::factory()->apoteker()->create(), $order, 'bayar_di_apotek')->assertForbidden();

    payOrder($this->customer, $order, 'bayar_di_apotek')->assertOk();
    payOrder($this->customer, $order, 'midtrans')->assertUnprocessable();
    expect($order->payments()->count())->toBe(1);
});

/*
| Midtrans
*/
it('opens a Snap transaction for the stored order total', function () {
    useMidtrans();
    Http::fake(['app.sandbox.midtrans.com/snap/v1/transactions' => Http::response(['token' => 'snap-123', 'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v4/redirection/snap-123'], 201)]);
    $order = placedOrder($this->customer, ['fulfillment' => Fulfillment::Antar, 'shipping_fee' => 8000, 'total' => 38000]);

    payOrder($this->customer, $order, 'midtrans')
        ->assertOk()
        ->assertJsonPath('data.mode', 'snap')
        ->assertJsonPath('data.snap_token', 'snap-123')
        ->assertJsonPath('data.client_key', 'SB-Mid-client-test')
        ->assertJsonPath('data.order.status', 'menunggu_pembayaran');

    Http::assertSent(function ($request) use ($order) {
        $body = $request->data();
        $itemsTotal = collect($body['item_details'])->sum(fn ($i) => $i['price'] * $i['quantity']);

        return $body['transaction_details'] === ['order_id' => $order->code.'-1', 'gross_amount' => 38000]
            && $itemsTotal === 38000
            && $request->hasHeader('Authorization', 'Basic '.base64_encode('SB-Mid-server-test:'));
    });

    // Paying again resumes the same transaction instead of opening a second one.
    payOrder($this->customer, $order, 'midtrans')->assertOk()->assertJsonPath('data.snap_token', 'snap-123');
    Http::assertSentCount(1);
});

it('marks the order paid on a valid settlement notification, once', function () {
    useMidtrans();
    Http::fake(['*' => Http::response(['token' => 'snap-1', 'redirect_url' => 'x'], 201)]);
    $order = placedOrder($this->customer);
    payOrder($this->customer, $order, 'midtrans')->assertOk();
    $payment = $order->payments()->first();

    $this->postJson('/api/payments/midtrans/notification', midtransNotification($payment, 'settlement'))->assertOk();
    $this->postJson('/api/payments/midtrans/notification', midtransNotification($payment, 'settlement'))->assertOk();
    // A late "expire" must not undo a settled payment.
    $this->postJson('/api/payments/midtrans/notification', midtransNotification($payment, 'expire'))->assertOk();

    $order->refresh();
    expect($order->status)->toBe(OrderStatus::Diproses)
        ->and($order->payment_status)->toBe(PaymentStatus::Paid)
        ->and($payment->fresh()->status)->toBe(PaymentStatus::Paid)
        ->and($order->histories()->where('status', 'diproses')->count())->toBe(1);
});

it('rejects notifications with a bad signature or the wrong amount', function () {
    useMidtrans();
    Http::fake(['*' => Http::response(['token' => 'snap-1', 'redirect_url' => 'x'], 201)]);
    $order = placedOrder($this->customer);
    payOrder($this->customer, $order, 'midtrans');
    $payment = $order->payments()->first();

    $this->postJson('/api/payments/midtrans/notification', midtransNotification($payment, 'settlement', key: 'forged'))->assertForbidden();

    // Correctly signed, but for less money than the order costs.
    $this->postJson('/api/payments/midtrans/notification', midtransNotification($payment, 'settlement', amount: 1000))->assertOk();

    expect($order->fresh()->status)->toBe(OrderStatus::MenungguPembayaran)
        ->and($payment->fresh()->status)->toBe(PaymentStatus::Pending);
});

it('lets the buyer try again after an online payment expires', function () {
    useMidtrans();
    Http::fake(['*' => Http::sequence()
        ->push(['token' => 'snap-1', 'redirect_url' => 'x'], 201)
        ->push(['token' => 'snap-2', 'redirect_url' => 'y'], 201)]);
    $order = placedOrder($this->customer);
    payOrder($this->customer, $order, 'midtrans');
    $first = $order->payments()->first();

    $this->postJson('/api/payments/midtrans/notification', midtransNotification($first, 'expire'))->assertOk();

    expect($first->fresh()->status)->toBe(PaymentStatus::Expired)
        ->and($order->fresh()->payment_status)->toBe(PaymentStatus::Unpaid);

    payOrder($this->customer, $order, 'midtrans')->assertOk()->assertJsonPath('data.snap_token', 'snap-2');
    expect($order->payments()->pluck('reference')->all())->toBe([$order->code.'-1', $order->code.'-2']);
});

it('flags money received for a cancelled order for refund', function () {
    useMidtrans();
    Http::fake(['*' => Http::response(['token' => 'snap-1', 'redirect_url' => 'x'], 201)]);
    $order = placedOrder($this->customer);
    payOrder($this->customer, $order, 'midtrans');
    $payment = $order->payments()->first();

    $this->actingAs($this->customer)->withHeaders(spa())->postJson("/api/orders/{$order->code}/cancel")->assertOk();
    $this->postJson('/api/payments/midtrans/notification', midtransNotification($payment, 'settlement'))->assertOk();

    expect($order->fresh()->status)->toBe(OrderStatus::Dibatalkan)
        ->and($payment->fresh()->needs_refund)->toBeTrue();
});

it('falls back with a clear message when Midtrans is unreachable', function () {
    useMidtrans();
    Http::fake(['*' => Http::response(['error_messages' => ['nope']], 500)]);
    $order = placedOrder($this->customer);

    payOrder($this->customer, $order, 'midtrans')->assertUnprocessable()->assertJsonValidationErrors('method');
    expect($order->fresh()->payment_status)->toBe(PaymentStatus::Unpaid)
        ->and($order->payments()->first()->status)->toBe(PaymentStatus::Failed);
});

/*
| Simulation (local dev without keys)
*/
it('simulates online payment locally without Midtrans keys', function () {
    $order = placedOrder($this->customer);
    $res = payOrder($this->customer, $order, 'midtrans')->assertOk()->assertJsonPath('data.mode', 'simulation');

    $this->postJson('/api/payments/midtrans/notification', ['order_id' => $order->code.'-1'])->assertForbidden();

    $this->actingAs($this->customer)->withHeaders(spa())
        ->postJson('/api/payments/'.$res->json('data.payment_id').'/simulate', ['result' => 'success'])
        ->assertOk()
        ->assertJsonPath('data.status', 'diproses')
        ->assertJsonPath('data.payment_status', 'paid');
});

it('hides the simulator once real keys are configured', function () {
    $order = placedOrder($this->customer);
    $payment = $order->payments()->create(['method' => 'midtrans', 'reference' => $order->code.'-1', 'status' => 'pending', 'amount' => $order->total]);
    useMidtrans();

    $this->actingAs($this->customer)->withHeaders(spa())
        ->postJson("/api/payments/{$payment->id}/simulate", ['result' => 'success'])
        ->assertNotFound();
});

/*
| Cancelling and expiry
*/
it('lets the buyer cancel an unpaid order and puts the stock back', function () {
    $order = placedOrder($this->customer, quantity: 3);
    $product = Product::find($order->items->first()->product_id);
    expect($product->stock)->toBe(7);

    $this->actingAs($this->customer)->withHeaders(spa())->postJson("/api/orders/{$order->code}/cancel", ['reason' => 'Salah pilih'])
        ->assertOk()->assertJsonPath('data.status', 'dibatalkan');
    expect($product->fresh()->stock)->toBe(10);

    // Cancelling twice must not put the stock back twice.
    $this->actingAs($this->customer)->withHeaders(spa())->postJson("/api/orders/{$order->code}/cancel")->assertUnprocessable();
    expect($product->fresh()->stock)->toBe(10);
});

it('does not let the buyer cancel once the order is being prepared', function () {
    $order = placedOrder($this->customer);
    payOrder($this->customer, $order, 'bayar_di_apotek')->assertOk();

    $this->actingAs($this->customer)->withHeaders(spa())->postJson("/api/orders/{$order->code}/cancel")->assertUnprocessable();
    $this->actingAs(User::factory()->customer()->create())->withHeaders(spa())->postJson("/api/orders/{$order->code}/cancel")->assertForbidden();
});

it('cancels orders not paid by the deadline and releases stock', function () {
    $late = placedOrder($this->customer, ['payment_due_at' => now()->subMinute()]);
    $onTime = placedOrder($this->customer, ['payment_due_at' => now()->addHour()]);
    $transferring = placedOrder($this->customer, ['payment_due_at' => now()->subMinute()]);
    $transferring->payments()->create(['method' => 'midtrans', 'reference' => 'X-1', 'status' => 'pending', 'amount' => 1, 'expires_at' => now()->addMinutes(30)]);
    $waitingRx = rxOrder($this->customer, PrescriptionStatus::Menunggu, OrderStatus::MenungguVerifikasiResep);

    $this->artisan('orders:expire-unpaid')->assertSuccessful();

    expect($late->fresh()->status)->toBe(OrderStatus::Dibatalkan)
        ->and(Product::find($late->items->first()->product_id)->stock)->toBe(10)
        ->and($onTime->fresh()->status)->toBe(OrderStatus::MenungguPembayaran)
        ->and($transferring->fresh()->status)->toBe(OrderStatus::MenungguPembayaran)
        ->and($waitingRx->fresh()->status)->toBe(OrderStatus::MenungguVerifikasiResep);
});

it('returns the payment options straight from checkout', function () {
    $product = Product::factory()->create(['stock' => 5]);
    $this->actingAs($this->customer)->withHeaders(spa())->postJson('/api/cart', ['product_id' => $product->id, 'quantity' => 1]);

    $this->actingAs($this->customer)->withHeaders(spa())->postJson('/api/checkout', ['fulfillment' => 'ambil'])
        ->assertCreated()
        ->assertJsonPath('data.payment_methods.*.value', ['midtrans', 'bayar_di_apotek'])
        ->assertJsonPath('data.open_payment', null);
});

it('verifies notifications with the Signature Secret Key, and the previous one while rotating', function () {
    config(['payment.midtrans.signature_key' => 'sig-baru', 'payment.midtrans.signature_key_previous' => 'sig-lama']);
    useMidtrans();
    Http::fake(['*' => Http::response(['token' => 'snap-1', 'redirect_url' => 'x'], 201)]);
    $order = placedOrder($this->customer);
    payOrder($this->customer, $order, 'midtrans')->assertOk();
    $payment = $order->payments()->first();

    // Signed with the Server Key: no longer accepted once a Signature Secret Key is set.
    $this->postJson('/api/payments/midtrans/notification', midtransNotification($payment, 'pending'))->assertForbidden();
    // The old signature key still works during rotation, the new one too.
    $this->postJson('/api/payments/midtrans/notification', midtransNotification($payment, 'pending', key: 'sig-lama'))->assertOk();
    $this->postJson('/api/payments/midtrans/notification', midtransNotification($payment, 'settlement', key: 'sig-baru'))->assertOk();

    expect($order->fresh()->payment_status)->toBe(PaymentStatus::Paid);
});

it('picks up a payment from the Status API when the notification never arrives', function () {
    useMidtrans();
    $order = placedOrder($this->customer);
    Http::fake([
        'app.sandbox.midtrans.com/snap/*' => Http::response(['token' => 'snap-1', 'redirect_url' => 'x'], 201),
        'api.sandbox.midtrans.com/v2/*/status' => Http::sequence()
            ->push(['status_code' => '404', 'status_message' => "Transaction doesn't exist."])
            ->push(['status_code' => '200', 'transaction_status' => 'settlement', 'gross_amount' => '30000.00', 'payment_type' => 'bank_transfer', 'order_id' => $order->code.'-1']),
    ]);
    payOrder($this->customer, $order, 'midtrans')->assertOk();

    // First look: the buyer has not paid yet.
    $this->actingAs($this->customer)->withHeaders(spa())->getJson("/api/orders/{$order->code}")->assertJsonPath('data.payment_status', 'pending');

    // Later, the scheduled sync finds the settlement.
    $this->artisan('payments:sync')->assertSuccessful();
    expect($order->fresh()->payment_status)->toBe(PaymentStatus::Paid)
        ->and($order->fresh()->status)->toBe(OrderStatus::Diproses);
});

it('does not trust a status response with the wrong amount', function () {
    useMidtrans();
    $order = placedOrder($this->customer);
    Http::fake([
        'app.sandbox.midtrans.com/snap/*' => Http::response(['token' => 'snap-1', 'redirect_url' => 'x'], 201),
        'api.sandbox.midtrans.com/v2/*/status' => Http::response(['status_code' => '200', 'transaction_status' => 'settlement', 'gross_amount' => '1000.00']),
    ]);
    payOrder($this->customer, $order, 'midtrans')->assertOk();
    $this->artisan('payments:sync')->assertSuccessful();

    expect($order->fresh()->payment_status)->not->toBe(PaymentStatus::Paid);
});

it('tells Midtrans where to send notifications for each transaction', function () {
    config(['app.url' => 'https://apotek.example.id']);
    useMidtrans();
    Http::fake(['*' => Http::response(['token' => 'snap-1', 'redirect_url' => 'x'], 201)]);
    payOrder($this->customer, placedOrder($this->customer), 'midtrans')->assertOk();

    Http::assertSent(fn ($r) => $r->hasHeader('X-Override-Notification', 'https://apotek.example.id/api/payments/midtrans/notification'));
});
