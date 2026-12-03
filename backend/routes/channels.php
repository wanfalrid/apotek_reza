<?php

use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

/* Notifications for one user. */
Broadcast::channel('App.Models.User.{id}', function (User $user, $id) {
    return (string) $user->id === (string) $id;
});

/* Status changes and courier position for one order: buyer, assigned courier, apoteker, admin. */
Broadcast::channel('orders.{code}', function (User $user, string $code) {
    $order = Order::where('code', $code)->first();

    return $order !== null && $user->can('view', $order);
});

/* One consultation: its two participants and admins. */
Broadcast::channel('consultations.{publicId}', function (User $user, string $publicId) {
    $c = \App\Models\Consultation::where('public_id', $publicId)->first();

    return $c !== null && $user->can('view', $c);
});

/* The waiting queue (no message content is sent here): pharmacists and admins. */
Broadcast::channel('consultations.queue', function (User $user) {
    return $user->hasAppRole(\App\Enums\Role::Apoteker, \App\Enums\Role::Admin);
});
