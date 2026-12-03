<?php

use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Order;
use App\Services\OrderWorkflow;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

/*
| Orders not paid by their deadline are cancelled and their stock released. An order whose
| online payment is still open (e.g. a bank transfer in progress) waits for that payment to
| settle or expire first.
*/
Artisan::command('orders:expire-unpaid', function (OrderWorkflow $workflow) {
    $count = 0;
    Order::query()
        ->where('status', OrderStatus::MenungguPembayaran->value)
        ->where('payment_status', '!=', PaymentStatus::Paid->value)
        ->where('payment_due_at', '<', now())
        ->whereDoesntHave('payments', fn ($q) => $q->where('status', PaymentStatus::Pending->value)->where('expires_at', '>', now()))
        ->each(function (Order $order) use ($workflow, &$count) {
            try {
                $workflow->cancel($order, null, 'Dibatalkan otomatis karena belum dibayar sampai batas waktu.');
                $count++;
            } catch (\Illuminate\Validation\ValidationException) {
                // Paid or cancelled in the meantime.
            }
        });

    $this->info("{$count} pesanan dibatalkan.");
})->purpose('Cancel orders that were not paid in time and release their stock');

Schedule::command('orders:expire-unpaid')->everyFifteenMinutes()->withoutOverlapping();

// Courier GPS history older than 30 days (CourierLocation::RETENTION_DAYS).
Schedule::command('model:prune', ['--model' => [\App\Models\CourierLocation::class]])->daily();
