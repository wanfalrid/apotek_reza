<?php

namespace App\Models;

use App\Enums\Golongan;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Product extends Model
{
    use HasFactory;

    protected $fillable = [
        'category_id', 'name', 'slug', 'golongan', 'requires_prescription', 'price', 'stock',
        'unit', 'description', 'dosage', 'warnings', 'image_path', 'is_active',
    ];

    protected function casts(): array
    {
        return [
            'golongan' => Golongan::class,
            'requires_prescription' => 'boolean',
            'price' => 'integer',
            'stock' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        // Obat keras always needs a prescription, whatever the form said.
        static::saving(function (Product $product) {
            if ($product->golongan?->requiresPrescription()) {
                $product->requires_prescription = true;
            }
        });
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function cartItems(): HasMany
    {
        return $this->hasMany(CartItem::class);
    }

    public function scopeActive(Builder $q): Builder
    {
        return $q->where('is_active', true)->whereHas('category', fn ($c) => $c->where('is_active', true));
    }

    /**
     * Products allowed on the home page, banners and promotions: never prescription-only drugs.
     */
    public function scopePromotable(Builder $q): Builder
    {
        return $q->active()
            ->where('requires_prescription', false)
            ->where(fn ($w) => $w->whereNull('golongan')->orWhere('golongan', '!=', Golongan::Keras->value));
    }

    public function getRouteKeyName(): string
    {
        return 'slug';
    }
}
