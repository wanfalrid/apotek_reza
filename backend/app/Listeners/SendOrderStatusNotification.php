<?php

namespace App\Listeners;

use App\Events\OrderStatusChanged;
use App\Notifications\OrderStatusUpdated;

class SendOrderStatusNotification
{
    public function handle(OrderStatusChanged $event): void
    {
        $order = $event->order;

        // Nothing to tell the buyer about their own action (cancelling, choosing COD).
        if ($event->actorId !== null && $event->actorId === $order->user_id) {
            return;
        }
        if (! OrderStatusUpdated::message($order) || ! $order->user) {
            return;
        }

        $order->user->notify(new OrderStatusUpdated($order, $event->note));
    }
}
