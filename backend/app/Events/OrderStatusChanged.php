<?php

namespace App\Events;

use App\Models\Order;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/** Fired by Order::transitionTo. Pushed to the order page in real time and turned into notifications. */
class OrderStatusChanged implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(public Order $order, public ?string $note = null, public ?int $actorId = null) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('orders.'.$this->order->code)];
    }

    public function broadcastAs(): string
    {
        return 'order.status';
    }

    public function broadcastWith(): array
    {
        return [
            'code' => $this->order->code,
            'status' => $this->order->status->value,
            'status_label' => $this->order->status->label(),
            'note' => $this->note,
        ];
    }
}
