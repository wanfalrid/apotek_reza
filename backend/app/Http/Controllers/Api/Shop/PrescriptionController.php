<?php

namespace App\Http\Controllers\Api\Shop;

use App\Enums\PrescriptionStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\PrescriptionResource;
use App\Models\Prescription;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PrescriptionController extends Controller
{
    public const MAX_KB = 8192;

    public function index(Request $request): AnonymousResourceCollection
    {
        return PrescriptionResource::collection($request->user()->prescriptions()->latest()->get());
    }

    public function store(Request $request): \Illuminate\Http\JsonResponse
    {
        Gate::authorize('create', Prescription::class);

        $data = $request->validate([
            // Content-sniffed by Laravel (mimes uses the file's bytes, not its name).
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,heic,pdf', 'max:'.self::MAX_KB],
            'patient_note' => ['nullable', 'string', 'max:500'],
        ], [
            'file.required' => 'Pilih foto atau file PDF resep.',
            'file.mimes' => 'Resep harus berupa foto (JPG, PNG, WEBP, HEIC) atau PDF.',
            'file.max' => 'Ukuran file resep maksimal 8 MB.',
        ]);

        $file = $data['file'];
        $user = $request->user();
        $extension = strtolower($file->guessExtension() ?: $file->getClientOriginalExtension());
        $path = $file->storeAs("prescriptions/{$user->id}", Str::uuid().'.'.$extension, Prescription::DISK);

        $prescription = $user->prescriptions()->create([
            'file_path' => $path,
            'original_name' => Str::limit($file->getClientOriginalName(), 250, ''),
            'mime' => $file->getMimeType(),
            'size' => $file->getSize(),
            'patient_note' => $data['patient_note'] ?? null,
            'status' => PrescriptionStatus::Menunggu,
        ]);

        return (new PrescriptionResource($prescription))->response()->setStatusCode(201);
    }

    public function show(Prescription $prescription): PrescriptionResource
    {
        Gate::authorize('view', $prescription);

        return new PrescriptionResource($prescription);
    }

    /** Streams the file to the patient, pharmacists and admins only. Never cached by proxies. */
    public function file(Prescription $prescription): StreamedResponse
    {
        Gate::authorize('view', $prescription);
        abort_unless(Storage::disk(Prescription::DISK)->exists($prescription->file_path), 404);

        return Storage::disk(Prescription::DISK)->response($prescription->file_path, $prescription->original_name, [
            'Content-Type' => $prescription->mime,
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ], 'inline');
    }
}
