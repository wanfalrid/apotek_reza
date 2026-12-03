<?php

namespace App\Http\Resources;

use App\Enums\Role;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\ConsultationMessage */
class ConsultationMessageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $sender = $this->sender;
        $p = $this->product;

        return [
            'id' => $this->id,
            'kind' => $this->kind->value,
            'body' => $this->body,
            'mine' => $sender !== null && $sender->id === $request->user()?->id,
            'sender' => $sender ? [
                'name' => $sender->name,
                'role' => $sender->hasAppRole(Role::Apoteker) ? 'apoteker' : 'customer',
            ] : null,
            'image_url' => $this->image_path ? "/api/consultation-messages/{$this->id}/image" : null,
            'product' => $p ? [
                'name' => $p->name,
                'slug' => $p->slug,
                'price' => $p->price,
                'unit' => $p->unit,
                'golongan' => $p->golongan?->value,
                'requires_prescription' => $p->requires_prescription,
                'is_active' => $p->is_active,
                'image_url' => $p->image_path ? '/storage/'.$p->image_path : null,
            ] : null,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
