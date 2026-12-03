<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\StoreSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Validator;

/** "Pengaturan toko": everything the public site and delivery rules read from StoreSettings. */
class SettingsController extends Controller
{
    private const KEYS = [
        'address', 'maps_url', 'latitude', 'longitude', 'delivery_radius_km', 'shipping_flat', 'shipping_per_km',
        'whatsapp', 'sia_number', 'sipa_number', 'pharmacist_name', 'opening_hours', 'low_stock_threshold',
    ];

    public function show(StoreSettings $settings): JsonResponse
    {
        return response()->json(['data' => $this->present($settings->all())]);
    }

    public function update(Request $request, StoreSettings $settings): JsonResponse
    {
        // Indonesian mobile numbers are stored as 62… (wa.me format).
        if ($request->filled('whatsapp')) {
            $wa = preg_replace('/\D/', '', (string) $request->input('whatsapp'));
            $request->merge(['whatsapp' => preg_replace('/^0/', '62', $wa)]);
        }

        $validator = validator($request->all(), [
            'address' => ['required', 'string', 'max:300'],
            'maps_url' => ['nullable', 'url:https', 'max:500'],
            'latitude' => ['required', 'numeric', 'between:-11.5,6.5'],
            'longitude' => ['required', 'numeric', 'between:94.5,141.5'],
            'delivery_radius_km' => ['required', 'numeric', 'min:1', 'max:30'],
            'shipping_flat' => ['required', 'integer', 'min:0', 'max:100000'],
            'shipping_per_km' => ['required', 'integer', 'min:0', 'max:50000'],
            'whatsapp' => ['nullable', 'regex:/^628[0-9]{7,12}$/'],
            'sia_number' => ['nullable', 'string', 'max:100'],
            'sipa_number' => ['nullable', 'string', 'max:100'],
            'pharmacist_name' => ['required', 'string', 'max:120'],
            'low_stock_threshold' => ['required', 'integer', 'min:0', 'max:1000'],
            'opening_hours' => ['required', 'array', 'size:7'],
            'opening_hours.*' => ['nullable', 'array'],
            'opening_hours.*.open' => ['required_with:opening_hours.*', 'date_format:H:i'],
            'opening_hours.*.close' => ['required_with:opening_hours.*', 'date_format:H:i'],
        ], [
            'whatsapp.regex' => 'Gunakan nomor WhatsApp seluler Indonesia, misalnya 0812… atau 62812….',
            'latitude.between' => 'Titik apotek harus berada di Indonesia.',
            'longitude.between' => 'Titik apotek harus berada di Indonesia.',
        ]);

        $validator->after(function (Validator $v) use ($request) {
            foreach ((array) $request->input('opening_hours', []) as $day => $hours) {
                if (is_array($hours) && isset($hours['open'], $hours['close']) && $hours['close'] <= $hours['open']) {
                    $v->errors()->add("opening_hours.$day.close", 'Jam tutup harus setelah jam buka.');
                }
            }
        });

        $data = $validator->validate();

        // Keys 0–6 in order; a closed day is null.
        $hours = [];
        for ($d = 0; $d <= 6; $d++) {
            $h = $data['opening_hours'][$d] ?? null;
            $hours[$d] = $h ? ['open' => $h['open'], 'close' => $h['close']] : null;
        }

        $settings->put([
            'address' => $data['address'],
            'maps_url' => $data['maps_url'] ?? '',
            'latitude' => (float) $data['latitude'],
            'longitude' => (float) $data['longitude'],
            // Saved by an admin, so no longer the built-in estimate.
            'coordinates_confirmed' => true,
            'delivery_radius_km' => (float) $data['delivery_radius_km'],
            'shipping_flat' => (int) $data['shipping_flat'],
            'shipping_per_km' => (int) $data['shipping_per_km'],
            'whatsapp' => $data['whatsapp'] ?? '',
            'sia_number' => $data['sia_number'] ?? '',
            'sipa_number' => $data['sipa_number'] ?? '',
            'pharmacist_name' => $data['pharmacist_name'],
            'low_stock_threshold' => (int) $data['low_stock_threshold'],
            'opening_hours' => $hours,
            'opening_hours_confirmed' => true,
        ]);

        return response()->json(['data' => $this->present($settings->all())]);
    }

    /** @param array<string, mixed> $s */
    private function present(array $s): array
    {
        $out = [];
        foreach (self::KEYS as $key) {
            $out[$key] = $s[$key] ?? null;
        }
        $out['opening_hours'] = array_values(array_map(fn ($h) => $h ?: null, (array) $s['opening_hours']));
        $out['coordinates_confirmed'] = (bool) ($s['coordinates_confirmed'] ?? false);
        $out['opening_hours_confirmed'] = (bool) ($s['opening_hours_confirmed'] ?? false);

        return $out;
    }
}
