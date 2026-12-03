<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin \App\Models\Prescription */
class PrescriptionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'original_name' => $this->original_name,
            'mime' => $this->mime,
            'size' => $this->size,
            'is_pdf' => $this->mime === 'application/pdf',
            'patient_note' => $this->patient_note,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'review_note' => $this->review_note,
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            // Served through an authorised endpoint; the private disk is never exposed. Relative,
            // so the browser sends it to the same origin as the SPA together with the session cookie.
            'file_url' => "/api/prescriptions/{$this->id}/file",
        ];
    }
}
