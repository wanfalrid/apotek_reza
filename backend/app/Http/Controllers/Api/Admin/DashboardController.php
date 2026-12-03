<?php

namespace App\Http\Controllers\Api\Admin;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Product;
use App\Services\SalesReport;
use App\Services\StoreSettings;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;

/** Live numbers only: everything here is counted from the database at request time. */
class DashboardController extends Controller
{
    public function __invoke(SalesReport $report, StoreSettings $settings): JsonResponse
    {
        $today = CarbonImmutable::today();
        $threshold = (int) $settings->get('low_stock_threshold', 10);

        $byStatus = Order::query()->selectRaw('status, COUNT(*) as n')->groupBy('status')->pluck('n', 'status');

        $lowStock = Product::query()
            ->where('is_active', true)
            ->where('stock', '<=', $threshold)
            ->orderBy('stock')->orderBy('name')
            ->limit(10)
            ->get(['id', 'name', 'stock', 'unit']);

        return response()->json(['data' => [
            'revenue_today' => $report->revenue($today, $today),
            'revenue_month' => $report->revenue($today->startOfMonth(), $today),
            'orders_today' => Order::whereDate('created_at', $today)->count(),
            'orders_by_status' => collect(OrderStatus::cases())->map(fn (OrderStatus $s) => [
                'status' => $s->value,
                'label' => $s->label(),
                'count' => (int) ($byStatus[$s->value] ?? 0),
            ]),
            'prescriptions_waiting' => (int) ($byStatus[OrderStatus::MenungguVerifikasiResep->value] ?? 0),
            'consultations_waiting' => \App\Models\Consultation::where('status', \App\Enums\ConsultationStatus::Menunggu->value)->count(),
            'refunds_needed' => Payment::where('needs_refund', true)->count(),
            'low_stock_threshold' => $threshold,
            'low_stock' => $lowStock,
            'low_stock_count' => Product::where('is_active', true)->where('stock', '<=', $threshold)->count(),
        ]]);
    }
}
