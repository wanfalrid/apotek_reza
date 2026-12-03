<?php

namespace App\Enums;

/** Indonesian drug classes (penandaan obat). Non-drug products have no golongan. */
enum Golongan: string
{
    case Bebas = 'bebas';
    case BebasTerbatas = 'bebas_terbatas';
    case Keras = 'keras';

    public function label(): string
    {
        return match ($this) {
            self::Bebas => 'Obat bebas',
            self::BebasTerbatas => 'Obat bebas terbatas',
            self::Keras => 'Obat keras',
        };
    }

    /** Obat keras is only dispensed with a doctor's prescription. */
    public function requiresPrescription(): bool
    {
        return $this === self::Keras;
    }
}
