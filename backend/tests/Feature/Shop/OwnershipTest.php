<?php

use App\Models\Order;
use App\Models\Prescription;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(fn () => Storage::fake('local'));

it('lists only the customer\'s own orders and hides other orders', function () {
    $alice = User::factory()->customer()->create();
    $bob = User::factory()->customer()->create();
    $mine = Order::factory()->for($alice)->create();
    $theirs = Order::factory()->for($bob)->create();

    $codes = collect($this->actingAs($alice)->withHeaders(spa())->getJson('/api/orders')->assertOk()->json('data'))->pluck('code');
    expect($codes->all())->toBe([$mine->code]);

    $this->actingAs($alice)->withHeaders(spa())->getJson("/api/orders/{$theirs->code}")->assertForbidden();
    $this->actingAs($alice)->withHeaders(spa())->getJson("/api/orders/{$mine->code}")->assertOk();
});

it('lets the pharmacist and admin open any order, but not a courier', function () {
    $order = Order::factory()->create();

    $this->actingAs(User::factory()->apoteker()->create())->withHeaders(spa())->getJson("/api/orders/{$order->code}")->assertOk();
    $this->actingAs(User::factory()->admin()->create())->withHeaders(spa())->getJson("/api/orders/{$order->code}")->assertOk();
    $this->actingAs(User::factory()->kurir()->create())->withHeaders(spa())->getJson("/api/orders/{$order->code}")->assertForbidden();
});

it('stores prescription uploads on the private disk', function () {
    $alice = User::factory()->customer()->create();

    $response = $this->actingAs($alice)->withHeaders(spa())->post('/api/prescriptions', [
        'file' => UploadedFile::fake()->image('resep.jpg', 1200, 1600),
        'patient_note' => 'Resep dari dokter umum',
    ])->assertCreated();

    $prescription = Prescription::find($response->json('data.id'));
    Storage::disk('local')->assertExists($prescription->file_path);
    expect($prescription->file_path)->toStartWith("prescriptions/{$alice->id}/")
        ->and($response->json('data'))->not->toHaveKey('file_path');
});

it('rejects files that are not images or PDFs', function () {
    $alice = User::factory()->customer()->create();

    $this->actingAs($alice)->withHeaders(spa())->post('/api/prescriptions', [
        'file' => UploadedFile::fake()->create('resep.exe', 10, 'application/x-msdownload'),
    ])->assertUnprocessable()->assertJsonValidationErrors('file');
});

it('serves a prescription file only to its owner, pharmacists and admins', function () {
    $alice = User::factory()->customer()->create();
    $this->actingAs($alice)->withHeaders(spa())->post('/api/prescriptions', ['file' => UploadedFile::fake()->image('r.png')]);
    $prescription = Prescription::firstOrFail();
    $url = "/api/prescriptions/{$prescription->id}/file";

    $this->actingAs($alice)->withHeaders(spa())->get($url)->assertOk()->assertHeader('Cache-Control', 'no-store, private');
    $this->actingAs(User::factory()->apoteker()->create())->withHeaders(spa())->get($url)->assertOk();
    $this->actingAs(User::factory()->admin()->create())->withHeaders(spa())->get($url)->assertOk();

    $this->actingAs(User::factory()->customer()->create())->withHeaders(spa())->get($url)->assertForbidden();
    $this->actingAs(User::factory()->kurir()->create())->withHeaders(spa())->get($url)->assertForbidden();

    auth()->forgetGuards();
    $this->withHeaders(spa())->get($url)->assertUnauthorized();
});

it('lists only the customer\'s own prescriptions and addresses', function () {
    $alice = User::factory()->customer()->create();
    $bob = User::factory()->customer()->create();
    Prescription::factory()->for($bob)->create();
    \App\Models\Address::factory()->for($bob)->create();

    $this->actingAs($alice)->withHeaders(spa())->getJson('/api/prescriptions')->assertOk()->assertJsonCount(0, 'data');
    $this->actingAs($alice)->withHeaders(spa())->getJson('/api/addresses')->assertOk()->assertJsonCount(0, 'data');

    $bobsAddress = $bob->addresses()->first();
    $this->actingAs($alice)->withHeaders(spa())->deleteJson("/api/addresses/{$bobsAddress->id}")->assertForbidden();
});

it('answers missing records without revealing internal names', function () {
    $this->actingAs(User::factory()->customer()->create())->withHeaders(spa())
        ->getJson('/api/orders/AR-000000-TIDAKADA')
        ->assertNotFound()
        ->assertExactJson(['message' => 'Data tidak ditemukan.']);
});
