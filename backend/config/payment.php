<?php

return [

    /*
    | Midtrans Snap. Sandbox keys come from dashboard.sandbox.midtrans.com → Settings → Access Keys.
    | Notification URL to set there: {APP_URL}/api/payments/midtrans/notification
    */
    'midtrans' => [
        // Settings > Access Keys > Server Keys (shown once when created; needs "Snap Checkout: Write").
        'server_key' => env('MIDTRANS_SERVER_KEY'),
        // Settings > Access Keys > Signature Secret Key: verifies notification signatures (since 28 Oct 2026).
        // Empty = fall back to the Server Key (accounts created before the change, where both are equal).
        'signature_key' => env('MIDTRANS_SIGNATURE_KEY'),
        // While rotating the Signature Secret Key, put the old value here so in-flight notifications still verify.
        'signature_key_previous' => env('MIDTRANS_SIGNATURE_KEY_PREVIOUS'),
        'client_key' => env('MIDTRANS_CLIENT_KEY'),
        'is_production' => (bool) env('MIDTRANS_IS_PRODUCTION', false),
    ],

    /*
    | Without a server key, outside production, online payment runs in simulation mode: the order
    | page shows "succeed / fail" buttons that drive the same code path as a real notification.
    */
    'simulation' => env('PAYMENT_SIMULATION'),

    // How long a customer has to pay once an order is payable.
    'due_hours' => (int) env('PAYMENT_DUE_HOURS', 24),

];
