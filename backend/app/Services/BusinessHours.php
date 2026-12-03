<?php

namespace App\Services;

use Carbon\CarbonImmutable;

/**
 * Opening hours from "Pengaturan toko", evaluated in the pharmacy's local time (WIB),
 * whatever the server's timezone is.
 */
class BusinessHours
{
    public const TIMEZONE = 'Asia/Jakarta';

    private const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

    public function __construct(private StoreSettings $settings) {}

    public function isOpen(?CarbonImmutable $at = null): bool
    {
        $now = ($at ?? CarbonImmutable::now())->setTimezone(self::TIMEZONE);
        $hours = $this->hoursFor($now->dayOfWeek);

        return $hours !== null && $now->format('H:i') >= $hours['open'] && $now->format('H:i') < $hours['close'];
    }

    /** The next moment the pharmacy opens (today later, or a following day). Null if it never opens. */
    public function nextOpening(?CarbonImmutable $at = null): ?CarbonImmutable
    {
        $now = ($at ?? CarbonImmutable::now())->setTimezone(self::TIMEZONE);
        for ($i = 0; $i <= 7; $i++) {
            $day = $now->addDays($i);
            $hours = $this->hoursFor($day->dayOfWeek);
            if (! $hours) {
                continue;
            }
            [$h, $m] = array_map('intval', explode(':', $hours['open']));
            $open = $day->setTime($h, $m);
            if ($open->greaterThan($now)) {
                return $open;
            }
        }

        return null;
    }

    /** "Senin pukul 08.00", "hari ini pukul 08.00", "besok pukul 08.00". */
    public function describe(CarbonImmutable $moment, ?CarbonImmutable $from = null): string
    {
        $from = ($from ?? CarbonImmutable::now())->setTimezone(self::TIMEZONE);
        $moment = $moment->setTimezone(self::TIMEZONE);
        $day = match (true) {
            $moment->isSameDay($from) => 'hari ini',
            $moment->isSameDay($from->addDay()) => 'besok',
            default => self::DAYS[$moment->dayOfWeek],
        };

        return "{$day} pukul ".$moment->format('H.i');
    }

    /** @return array{open: string, close: string}|null */
    private function hoursFor(int $dayOfWeek): ?array
    {
        $all = array_values((array) $this->settings->get('opening_hours', []));

        return $all[$dayOfWeek] ?? null ?: null;
    }
}
