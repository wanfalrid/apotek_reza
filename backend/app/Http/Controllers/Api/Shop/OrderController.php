<?php

namespace App\Http\Controllers\Api\Shop;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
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

    public function show(Order $order): OrderResource
    {
        Gate::authorize('view', $order);

        return new OrderResource($order->load(['items', 'histories', 'prescription', 'payments', 'user:id,name,phone', 'courier:id,name']));
    }
}
