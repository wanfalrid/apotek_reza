<?php

namespace App\Models;

use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Payment extends Model
{
    protected $fillable = [
        'order_id', 'method', 'reference', 'status', 'amount', 'snap_token', 'redirect_url',
        'provider_status', 'payment_type', 'needs_refund', 'payload', 'paid_at', 'expires_at',
    ];

    protected $hidden = ['payload'];

    protected function casts(): array
    {
        return [
            'method' => PaymentMethod::class,
            'status' => PaymentStatus::class,
            'amount' => 'integer',
            'needs_refund' => 'boolean',
            'payload' => 'array',
            'paid_at' => 'datetime',
            'expires_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function isOpen(): bool
    {
        return $this->status === PaymentStatus::Pending && (! $this->expires_at || $this->expires_at->isFuture());
    }
}
