<?php

use App\Models\User;

it('rejects guests with 401', function () {
    $this->withHeaders(spa())->getJson('/api/admin/users')->assertUnauthorized();
});

it('rejects every non-admin role with 403', function (string $role) {
    $user = User::factory()->{$role}()->create();

    $this->actingAs($user)->withHeaders(spa())->getJson('/api/admin/users')->assertForbidden();
    $this->actingAs($user)->withHeaders(spa())->postJson('/api/admin/users', [
        'name' => 'Staf Baru',
        'email' => 'staf@example.com',
        'password' => 'rahasia123',
        'role' => 'kurir',
    ])->assertForbidden();

    expect(User::where('email', 'staf@example.com')->exists())->toBeFalse();
})->with(['customer', 'apoteker', 'kurir']);

it('lets an admin create a staff account with a role', function () {
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)->withHeaders(spa())->postJson('/api/admin/users', [
        'name' => 'Kurir Dua',
        'email' => 'kurir2@example.com',
        'phone' => '081311112222',
        'password' => 'rahasia123',
        'role' => 'kurir',
    ])->assertCreated()->assertJsonPath('data.role', 'kurir');

    // A fresh visitor (no admin session) can now sign in with the new staff account.
    auth()->forgetGuards();
    $this->withHeaders(spa())->postJson('/api/auth/login', ['email' => 'kurir2@example.com', 'password' => 'rahasia123'])
        ->assertOk()->assertJsonPath('data.home_path', '/kurir');
});

it('lists users filtered by role', function () {
    $admin = User::factory()->admin()->create();
    User::factory()->count(2)->kurir()->create();
    User::factory()->count(3)->customer()->create();

    $this->actingAs($admin)->withHeaders(spa())->getJson('/api/admin/users?role=kurir')
        ->assertOk()->assertJsonCount(2, 'data');
});

it('lets an admin change another user role and deactivate them', function () {
    $admin = User::factory()->admin()->create();
    $user = User::factory()->customer()->create();

    $this->actingAs($admin)->withHeaders(spa())->patchJson("/api/admin/users/{$user->id}", [
        'role' => 'apoteker',
        'is_active' => false,
    ])->assertOk()->assertJsonPath('data.role', 'apoteker')->assertJsonPath('data.is_active', false);

    expect($user->fresh()->getRoleNames()->all())->toBe(['apoteker']);
});

it('does not let an admin demote or deactivate themselves', function () {
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)->withHeaders(spa())->patchJson("/api/admin/users/{$admin->id}", ['role' => 'customer'])
        ->assertForbidden();
    $this->actingAs($admin)->withHeaders(spa())->patchJson("/api/admin/users/{$admin->id}", ['is_active' => false])
        ->assertForbidden();

    expect($admin->fresh()->hasRole('admin'))->toBeTrue();
    expect($admin->fresh()->is_active)->toBeTrue();
});
