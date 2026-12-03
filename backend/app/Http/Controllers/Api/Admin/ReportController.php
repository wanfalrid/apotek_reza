<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\SalesReport;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    public function __construct(private SalesReport $report) {}

    public function sales(Request $request): JsonResponse
    {
        [$from, $to] = $this->period($request);

        return response()->json(['data' => $this->report->summary($from, $to)]);
    }

    /**
     * One row per paid order. Semicolon-separated with a UTF-8 BOM so it opens in
     * Excel with Indonesian regional settings (where the list separator is ";").
     */
    public function salesCsv(Request $request): StreamedResponse
    {
        [$from, $to] = $this->period($request);
        $query = $this->report->paidOrders($from, $to)->with(['user:id,name', 'items'])->orderBy('paid_at');
        $name = "penjualan-apotek-reza-{$from->toDateString()}-sd-{$to->toDateString()}.csv";

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Kode pesanan', 'Tanggal bayar', 'Pembeli', 'Penerimaan', 'Cara bayar', 'Jumlah barang', 'Subtotal', 'Ongkir', 'Total', 'Status'], ';', '"', '');
            $query->chunk(200, function ($orders) use ($out) {
                foreach ($orders as $o) {
                    /** @var Order $o */
                    fputcsv($out, [
                        $o->code,
                        $o->paid_at?->timezone(config('app.timezone'))->format('Y-m-d H:i'),
                        $this->safe($o->user?->name ?? ''),
                        $o->fulfillment->label(),
                        $o->payment_method?->label() ?? '',
                        $o->items->sum('quantity'),
                        $o->subtotal,
                        $o->shipping_fee,
                        $o->total,
                        $o->status->label(),
                    ], ';', '"', '');
                }
            });
            fclose($out);
        }, $name, ['Content-Type' => 'text/csv; charset=UTF-8', 'Cache-Control' => 'no-store']);
    }

    /** Customer-entered text must not run as a spreadsheet formula. */
    private function safe(string $value): string
    {
        return preg_match('/^[=+\-@\t\r]/', $value) ? "'".$value : $value;
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} */
    private function period(Request $request): array
    {
        $data = $request->validate([
            'from' => ['required', 'date_format:Y-m-d'],
            'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from'],
        ], ['to.after_or_equal' => 'Tanggal akhir harus sama atau setelah tanggal awal.']);

        $from = CarbonImmutable::parse($data['from']);
        $to = CarbonImmutable::parse($data['to']);
        if ($from->diffInDays($to) > 366) {
            abort(422, 'Periode laporan maksimal satu tahun.');
        }

        return [$from, $to];
    }
}
