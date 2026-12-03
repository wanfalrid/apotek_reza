<?php

/*
| Store defaults. Admins override every key in "Pengaturan toko" (settings table);
| these values are only used until then.
*/
return [
    'name' => 'Apotek Reza',
    'address' => env('STORE_ADDRESS', 'Sindangkasih, Purwakarta, Jawa Barat'),

    /*
    | WAJIB DIGANTI: titik ini hanya perkiraan area Sindangkasih, bukan lokasi apotek.
    | Radius antar 10 km dihitung dari sini, jadi titik yang salah menolak alamat yang
    | sebenarnya terjangkau (atau sebaliknya).
    */
    'latitude' => (float) env('STORE_LATITUDE', -6.5435),
    'longitude' => (float) env('STORE_LONGITUDE', 107.4470),
    'coordinates_confirmed' => (bool) env('STORE_COORDINATES_CONFIRMED', false),

    'delivery_radius_km' => (float) env('STORE_DELIVERY_RADIUS_KM', 10),
    /** Delivery fee = flat + per_km × whole kilometres (rounded up), in rupiah. */
    'shipping_flat' => (int) env('STORE_SHIPPING_FLAT', 5000),
    'shipping_per_km' => (int) env('STORE_SHIPPING_PER_KM', 1500),

    'maps_url' => env('STORE_MAPS_URL', ''),
    'whatsapp' => env('STORE_WHATSAPP', ''),
    'sia_number' => env('STORE_SIA_NUMBER', ''),
    'pharmacist_name' => 'Usep Supriatna, S.Farm., Apt.',
    'sipa_number' => env('STORE_SIPA_NUMBER', ''),

    /** 0 = Minggu … 6 = Sabtu. null = tutup. Placeholder until the admin sets real hours. */
    'opening_hours' => [
        0 => null,
        1 => ['open' => '08:00', 'close' => '21:00'],
        2 => ['open' => '08:00', 'close' => '21:00'],
        3 => ['open' => '08:00', 'close' => '21:00'],
        4 => ['open' => '08:00', 'close' => '21:00'],
        5 => ['open' => '08:00', 'close' => '21:00'],
        6 => ['open' => '08:00', 'close' => '21:00'],
    ],
    'opening_hours_confirmed' => false,

    /** Products at or below this stock show as "stok menipis" in the admin dashboard. */
    'low_stock_threshold' => 10,
];
