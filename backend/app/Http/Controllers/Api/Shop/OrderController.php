<?php

namespace App\Http\Controllers\Api\Shop;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Services\PaymentService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class OrderController extends Controller
{
    /** The signed-in customer's own orders only. */
    public function index(Request $request): AnonymousResourceCollection
    {
        $orders = $request->user()->orders()->withCount('items')->latest()->paginate(10);

        return OrderResource::collection($orders);
    }

    public function show(Request $request, Order $order, PaymentService $payments): OrderResource
    {
        Gate::authorize('view', $order);

        // The buyer is looking at an unpaid order: make sure a payment Midtrans already has is not missed.
        if ($request->user()->id === $order->user_id) {
            $order->payments()->where('status', 'pending')->where('method', 'midtrans')->get()
                ->each(fn ($p) => $payments->syncWithGateway($p));
            $order->refresh();
        }

        return new OrderResource($order->load(['items', 'histories', 'prescription', 'payments', 'user:id,name,phone', 'courier:id,name']));
    }
}
