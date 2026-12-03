<?php

namespace App\Events;

use App\Models\Consultation;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;

/** New, taken or closed: refreshes the session page and the pharmacists' queue. */
class ConsultationUpdated implements ShouldBroadcast, ShouldDispatchAfterCommit
{
    use Dispatchable;

    public function __construct(public string $consultationId, public string $status) {}

    public function broadcastOn(): array
    {
        return [new PrivateChannel('consultations.'.$this->consultationId), new PrivateChannel('consultations.queue')];
    }

    public function broadcastAs(): string
    {
        return 'consultation.updated';
    }

    public function broadcastWith(): array
    {
        return ['id' => $this->consultationId, 'status' => $this->status];
    }

    public static function for(Consultation $c): self
    {
        return new self($c->public_id, $c->status->value);
    }
}
