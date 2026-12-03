<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\OrderStatus;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\User;
use App\Services\DeliveryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CourierController extends Controller
{
    /** Active couriers with how many deliveries they currently hold. */
    public function index(): JsonResponse
    {
        $couriers = User::role(Role::Kurir->value)->where('is_active', true)->orderBy('name')
            ->withCount(['deliveries as active_deliveries' => fn ($q) => $q->whereIn('status', [
                OrderStatus::Diproses->value, OrderStatus::SiapDiantar->value, OrderStatus::SedangDiantar->value,
            ])])
            ->get(['id', 'name', 'phone']);

        return response()->json(['data' => $couriers->map(fn (User $u) => [
            'id' => $u->id, 'name' => $u->name, 'phone' => $u->phone, 'active_deliveries' => $u->active_deliveries,
        ])]);
    }

    public function assign(Request $request, Order $order, DeliveryService $delivery): OrderResource
    {
        $data = $request->validate(['courier_id' => ['required', 'integer', 'exists:users,id']]);

        $order = $delivery->assign($order, User::findOrFail($data['courier_id']));

        return new OrderResource($order->load(['items', 'histories', 'prescription', 'payments', 'user:id,name,phone', 'courier:id,name']));
    }
}
