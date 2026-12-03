<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;

it('seeds one account per role from the SEED_* variables', function () {
    $this->seed(DatabaseSeeder::class);

    foreach (['admin', 'apoteker', 'kurir', 'customer'] as $role) {
        expect(User::role($role)->count())->toBe(1);
    }
});
