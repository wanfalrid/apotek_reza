<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use App\Models\Order;

/**
 * Sales = orders that are paid and not cancelled, dated by when the money came in
 * (online: settlement; COD / at the counter: handover).
 */
class SalesReport
{
    public function paidOrders(CarbonImmutable $from, CarbonImmutable $to): Builder
    {
        return Order::query()
            ->where('payment_status', PaymentStatus::Paid->value)
            ->where('status', '!=', OrderStatus::Dibatalkan->value)
            ->whereBetween('paid_at', [$from->startOfDay(), $to->endOfDay()]);
    }

    public function revenue(CarbonImmutable $from, CarbonImmutable $to): int
    {
        return (int) $this->paidOrders($from, $to)->sum('total');
    }

    /** @return array<string, mixed> */
    public function summary(CarbonImmutable $from, CarbonImmutable $to): array
    {
        $orders = $this->paidOrders($from, $to);

        $daily = (clone $orders)
            ->selectRaw('DATE(paid_at) as day, COUNT(*) as orders, SUM(subtotal) as subtotal, SUM(shipping_fee) as shipping, SUM(total) as total')
            ->groupBy('day')->orderBy('day')->get()
            ->keyBy('day');

        // Every day in the range, including days without sales.
        $days = [];
        for ($d = $from; $d->lte($to); $d = $d->addDay()) {
            $row = $daily[$d->toDateString()] ?? null;
            $days[] = [
                'date' => $d->toDateString(),
                'orders' => (int) ($row->orders ?? 0),
                'subtotal' => (int) ($row->subtotal ?? 0),
                'shipping' => (int) ($row->shipping ?? 0),
                'total' => (int) ($row->total ?? 0),
            ];
        }

        $products = DB::table('order_items')
            ->joinSub((clone $orders)->select('id'), 'paid', 'paid.id', '=', 'order_items.order_id')
            ->selectRaw('product_name, unit, SUM(quantity) as quantity, SUM(line_total) as revenue')
            ->groupBy('product_name', 'unit')
            ->orderByDesc('revenue')
            ->limit(20)
            ->get()
            ->map(fn ($r) => ['product_name' => $r->product_name, 'unit' => $r->unit, 'quantity' => (int) $r->quantity, 'revenue' => (int) $r->revenue]);

        $totals = (clone $orders)->selectRaw('COUNT(*) as orders, COALESCE(SUM(subtotal),0) as subtotal, COALESCE(SUM(shipping_fee),0) as shipping, COALESCE(SUM(total),0) as total')->first();

        return [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'totals' => [
                'orders' => (int) $totals->orders,
                'subtotal' => (int) $totals->subtotal,
                'shipping' => (int) $totals->shipping,
                'total' => (int) $totals->total,
                'average' => $totals->orders ? intdiv((int) $totals->total, (int) $totals->orders) : 0,
            ],
            'days' => $days,
            'products' => $products,
        ];
    }
}
