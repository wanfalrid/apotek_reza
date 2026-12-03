<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Order;
use App\Models\User;

class OrderPolicy
{
    public function view(User $user, Order $order): bool
    {
        return $user->id === $order->user_id
            || $user->hasAppRole(Role::Admin, Role::Apoteker)
            || $this->delivers($user, $order);
    }

    /** The courier assigned to this order (and only while they still have the kurir role). */
    public function delivers(User $user, Order $order): bool
    {
        return $order->courier_id !== null && $order->courier_id === $user->id && $user->hasAppRole(Role::Kurir);
    }

    public function assignCourier(User $user): bool
    {
        return $user->hasAppRole(Role::Admin);
    }

    public function create(User $user): bool
    {
        return $user->hasAppRole(Role::Customer);
    }

    /** Paying and withdrawing are the buyer's own actions. */
    public function pay(User $user, Order $order): bool
    {
        return $user->id === $order->user_id && $user->hasAppRole(Role::Customer);
    }

    public function cancel(User $user, Order $order): bool
    {
        return $this->pay($user, $order);
    }

    /** Prescription review, preparing and handing over orders. */
    public function manage(User $user): bool
    {
        return $user->hasAppRole(Role::Admin, Role::Apoteker);
    }
}
