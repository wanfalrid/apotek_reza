<?php

namespace App\Enums;

enum Fulfillment: string
{
    case Ambil = 'ambil';
    case Antar = 'antar';

    public function label(): string
    {
        return match ($this) {
            self::Ambil => 'Ambil di apotek',
            self::Antar => 'Diantar staf apotek',
        };
    }
}
