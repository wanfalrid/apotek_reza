<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/** A new chat message. Receivers re-fetch it (so "mine" and image URLs are computed for them). */
class ConsultationMessageSent implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(public string $consultationId, public int $messageId) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('consultations.'.$this->consultationId)];
    }

    public function broadcastAs(): string
    {
        return 'message';
    }

    public function broadcastWith(): array
    {
        return ['id' => $this->messageId];
    }
}
