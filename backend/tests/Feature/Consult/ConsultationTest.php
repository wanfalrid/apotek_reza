<?php

use App\Enums\ConsultationStatus;
use App\Models\Consultation;
use App\Models\Product;
use App\Models\User;
use App\Notifications\ConsultationNotification;
use App\Services\StoreSettings;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->customer = User::factory()->customer()->create();
    $this->apoteker = User::factory()->apoteker()->create();
    // Open every day 08:00–21:00 WIB unless a test says otherwise.
    app(StoreSettings::class)->put(['opening_hours' => array_fill(0, 7, ['open' => '08:00', 'close' => '21:00'])]);
    $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-02 10:00', 'Asia/Jakarta')); // Rabu, buka
});

function consultAs(User $user)
{
    return test()->actingAs($user)->withHeaders(spa());
}

function openConsult(User $customer, array $extra = [])
{
    return consultAs($customer)->post('/api/consultations', array_merge([
        'topic' => 'dosis', 'subject' => 'Dosis paracetamol anak', 'body' => 'Anak saya 15 kg, berapa ml sirupnya?',
    ], $extra), ['Accept' => 'application/json']);
}

it('lets a customer open a session and notifies pharmacists without the content', function () {
    Notification::fake();
    $id = openConsult($this->customer)->assertCreated()
        ->assertJsonPath('data.status', 'menunggu')
        ->assertJsonPath('data.can_reply', true)
        ->json('data.id');

    Notification::assertSentTo($this->apoteker, ConsultationNotification::class, fn ($n) => $n->event === 'baru');

    // In the queue the pharmacist sees topic and subject, but not the messages until taking it.
    consultAs($this->apoteker)->getJson('/api/apoteker/consultations')->assertOk()
        ->assertJsonPath('data.0.subject', 'Dosis paracetamol anak')
        ->assertJsonPath('data.0.can_claim', true);
    consultAs($this->apoteker)->getJson("/api/consultations/{$id}/messages")->assertForbidden();

    // During opening hours there is no auto-reply.
    consultAs($this->customer)->getJson("/api/consultations/{$id}/messages")->assertOk()->assertJsonCount(1, 'data');
});

it('only lets participants and admins read a session', function () {
    $id = openConsult($this->customer)->json('data.id');
    consultAs($this->apoteker)->postJson("/api/apoteker/consultations/{$id}/claim")->assertOk()->assertJsonPath('data.status', 'aktif');

    consultAs($this->customer)->getJson("/api/consultations/{$id}/messages")->assertOk();
    consultAs($this->apoteker)->getJson("/api/consultations/{$id}/messages")->assertOk();
    consultAs(User::factory()->admin()->create())->getJson("/api/consultations/{$id}/messages")->assertOk();

    foreach ([User::factory()->customer()->create(), User::factory()->apoteker()->create(), User::factory()->kurir()->create()] as $outsider) {
        consultAs($outsider)->getJson("/api/consultations/{$id}")->assertForbidden();
        consultAs($outsider)->getJson("/api/consultations/{$id}/messages")->assertForbidden();
        consultAs($outsider)->postJson("/api/consultations/{$id}/messages", ['body' => 'halo'])->assertForbidden();
    }
    // Admins read, but do not write.
    consultAs(User::factory()->admin()->create())->postJson("/api/consultations/{$id}/messages", ['body' => 'x'])->assertForbidden();
});

it('lets only one pharmacist take a session', function () {
    $id = openConsult($this->customer)->json('data.id');
    $other = User::factory()->apoteker()->create();

    consultAs($this->apoteker)->postJson("/api/apoteker/consultations/{$id}/claim")->assertOk();
    consultAs($other)->postJson("/api/apoteker/consultations/{$id}/claim")->assertForbidden();
    consultAs($other)->postJson("/api/consultations/{$id}/messages", ['body' => 'saya juga'])->assertForbidden();
    consultAs($this->customer)->postJson("/api/apoteker/consultations/{$id}/claim")->assertForbidden();
});

it('runs a full conversation with a product card and a closing summary', function () {
    Notification::fake();
    $id = openConsult($this->customer)->json('data.id');
    consultAs($this->apoteker)->postJson("/api/apoteker/consultations/{$id}/claim")->assertOk();
    Notification::assertSentTo($this->customer, ConsultationNotification::class, fn ($n) => $n->event === 'diambil');

    $product = Product::factory()->create(['name' => 'Paracetamol sirup anak']);
    consultAs($this->apoteker)->postJson("/api/consultations/{$id}/messages", ['body' => 'Untuk 15 kg: 7,5 ml.', 'product_id' => $product->id])
        ->assertCreated()->assertJsonPath('data.kind', 'product')->assertJsonPath('data.product.slug', $product->slug);
    // Customers cannot insert product cards.
    consultAs($this->customer)->postJson("/api/consultations/{$id}/messages", ['product_id' => $product->id])->assertUnprocessable();

    consultAs($this->apoteker)->postJson("/api/consultations/{$id}/close")->assertUnprocessable()->assertJsonValidationErrors('summary');
    consultAs($this->apoteker)->postJson("/api/consultations/{$id}/close", ['summary' => 'Paracetamol sirup 7,5 ml tiap 6 jam bila demam.'])
        ->assertOk()->assertJsonPath('data.status', 'selesai')->assertJsonPath('data.can_reply', false);
    Notification::assertSentTo($this->customer, ConsultationNotification::class, fn ($n) => $n->event === 'ditutup');

    consultAs($this->customer)->postJson("/api/consultations/{$id}/messages", ['body' => 'Terima kasih'])->assertForbidden();

    $after = consultAs($this->customer)->getJson("/api/consultations/{$id}/messages")->json('data');
    expect(collect($after)->pluck('kind')->all())->toBe(['text', 'system', 'product', 'system']);
    // Polling fallback: only messages after a given id.
    consultAs($this->customer)->getJson("/api/consultations/{$id}/messages?after={$after[1]['id']}")->assertJsonCount(2, 'data');
});

it('replies automatically outside opening hours, once per closed period', function () {
    $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-02 22:30', 'Asia/Jakarta'));
    $id = openConsult($this->customer)->json('data.id');

    $messages = consultAs($this->customer)->getJson("/api/consultations/{$id}/messages")->json('data');
    expect($messages)->toHaveCount(2)
        ->and($messages[1]['kind'])->toBe('system')
        ->and($messages[1]['body'])->toContain('Apotek sedang tutup')
        ->and($messages[1]['body'])->toContain('besok pukul 08.00 WIB')
        ->and($messages[1]['body'])->toContain('119');

    consultAs($this->customer)->postJson("/api/consultations/{$id}/messages", ['body' => 'Tambahan: anak juga batuk.'])->assertCreated();
    expect(consultAs($this->customer)->getJson("/api/consultations/{$id}/messages")->json('data'))->toHaveCount(3);
});

it('skips closed days when saying when the pharmacist will answer', function () {
    app(StoreSettings::class)->put(['opening_hours' => [null, ['open' => '08:00', 'close' => '21:00'], ['open' => '08:00', 'close' => '21:00'],
        ['open' => '08:00', 'close' => '21:00'], ['open' => '08:00', 'close' => '21:00'], ['open' => '08:00', 'close' => '21:00'], ['open' => '08:00', 'close' => '15:00']]]);
    $this->travelTo(\Carbon\CarbonImmutable::parse('2026-12-05 16:00', 'Asia/Jakarta')); // Sabtu setelah tutup

    $id = openConsult($this->customer)->json('data.id');
    $body = consultAs($this->customer)->getJson("/api/consultations/{$id}/messages")->json('data.1.body');
    expect($body)->toContain('Senin pukul 08.00 WIB');
});

it('keeps photos private to the session', function () {
    Storage::fake('local');
    $id = openConsult($this->customer, ['body' => null, 'image' => UploadedFile::fake()->image('ruam.jpg')])->assertCreated()->json('data.id');
    $url = consultAs($this->customer)->getJson("/api/consultations/{$id}/messages")->json('data.0.image_url');

    consultAs($this->customer)->get($url)->assertOk();
    consultAs(User::factory()->customer()->create())->get($url)->assertForbidden();
    consultAs($this->apoteker)->get($url)->assertForbidden(); // not taken yet
});

it('limits open sessions and lets the buyer withdraw a waiting one', function () {
    foreach (range(1, 3) as $i) {
        openConsult($this->customer, ['subject' => "Pertanyaan {$i}"])->assertCreated();
    }
    openConsult($this->customer)->assertUnprocessable();

    $id = Consultation::first()->public_id;
    consultAs($this->customer)->postJson("/api/consultations/{$id}/close")->assertOk()->assertJsonPath('data.status', 'selesai');
    openConsult($this->customer)->assertCreated();

    // Once a pharmacist has it, only they close it.
    $taken = openConsult(User::factory()->customer()->create())->json('data.id');
    consultAs($this->apoteker)->postJson("/api/apoteker/consultations/{$taken}/claim");
    consultAs(Consultation::where('public_id', $taken)->first()->user)->postJson("/api/consultations/{$taken}/close")->assertForbidden();
});

it('is not open to staff as customers, and the admin sees all sessions', function () {
    openConsult($this->apoteker)->assertForbidden();
    openConsult($this->customer)->assertCreated();
    consultAs(User::factory()->admin()->create())->getJson('/api/admin/consultations')->assertOk()->assertJsonCount(1, 'data');
    consultAs($this->customer)->getJson('/api/admin/consultations')->assertForbidden();
    expect(Consultation::first()->status)->toBe(ConsultationStatus::Menunggu);
});
