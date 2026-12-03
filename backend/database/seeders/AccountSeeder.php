<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

/** One account per role. Emails and passwords come from SEED_* in .env (see README). */
class AccountSeeder extends Seeder
{
    public function run(): void
    {
        $accounts = [
            [Role::Admin, 'Admin Apotek Reza', null],
            [Role::Apoteker, 'Usep Supriatna, S.Farm., Apt.', null],
            [Role::Kurir, 'Kurir Apotek Reza', null],
            [Role::Customer, 'Pelanggan Contoh', '081200000001'],
        ];

        foreach ($accounts as [$role, $name, $phone]) {
            $key = 'SEED_'.strtoupper($role->value);
            $email = env("{$key}_EMAIL");
            $password = env("{$key}_PASSWORD");

            if (! $email || ! $password) {
                throw new RuntimeException("Isi {$key}_EMAIL dan {$key}_PASSWORD di .env sebelum menjalankan seeder.");
            }

            $user = User::updateOrCreate(
                ['email' => strtolower($email)],
                ['name' => $name, 'phone' => $phone, 'password' => $password, 'is_active' => true],
            );
            $user->syncRoles([$role->value]);
        }
    }
}
