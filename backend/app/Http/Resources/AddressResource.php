<?php

namespace App\Http\Resources;

use App\Services\DeliveryCalculator;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Address */
class AddressResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'label' => $this->label,
            'recipient_name' => $this->recipient_name,
            'phone' => $this->phone,
            'address_line' => $this->address_line,
            'notes' => $this->notes,
            'latitude' => $this->latitude,
            'longitude' => $this->longitude,
            'is_default' => $this->is_default,
            // Distance and fee from the pharmacy, so the SPA can show it next to each saved address.
            'delivery' => app(DeliveryCalculator::class)->quote($this->latitude, $this->longitude),
        ];
    }
}
