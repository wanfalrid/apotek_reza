<?php

namespace App\Http\Controllers\Api\Shop;

use App\Enums\Fulfillment;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\CheckoutService;
use App\Services\DeliveryCalculator;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class CheckoutController extends Controller
{
    public function __construct(private CheckoutService $checkout) {}

    public function preview(Request $request): JsonResponse
    {
        $data = $request->validate([
            'fulfillment' => ['required', Rule::enum(Fulfillment::class)],
            'address_id' => ['nullable', 'integer'],
        ]);

        $address = isset($data['address_id']) ? $request->user()->addresses()->find($data['address_id']) : null;

        return response()->json(['data' => $this->checkout->preview($request->user(), Fulfillment::from($data['fulfillment']), $address)]);
    }

    public function store(Request $request): JsonResponse
    {
        Gate::authorize('create', Order::class);

        $data = $request->validate([
            'fulfillment' => ['required', Rule::enum(Fulfillment::class)],
            'address_id' => ['nullable', 'integer'],
            'prescription_id' => ['nullable', 'integer'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $order = $this->checkout->placeOrder($request->user(), $data);

        return (new OrderResource($order))->response()->setStatusCode(201);
    }

    /** Distance and fee for a map pin, before the address is saved. */
    public function deliveryQuote(Request $request, DeliveryCalculator $delivery): JsonResponse
    {
        $data = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-11.5,6.5'],
            'longitude' => ['required', 'numeric', 'between:94.5,141.5'],
        ]);

        return response()->json(['data' => $delivery->quote((float) $data['latitude'], (float) $data['longitude'])]);
    }
}
