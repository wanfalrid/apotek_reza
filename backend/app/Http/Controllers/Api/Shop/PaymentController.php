<?php

namespace App\Http\Controllers\Api\Shop;

use App\Enums\PaymentMethod;
use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\Payment;
use App\Services\OrderWorkflow;
use App\Services\PaymentService;
use App\Services\Payments\PaymentGateway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PaymentController extends Controller
{
    public function __construct(private PaymentService $payments) {}

    /** Start paying with the chosen method. The amount is the order total stored on the server. */
    public function pay(Request $request, Order $order): JsonResponse
    {
        Gate::authorize('pay', $order);
        $data = $request->validate(['method' => ['required', Rule::enum(PaymentMethod::class)]]);

        $payment = $this->payments->start($order, PaymentMethod::from($data['method']));
        $order->refresh()->load(['items', 'histories', 'prescription', 'payments']);

        return response()->json([
            'data' => [
                'mode' => $payment->method->isOffline() ? 'offline' : $this->payments->gatewayMode(),
                'snap_token' => $payment->snap_token,
                'redirect_url' => $payment->redirect_url,
                'payment_id' => $payment->id,
                'order' => new OrderResource($order),
            ] + ($payment->method->isOffline() ? [] : $this->payments->clientConfig()),
        ]);
    }

    public function cancel(Request $request, Order $order, OrderWorkflow $workflow): OrderResource
    {
        Gate::authorize('cancel', $order);
        $data = $request->validate(['reason' => ['nullable', 'string', 'max:300']]);

        if (! $order->canBeCancelledByCustomer()) {
            throw ValidationException::withMessages(['order' => 'Pesanan yang sudah dibayar atau sedang disiapkan tidak bisa dibatalkan dari sini. Hubungi apotek.']);
        }

        $order = $workflow->cancel($order, $request->user(), 'Dibatalkan pembeli.'.(! empty($data['reason']) ? ' Alasan: '.$data['reason'] : ''));

        return new OrderResource($order->load(['items', 'histories', 'prescription', 'payments']));
    }

    /** Local development only: stands in for the Midtrans popup and its notification. */
    public function simulate(Request $request, Payment $payment, PaymentGateway $gateway): OrderResource
    {
        abort_unless($gateway->mode() === 'simulation', 404);
        Gate::authorize('pay', $payment->order);
        $data = $request->validate(['result' => ['required', Rule::in(['success', 'failure'])]]);
        if (! $payment->isOpen()) {
            throw ValidationException::withMessages(['payment' => 'Pembayaran ini sudah ditutup. Mulai pembayaran baru.']);
        }

        $this->payments->applyGatewayStatus(
            $payment,
            $data['result'] === 'success' ? 'settlement' : 'deny',
            null,
            $payment->amount,
            'simulasi',
        );

        return new OrderResource($payment->order->refresh()->load(['items', 'histories', 'prescription', 'payments']));
    }

    /** Midtrans HTTP notification. Configure in the Midtrans dashboard → Settings → Payment. */
    public function notification(Request $request, PaymentGateway $gateway): JsonResponse
    {
        $payload = $request->all();
        if (! $gateway->verifyNotification($payload)) {
            return response()->json(['message' => 'Invalid signature.'], 403);
        }

        $known = $this->payments->handleNotification($payload);

        return response()->json(['message' => $known ? 'OK' : 'Unknown order.'], $known ? 200 : 404);
    }
}
