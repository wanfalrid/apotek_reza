<?php

use App\Models\User;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;

describe('register', function () {
    it('creates a customer account and signs it in', function () {
        $response = $this->withHeaders(spa())->postJson('/api/auth/register', ['accept_terms' => true,
            'name' => 'Siti Aminah',
            'email' => 'Siti@Example.com',
            'phone' => '0812-3456-7890',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.role', 'customer')
            ->assertJsonPath('data.home_path', '/akun')
            ->assertJsonPath('data.email', 'siti@example.com')
            ->assertJsonPath('data.phone', '081234567890');

        $this->assertAuthenticated();
        expect(User::firstWhere('email', 'siti@example.com')->hasRole('customer'))->toBeTrue();
    });

    it('ignores any attempt to self-assign a staff role', function () {
        $this->withHeaders(spa())->postJson('/api/auth/register', ['accept_terms' => true,
            'name' => 'Penyusup',
            'email' => 'penyusup@example.com',
            'phone' => '081234567891',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
            'role' => 'admin',
        ])->assertCreated()->assertJsonPath('data.role', 'customer');

        expect(User::firstWhere('email', 'penyusup@example.com')->hasRole('admin'))->toBeFalse();
    });

    it('rejects a non-Indonesian phone number and a duplicate email', function () {
        User::factory()->customer()->create(['email' => 'ada@example.com']);

        $this->withHeaders(spa())->postJson('/api/auth/register', ['accept_terms' => true,
            'name' => 'X',
            'email' => 'ada@example.com',
            'phone' => '12345',
            'password' => 'rahasia123',
            'password_confirmation' => 'rahasia123',
        ])->assertUnprocessable()->assertJsonValidationErrors(['email', 'phone']);
    });
});

describe('login', function () {
    it('returns the user with the panel path for their role', function (string $role, string $path) {
        $user = User::factory()->{$role}()->create(['password' => 'rahasia123']);

        $this->withHeaders(spa())->postJson('/api/auth/login', [
            'email' => $user->email,
            'password' => 'rahasia123',
        ])->assertOk()->assertJsonPath('data.role', $role)->assertJsonPath('data.home_path', $path);

        $this->assertAuthenticatedAs($user);
    })->with([
        ['customer', '/akun'],
        ['apoteker', '/apoteker'],
        ['kurir', '/kurir'],
        ['admin', '/admin'],
    ]);

    it('rejects a wrong password', function () {
        $user = User::factory()->customer()->create(['password' => 'rahasia123']);

        $this->withHeaders(spa())->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'salah'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('email');

        $this->assertGuest();
    });

    it('rejects a deactivated account even with the right password', function () {
        $user = User::factory()->kurir()->inactive()->create(['password' => 'rahasia123']);

        $this->withHeaders(spa())->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'rahasia123'])
            ->assertUnprocessable();

        $this->assertGuest();
    });

    it('locks an account out after five failed attempts', function () {
        $user = User::factory()->customer()->create(['password' => 'rahasia123']);

        foreach (range(1, 5) as $_) {
            $this->withHeaders(spa())->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'salah'])
                ->assertUnprocessable();
        }

        // Even the correct password is refused while locked.
        $this->withHeaders(spa())->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'rahasia123'])
            ->assertTooManyRequests();

        $this->assertGuest();
    });
});

describe('session', function () {
    it('returns 401 for guests on /me', function () {
        $this->withHeaders(spa())->getJson('/api/auth/me')->assertUnauthorized();
    });

    it('logs out', function () {
        $user = User::factory()->customer()->create();

        $this->actingAs($user)->withHeaders(spa())->getJson('/api/auth/me')->assertOk()->assertJsonPath('data.id', $user->id);
        $this->actingAs($user)->withHeaders(spa())->postJson('/api/auth/logout')->assertNoContent();
        $this->assertGuest('web');
    });
});

describe('password reset', function () {
    it('emails a link that opens the SPA, without revealing unknown addresses', function () {
        Notification::fake();
        $user = User::factory()->customer()->create();

        $known = $this->withHeaders(spa())->postJson('/api/auth/forgot-password', ['email' => $user->email])->assertOk();
        $unknown = $this->withHeaders(spa())->postJson('/api/auth/forgot-password', ['email' => 'tidakada@example.com'])->assertOk();

        expect($known->json('message'))->toBe($unknown->json('message'));

        Notification::assertSentTo($user, ResetPasswordNotification::class, function ($notification) use ($user) {
            return str_starts_with($notification->resetUrl($user), 'http://localhost:5173/reset-password?token=');
        });
    });

    it('sets a new password with a valid token', function () {
        $user = User::factory()->customer()->create();
        $token = Password::createToken($user);

        $this->withHeaders(spa())->postJson('/api/auth/reset-password', [
            'token' => $token,
            'email' => $user->email,
            'password' => 'passwordbaru1',
            'password_confirmation' => 'passwordbaru1',
        ])->assertOk();

        $this->withHeaders(spa())->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'passwordbaru1'])
            ->assertOk();
    });

    it('rejects an invalid token', function () {
        $user = User::factory()->customer()->create();

        $this->withHeaders(spa())->postJson('/api/auth/reset-password', [
            'token' => 'palsu',
            'email' => $user->email,
            'password' => 'passwordbaru1',
            'password_confirmation' => 'passwordbaru1',
        ])->assertUnprocessable();
    });
});

it('lets users edit their name and phone, but not email or role', function () {
    $user = User::factory()->customer()->create(['email' => 'tetap@example.com']);

    $this->actingAs($user)->withHeaders(spa())->patchJson('/api/auth/me', [
        'name' => 'Nama Baru', 'phone' => '0812-3456-7890', 'email' => 'lain@example.com', 'role' => 'admin',
    ])->assertOk()->assertJsonPath('data.name', 'Nama Baru')->assertJsonPath('data.phone', '081234567890');

    expect($user->fresh()->email)->toBe('tetap@example.com')
        ->and($user->fresh()->hasRole('admin'))->toBeFalse();

    $this->actingAs($user)->withHeaders(spa())->patchJson('/api/auth/me', ['phone' => '12345'])->assertUnprocessable();
});

it('requires agreeing to the terms and records when', function () {
    $payload = ['name' => 'Budi', 'email' => 'budi@example.com', 'phone' => '081234567890', 'password' => 'rahasia123', 'password_confirmation' => 'rahasia123'];

    $this->withHeaders(spa())->postJson('/api/auth/register', $payload)->assertUnprocessable()->assertJsonValidationErrors('accept_terms');
    $this->withHeaders(spa())->postJson('/api/auth/register', $payload + ['accept_terms' => true])->assertCreated();

    expect(User::where('email', 'budi@example.com')->first()->terms_accepted_at)->not->toBeNull();
});

it('explains rate limits in Indonesian', function () {
    foreach (range(1, 21) as $i) {
        $res = $this->withHeaders(spa())->postJson('/api/auth/login', ['email' => "x{$i}@example.com", 'password' => 'salah']);
    }
    $res->assertStatus(429)->assertHeader('Retry-After');
    expect($res->json('message'))->toStartWith('Terlalu banyak percobaan. Coba lagi dalam ');
});
