<?php

namespace App\Enums;

enum ConsultationStatus: string
{
    case Menunggu = 'menunggu';
    case Aktif = 'aktif';
    case Selesai = 'selesai';

    public function label(): string
    {
        return match ($this) {
            self::Menunggu => 'Menunggu apoteker',
            self::Aktif => 'Sedang berlangsung',
            self::Selesai => 'Selesai',
        };
    }
}
