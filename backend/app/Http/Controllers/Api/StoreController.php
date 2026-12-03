<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\StoreSettings;
use Illuminate\Http\JsonResponse;

/** Public store information for the website (address, map pin, delivery rules, hours, contact). */
class StoreController extends Controller
{
    public function __invoke(StoreSettings $settings): JsonResponse
    {
        $s = $settings->all();

        return response()->json(['data' => [
            'name' => $s['name'],
            'address' => $s['address'],
            'latitude' => (float) $s['latitude'],
            'longitude' => (float) $s['longitude'],
            'delivery_radius_km' => (float) $s['delivery_radius_km'],
            'shipping_flat' => (int) $s['shipping_flat'],
            'shipping_per_km' => (int) $s['shipping_per_km'],
            'maps_url' => ($s['maps_url'] ?? '') ?: null,
            'coordinates_confirmed' => (bool) $s['coordinates_confirmed'],
            'whatsapp' => $s['whatsapp'] ?: null,
            'sia_number' => $s['sia_number'] ?: null,
            'sipa_number' => $s['sipa_number'] ?: null,
            'pharmacist_name' => $s['pharmacist_name'],
            'opening_hours' => array_values(array_map(fn ($h) => $h ?: null, (array) $s['opening_hours'])),
            'opening_hours_confirmed' => (bool) $s['opening_hours_confirmed'],
        ]]);
    }
}
