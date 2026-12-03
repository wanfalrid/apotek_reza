<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\PrescriptionStatus;
use App\Http\Controllers\Controller;
use App\Models\Prescription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Read-only list; reviewing happens on the order (pharmacist panel). */
class PrescriptionController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $f = $request->validate(['status' => ['nullable', Rule::enum(PrescriptionStatus::class)]]);

        $page = Prescription::query()
            ->with(['user:id,name', 'reviewer:id,name', 'orders:id,code,prescription_id'])
            ->when($f['status'] ?? null, fn ($q, $s) => $q->where('status', $s))
            ->latest()
            ->paginate(20);

        return response()->json([
            'data' => $page->getCollection()->map(fn (Prescription $p) => [
                'id' => $p->id,
                'customer' => $p->user?->name,
                'original_name' => $p->original_name,
                'status' => $p->status->value,
                'status_label' => $p->status->label(),
                'review_note' => $p->review_note,
                'reviewer' => $p->reviewer?->name,
                'reviewed_at' => $p->reviewed_at?->toIso8601String(),
                'created_at' => $p->created_at?->toIso8601String(),
                'orders' => $p->orders->pluck('code'),
                'file_url' => "/api/prescriptions/{$p->id}/file",
            ]),
            'meta' => ['current_page' => $page->currentPage(), 'last_page' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }
}
