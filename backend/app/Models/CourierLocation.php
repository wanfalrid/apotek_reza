<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CourierLocation extends Model
{
    use MassPrunable;

    /** Location history is kept for 30 days, then deleted by `model:prune` (scheduled daily). */
    public const RETENTION_DAYS = 30;

    public $timestamps = false;

    protected $fillable = ['order_id', 'courier_id', 'latitude', 'longitude', 'accuracy_m', 'recorded_at'];

    protected function casts(): array
    {
        return ['latitude' => 'float', 'longitude' => 'float', 'accuracy_m' => 'integer', 'recorded_at' => 'datetime'];
    }

    public function prunable(): Builder
    {
        return static::where('recorded_at', '<', now()->subDays(self::RETENTION_DAYS));
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
