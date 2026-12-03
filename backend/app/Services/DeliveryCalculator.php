<?php

namespace App\Services;

/** Distance from the pharmacy and the delivery fee. All checks happen on the server. */
class DeliveryCalculator
{
    private const EARTH_RADIUS_KM = 6371.0088;

    public function __construct(private StoreSettings $settings) {}

    /** Great-circle (haversine) distance in kilometres from the pharmacy to the given point. */
    public function distanceKm(float $lat, float $lng): float
    {
        $s = $this->settings->all();

        return self::haversine((float) $s['latitude'], (float) $s['longitude'], $lat, $lng);
    }

    public static function haversine(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 2 * self::EARTH_RADIUS_KM * asin(min(1, sqrt($a)));
    }

    public function radiusKm(): float
    {
        return (float) $this->settings->get('delivery_radius_km');
    }

    public function isWithinRadius(float $distanceKm): bool
    {
        return $distanceKm <= $this->radiusKm();
    }

    public function fee(float $distanceKm): int
    {
        $s = $this->settings->all();

        return (int) $s['shipping_flat'] + (int) ceil($distanceKm) * (int) $s['shipping_per_km'];
    }

    /** @return array{distance_km: float, within_radius: bool, radius_km: float, fee: int|null} */
    public function quote(float $lat, float $lng): array
    {
        $distance = round($this->distanceKm($lat, $lng), 2);
        $within = $this->isWithinRadius($distance);

        return [
            'distance_km' => $distance,
            'within_radius' => $within,
            'radius_km' => $this->radiusKm(),
            'fee' => $within ? $this->fee($distance) : null,
        ];
    }
}
