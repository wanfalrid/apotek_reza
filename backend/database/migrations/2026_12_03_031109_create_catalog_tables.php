<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            /** Key of the line icon the SPA draws for this category. */
            $table->string('icon', 40)->nullable();
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained()->restrictOnDelete();
            $table->string('name');
            $table->string('slug')->unique();
            /** bebas | bebas_terbatas | keras; null for non-drug products. */
            $table->string('golongan', 20)->nullable()->index();
            $table->boolean('requires_prescription')->default(false)->index();
            /** Rupiah, following HET. */
            $table->unsignedInteger('price');
            $table->unsignedInteger('stock')->default(0);
            $table->string('unit', 30);
            $table->text('description')->nullable();
            $table->text('dosage')->nullable();
            $table->text('warnings')->nullable();
            $table->string('image_path')->nullable();
            $table->boolean('is_active')->default(true)->index();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products');
        Schema::dropIfExists('categories');
    }
};
