<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('payment_method', 20)->nullable()->after('total');
            $table->string('payment_status', 20)->default('unpaid')->after('payment_method');
            $table->timestamp('paid_at')->nullable()->after('payment_status');
            // Unpaid orders are cancelled after this moment and their stock goes back on the shelf.
            $table->timestamp('payment_due_at')->nullable()->index()->after('paid_at');
        });

        // One row per payment attempt. A Midtrans order id can never be reused, so each retry
        // gets a new reference ({order code}-{attempt}).
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('method', 20);
            $table->string('reference', 40)->nullable()->unique();
            $table->string('status', 20)->index();
            $table->unsignedInteger('amount');
            $table->string('snap_token', 100)->nullable();
            $table->string('redirect_url', 500)->nullable();
            $table->string('provider_status', 30)->nullable();
            $table->string('payment_type', 40)->nullable();
            // Money arrived for an order that was already cancelled or paid another way.
            $table->boolean('needs_refund')->default(false);
            $table->json('payload')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex(['payment_due_at']);
            $table->dropColumn(['payment_method', 'payment_status', 'paid_at', 'payment_due_at']);
        });
    }
};
