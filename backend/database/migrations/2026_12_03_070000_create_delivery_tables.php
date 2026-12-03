<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('courier_id')->nullable()->after('prescription_id')->constrained('users')->nullOnDelete();
            $table->timestamp('delivery_started_at')->nullable()->after('courier_id');
            $table->timestamp('delivered_at')->nullable()->after('delivery_started_at');
            // Optional handover photo, private disk.
            $table->string('proof_photo_path')->nullable()->after('delivered_at');
        });

        // GPS points sent by the courier while an order is "sedang_diantar". Pruned after 30 days.
        Schema::create('courier_locations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('courier_id')->constrained('users')->cascadeOnDelete();
            $table->decimal('latitude', 10, 7);
            $table->decimal('longitude', 10, 7);
            $table->unsignedSmallInteger('accuracy_m')->nullable();
            $table->timestamp('recorded_at')->index();
            $table->index(['order_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('courier_locations');
        Schema::table('orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('courier_id');
            $table->dropColumn(['delivery_started_at', 'delivered_at', 'proof_photo_path']);
        });
    }
};
