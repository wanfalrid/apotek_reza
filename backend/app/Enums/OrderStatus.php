<?php

namespace App\Enums;

/**
 * Order lifecycle. Orders containing prescription items start at MenungguVerifikasiResep
 * and only reach MenungguPembayaran once a pharmacist approves the prescription.
 */
enum OrderStatus: string
{
    case MenungguVerifikasiResep = 'menunggu_verifikasi_resep';
    case MenungguPembayaran = 'menunggu_pembayaran';
    case Diproses = 'diproses';
    case SiapDiambil = 'siap_diambil';
    case SiapDiantar = 'siap_diantar';
    case SedangDiantar = 'sedang_diantar';
    case Selesai = 'selesai';
    case Dibatalkan = 'dibatalkan';

    public function label(): string
    {
        return match ($this) {
            self::MenungguVerifikasiResep => 'Menunggu verifikasi resep',
            self::MenungguPembayaran => 'Menunggu pembayaran',
            self::Diproses => 'Diproses',
            self::SiapDiambil => 'Siap diambil',
            self::SiapDiantar => 'Siap diantar',
            self::SedangDiantar => 'Sedang diantar',
            self::Selesai => 'Selesai',
            self::Dibatalkan => 'Dibatalkan',
        };
    }

    /**
     * Forward moves staff make by hand, per fulfillment. Payment, prescription review and
     * cancellation have their own entry points (PaymentService, OrderWorkflow).
     *
     * @return list<self>
     */
    public function nextFor(Fulfillment $fulfillment): array
    {
        return match ($this) {
            self::Diproses => [$fulfillment === Fulfillment::Antar ? self::SiapDiantar : self::SiapDiambil],
            self::SiapDiambil => [self::Selesai],
            self::SiapDiantar => [self::SedangDiantar],
            self::SedangDiantar => [self::Selesai],
            default => [],
        };
    }

    public function isFinal(): bool
    {
        return in_array($this, [self::Selesai, self::Dibatalkan], true);
    }
}
