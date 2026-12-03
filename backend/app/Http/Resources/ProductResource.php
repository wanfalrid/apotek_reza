<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Product */
class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $detail = $request->routeIs('products.show');

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'category' => new CategoryResource($this->whenLoaded('category')),
            'golongan' => $this->golongan?->value,
            'golongan_label' => $this->golongan?->label(),
            'requires_prescription' => $this->requires_prescription,
            'price' => $this->price,
            'stock' => $this->stock,
            'in_stock' => $this->stock > 0,
            'unit' => $this->unit,
            // Relative: served from the same origin as the SPA (Nginx / Vite proxy → backend/public/storage).
            'image_url' => $this->image_path ? '/storage/'.ltrim($this->image_path, '/') : null,
            'description' => $this->when($detail, $this->description),
            'dosage' => $this->when($detail, $this->dosage),
            'warnings' => $this->when($detail, $this->warnings),
        ];
    }
}
