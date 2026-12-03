<?php

use App\Enums\Fulfillment;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Events\CourierLocationUpdated;
use App\Events\OrderStatusChanged;
use App\Models\CourierLocation;
use App\Models\Order;
use App\Models\User;
use App\Notifications\CourierAssigned;
use App\Notifications\OrderStatusUpdated;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->customer = User::factory()->customer()->create();
    $this->courier = User::factory()->kurir()->create();
    $this->admin = User::factory()->admin()->create();
});

function as_(User $user)
{
    return test()->actingAs($user)->withHeaders(spa());
}

/** A delivery order, COD, ready to leave and assigned to $courier. */
function deliveryOrder(User $customer, ?User $courier, OrderStatus $status = OrderStatus::SiapDiantar, array $extra = []): Order
{
    $order = Order::factory()->create(array_merge([
        'user_id' => $customer->id, 'fulfillment' => Fulfillment::Antar, 'status' => $status, 'courier_id' => $courier?->id,
        'recipient_name' => $customer->name, 'recipient_phone' => '081234567890', 'address_line' => 'Jl. Uji 1',
        'latitude' => -6.5400, 'longitude' => 107.4500, 'distance_km' => 0.5, 'shipping_fee' => 6500, 'total' => 16500,
        'payment_method' => PaymentMethod::Cod, 'payment_status' => PaymentStatus::Pending,
    ], $extra));
    $order->payments()->create(['method' => PaymentMethod::Cod, 'status' => PaymentStatus::Pending, 'amount' => $order->total]);

    return $order;
}

/*
| Required test: a courier only sees their own orders
*/
it('shows a courier only the orders assigned to them', function () {
    $mine = deliveryOrder($this->customer, $this->courier);
    $otherCourier = User::factory()->kurir()->create();
    $theirs = deliveryOrder($this->customer, $otherCourier);
    $unassigned = deliveryOrder($this->customer, null);

    as_($this->courier)->getJson('/api/kurir/orders')->assertOk()
        ->assertJsonCount(1, 'data')->assertJsonPath('data.0.code', $mine->code);

    as_($this->courier)->getJson("/api/kurir/orders/{$mine->code}")->assertOk()->assertJsonPath('data.customer.phone', $this->customer->phone);
    foreach ([$theirs, $unassigned] as $order) {
        as_($this->courier)->getJson("/api/kurir/orders/{$order->code}")->assertForbidden();
        as_($this->courier)->getJson("/api/orders/{$order->code}")->assertForbidden();
        as_($this->courier)->getJson("/api/orders/{$order->code}/tracking")->assertForbidden();
        as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/start")->assertForbidden();
        as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/location", ['latitude' => -6.54, 'longitude' => 107.45])->assertForbidden();
        as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/complete", ['cash_collected' => true])->assertForbidden();
    }
    expect($theirs->fresh()->status)->toBe(OrderStatus::SiapDiantar);

    // The courier panel is for couriers only.
    as_($this->customer)->getJson('/api/kurir/orders')->assertForbidden();
});

it('loses access when the order is reassigned', function () {
    $order = deliveryOrder($this->customer, $this->courier);
    $other = User::factory()->kurir()->create();
    as_($this->admin)->postJson("/api/admin/orders/{$order->code}/courier", ['courier_id' => $other->id])->assertOk();

    as_($this->courier)->getJson("/api/kurir/orders/{$order->code}")->assertForbidden();
});

/*
| Assignment
*/
it('lets only admins assign an active courier to a delivery order', function () {
    Notification::fake();
    $order = deliveryOrder($this->customer, null, OrderStatus::Diproses);
    $pickup = Order::factory()->create(['status' => OrderStatus::Diproses, 'fulfillment' => Fulfillment::Ambil]);

    as_(User::factory()->apoteker()->create())->postJson("/api/admin/orders/{$order->code}/courier", ['courier_id' => $this->courier->id])->assertForbidden();
    as_($this->admin)->postJson("/api/admin/orders/{$order->code}/courier", ['courier_id' => $this->customer->id])->assertUnprocessable();
    as_($this->admin)->postJson("/api/admin/orders/{$order->code}/courier", ['courier_id' => User::factory()->kurir()->inactive()->create()->id])->assertUnprocessable();
    as_($this->admin)->postJson("/api/admin/orders/{$pickup->code}/courier", ['courier_id' => $this->courier->id])->assertUnprocessable();

    as_($this->admin)->postJson("/api/admin/orders/{$order->code}/courier", ['courier_id' => $this->courier->id])
        ->assertOk()->assertJsonPath('data.courier.name', $this->courier->name);
    Notification::assertSentTo($this->courier, CourierAssigned::class);

    as_($this->admin)->getJson('/api/admin/couriers')->assertOk()->assertJsonPath('data.0.active_deliveries', 1);
});

/*
| The courier's day
*/
it('only takes GPS while the order is on its way', function () {
    Event::fake([CourierLocationUpdated::class]);
    $order = deliveryOrder($this->customer, $this->courier);

    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/location", ['latitude' => -6.54, 'longitude' => 107.45])->assertUnprocessable();

    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/start")->assertOk()->assertJsonPath('data.status', 'sedang_diantar');

    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/location", ['latitude' => -6.5435, 'longitude' => 107.4470, 'accuracy' => 12.4])
        ->assertCreated()
        ->assertJsonPath('data.accuracy_m', 12);
    Event::assertDispatched(CourierLocationUpdated::class, fn ($e) => $e->orderCode === $order->code && $e->tracking['distance_remaining_km'] > 0.3);

    as_($this->customer)->getJson("/api/orders/{$order->code}/tracking")->assertOk()
        ->assertJsonPath('data.courier.name', $this->courier->name)
        ->assertJsonPath('data.location.latitude', -6.5435);

    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/complete", ['cash_collected' => true])->assertOk();

    // After delivery: no more points accepted, and the last position is no longer shown.
    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/location", ['latitude' => -6.54, 'longitude' => 107.45])->assertUnprocessable();
    as_($this->customer)->getJson("/api/orders/{$order->code}/tracking")->assertOk()->assertJsonPath('data.location', null);
    expect(CourierLocation::count())->toBe(1);
});

it('requires cash confirmation for COD and records it with an optional photo', function () {
    Storage::fake('local');
    $order = deliveryOrder($this->customer, $this->courier, OrderStatus::SedangDiantar);

    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/complete")->assertUnprocessable()->assertJsonValidationErrors('cash_collected');

    as_($this->courier)->post("/api/kurir/orders/{$order->code}/complete", [
        'cash_collected' => '1', 'photo' => UploadedFile::fake()->image('serah-terima.jpg'),
    ])->assertOk()->assertJsonPath('data.status', 'selesai');

    $order->refresh();
    expect($order->payment_status)->toBe(PaymentStatus::Paid)
        ->and($order->delivered_at)->not->toBeNull()
        ->and($order->proof_photo_path)->toStartWith("deliveries/{$order->id}/");
    Storage::disk('local')->assertExists($order->proof_photo_path);

    // The photo is private: buyer and courier yes, another customer no.
    as_($this->customer)->get("/api/orders/{$order->code}/proof")->assertOk();
    as_($this->courier)->get("/api/orders/{$order->code}/proof")->assertOk();
    as_(User::factory()->customer()->create())->get("/api/orders/{$order->code}/proof")->assertForbidden();
});

it('does not ask for cash on orders already paid online', function () {
    $order = deliveryOrder($this->customer, $this->courier, OrderStatus::SedangDiantar, [
        'payment_method' => PaymentMethod::Midtrans, 'payment_status' => PaymentStatus::Paid,
    ]);
    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/complete")->assertOk();
});

it('keeps another customer away from the live position', function () {
    $order = deliveryOrder($this->customer, $this->courier, OrderStatus::SedangDiantar);
    as_(User::factory()->customer()->create())->getJson("/api/orders/{$order->code}/tracking")->assertForbidden();
});

it('deletes location history after 30 days', function () {
    $order = deliveryOrder($this->customer, $this->courier, OrderStatus::Selesai);
    $base = ['order_id' => $order->id, 'courier_id' => $this->courier->id, 'latitude' => -6.54, 'longitude' => 107.45];
    CourierLocation::create($base + ['recorded_at' => now()->subDays(31)]);
    CourierLocation::create($base + ['recorded_at' => now()->subDays(29)]);

    $this->artisan('model:prune', ['--model' => [CourierLocation::class]])->assertSuccessful();

    expect(CourierLocation::count())->toBe(1);
});

/*
| Notifications and realtime
*/
it('notifies the buyer on the web and by email when the order moves on', function () {
    Notification::fake();
    $order = deliveryOrder($this->customer, $this->courier);

    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/start")->assertOk();

    Notification::assertSentTo($this->customer, OrderStatusUpdated::class, function ($n, $channels) {
        return in_array('database', $channels, true) && in_array('mail', $channels, true) && in_array('broadcast', $channels, true);
    });
    Notification::assertNotSentTo($this->courier, OrderStatusUpdated::class);
});

it('does not notify buyers about their own actions', function () {
    Notification::fake();
    $order = Order::factory()->create(['user_id' => $this->customer->id]);
    as_($this->customer)->postJson("/api/orders/{$order->code}/cancel")->assertOk();

    Notification::assertNothingSentTo($this->customer);
});

it('lists, counts and marks web notifications as read', function () {
    $order = deliveryOrder($this->customer, $this->courier);
    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/start")->assertOk();

    $res = as_($this->customer)->getJson('/api/notifications')->assertOk()
        ->assertJsonPath('meta.unread', 1)
        ->assertJsonPath('data.0.title', 'Pesanan sedang diantar')
        ->assertJsonPath('data.0.url', "/pesanan/{$order->code}");

    as_($this->customer)->postJson('/api/notifications/'.$res->json('data.0.id').'/read')->assertNoContent();
    as_($this->customer)->getJson('/api/notifications')->assertJsonPath('meta.unread', 0);
    // Someone else's notification id is not found.
    as_($this->courier)->postJson('/api/notifications/'.$res->json('data.0.id').'/read')->assertNotFound();
});

it('broadcasts status changes on the order channel', function () {
    Event::fake([OrderStatusChanged::class]);
    $order = deliveryOrder($this->customer, $this->courier);
    as_($this->courier)->postJson("/api/kurir/orders/{$order->code}/start")->assertOk();

    Event::assertDispatched(OrderStatusChanged::class, function (OrderStatusChanged $e) use ($order) {
        return $e->broadcastOn()[0]->name === "private-orders.{$order->code}" && $e->broadcastWith()['status'] === 'sedang_diantar';
    });
});

it('authorises the order channel for the buyer and the courier only', function () {
    config(['broadcasting.default' => 'reverb', 'broadcasting.connections.reverb.key' => 'k', 'broadcasting.connections.reverb.secret' => 's', 'broadcasting.connections.reverb.app_id' => '1']);
    // Channels were registered on the test (null) broadcaster at boot; register them on this one.
    \Illuminate\Support\Facades\Broadcast::forgetDrivers();
    require base_path('routes/channels.php');
    $order = deliveryOrder($this->customer, $this->courier);
    $auth = fn (User $u) => as_($u)->postJson('/api/broadcasting/auth', ['socket_id' => '123.456', 'channel_name' => "private-orders.{$order->code}"]);

    $auth($this->customer)->assertOk()->assertJsonStructure(['auth']);
    $auth($this->courier)->assertOk();
    $auth(User::factory()->customer()->create())->assertForbidden();
    $auth(User::factory()->kurir()->create())->assertForbidden();
});
