<?php

namespace App\Enums;

enum Role: string
{
    case Customer = 'customer';
    case Apoteker = 'apoteker';
    case Kurir = 'kurir';
    case Admin = 'admin';

    /** Where the SPA sends this role after logging in. */
    public function homePath(): string
    {
        return match ($this) {
            self::Customer => '/akun',
            self::Apoteker => '/apoteker',
            self::Kurir => '/kurir',
            self::Admin => '/admin',
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Customer => 'Pelanggan',
            self::Apoteker => 'Apoteker',
            self::Kurir => 'Kurir',
            self::Admin => 'Admin',
        };
    }

    /** @return list<string> */
    public static function values(): array
    {
        return array_map(fn (self $r) => $r->value, self::cases());
    }
}
