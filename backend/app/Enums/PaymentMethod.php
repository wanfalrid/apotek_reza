<?php

namespace App\Enums;

enum PaymentMethod: string
{
    case Midtrans = 'midtrans';
    case Cod = 'cod';
    case BayarDiApotek = 'bayar_di_apotek';

    public function label(): string
    {
        return match ($this) {
            self::Midtrans => 'Bayar online (Midtrans)',
            self::Cod => 'Bayar tunai ke kurir (COD)',
            self::BayarDiApotek => 'Bayar di apotek saat ambil',
        };
    }

    /** Cash is collected by whoever hands the order over. */
    public function isOffline(): bool
    {
        return $this !== self::Midtrans;
    }

    public function allowedFor(Fulfillment $fulfillment): bool
    {
        return match ($this) {
            self::Midtrans => true,
            self::Cod => $fulfillment === Fulfillment::Antar,
            self::BayarDiApotek => $fulfillment === Fulfillment::Ambil,
        };
    }
}
