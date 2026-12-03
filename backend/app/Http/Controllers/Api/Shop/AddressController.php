<?php

namespace App\Http\Controllers\Api\Shop;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\RegisterRequest;
use App\Http\Resources\AddressResource;
use App\Models\Address;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class AddressController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        return AddressResource::collection($request->user()->addresses()->orderByDesc('is_default')->orderBy('label')->get());
    }

    public function store(Request $request): \Illuminate\Http\JsonResponse
    {
        $data = $this->validated($request);
        $address = DB::transaction(function () use ($request, $data) {
            $user = $request->user();
            $makeDefault = ($data['is_default'] ?? false) || ! $user->addresses()->exists();
            if ($makeDefault) {
                $user->addresses()->update(['is_default' => false]);
            }

            return $user->addresses()->create([...$data, 'is_default' => $makeDefault]);
        });

        return (new AddressResource($address))->response()->setStatusCode(201);
    }

    public function update(Request $request, Address $address): AddressResource
    {
        Gate::authorize('manage', $address);
        $data = $this->validated($request);

        DB::transaction(function () use ($request, $address, $data) {
            if ($data['is_default'] ?? false) {
                $request->user()->addresses()->whereKeyNot($address->id)->update(['is_default' => false]);
            }
            $address->update($data);
        });

        return new AddressResource($address->fresh());
    }

    public function destroy(Address $address): Response
    {
        Gate::authorize('manage', $address);
        $address->delete();

        return response()->noContent();
    }

    /** @return array<string, mixed> */
    private function validated(Request $request): array
    {
        $request->merge(['phone' => preg_replace('/[\s\-().]/', '', (string) $request->input('phone'))]);

        return $request->validate([
            'label' => ['required', 'string', 'max:50'],
            'recipient_name' => ['required', 'string', 'max:100'],
            'phone' => ['required', 'string', 'regex:'.RegisterRequest::PHONE_REGEX],
            'address_line' => ['required', 'string', 'max:500'],
            'notes' => ['nullable', 'string', 'max:255'],
            // Indonesia's bounding box: catches swapped or garbage coordinates.
            'latitude' => ['required', 'numeric', 'between:-11.5,6.5'],
            'longitude' => ['required', 'numeric', 'between:94.5,141.5'],
            'is_default' => ['sometimes', 'boolean'],
        ], [
            'phone.regex' => 'Nomor HP harus nomor seluler Indonesia, contoh 081234567890.',
            'latitude.*' => 'Tandai lokasi alamat di peta.',
            'longitude.*' => 'Tandai lokasi alamat di peta.',
        ]);
    }
}
