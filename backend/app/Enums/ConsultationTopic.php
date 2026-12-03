<?php

namespace App\Enums;

enum ConsultationTopic: string
{
    case PenggunaanObat = 'penggunaan_obat';
    case Dosis = 'dosis';
    case EfekSamping = 'efek_samping';
    case Interaksi = 'interaksi';
    case Lainnya = 'lainnya';

    public function label(): string
    {
        return match ($this) {
            self::PenggunaanObat => 'Penggunaan obat',
            self::Dosis => 'Dosis',
            self::EfekSamping => 'Efek samping',
            self::Interaksi => 'Interaksi obat',
            self::Lainnya => 'Lainnya',
        };
    }
}
