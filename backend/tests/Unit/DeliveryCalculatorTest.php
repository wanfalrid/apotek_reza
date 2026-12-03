<?php

use App\Services\DeliveryCalculator;

it('computes great-circle distance', function () {
    // One degree of latitude is ~111.2 km anywhere on Earth.
    expect(DeliveryCalculator::haversine(-6.0, 107.0, -7.0, 107.0))->toEqualWithDelta(111.2, 0.2)
        ->and(DeliveryCalculator::haversine(-6.5, 107.4, -6.5, 107.4))->toBe(0.0);
});
