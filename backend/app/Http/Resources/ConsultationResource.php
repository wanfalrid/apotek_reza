<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Consultation */
class ConsultationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $request->user();

        return [
            'id' => $this->public_id,
            'topic' => $this->topic->value,
            'topic_label' => $this->topic->label(),
            'subject' => $this->subject,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'customer' => $this->whenLoaded('user', fn () => ['name' => $this->user->name]),
            'pharmacist' => $this->whenLoaded('pharmacist', fn () => $this->pharmacist ? ['name' => $this->pharmacist->name] : null),
            'summary' => $this->summary,
            'claimed_at' => $this->claimed_at?->toIso8601String(),
            'closed_at' => $this->closed_at?->toIso8601String(),
            'last_message_at' => $this->last_message_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'can_reply' => $user ? $user->can('reply', $this->resource) : false,
            'can_close' => $user ? $user->can('close', $this->resource) : false,
            'can_claim' => $user ? $user->can('claim', $this->resource) : false,
        ];
    }
}
