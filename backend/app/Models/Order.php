<?php

namespace App\Models;

use App\Enums\Fulfillment;
use App\Events\OrderStatusChanged;
use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Str;

class Order extends Model
{
    use HasFactory;

    protected $fillable = [
        'code', 'user_id', 'status', 'fulfillment', 'recipient_name', 'recipient_phone', 'address_line', 'address_notes',
        'latitude', 'longitude', 'distance_km', 'subtotal', 'shipping_fee', 'total', 'requires_prescription',
        'prescription_id', 'notes', 'payment_method', 'payment_status', 'paid_at', 'payment_due_at',
        'courier_id', 'delivery_started_at', 'delivered_at', 'proof_photo_path',
    ];

    protected $hidden = ['proof_photo_path'];

    protected function casts(): array
    {
        return [
            'status' => OrderStatus::class,
            'fulfillment' => Fulfillment::class,
            'latitude' => 'float',
            'longitude' => 'float',
            'distance_km' => 'float',
            'subtotal' => 'integer',
            'shipping_fee' => 'integer',
            'total' => 'integer',
            'requires_prescription' => 'boolean',
            'payment_method' => PaymentMethod::class,
            'payment_status' => PaymentStatus::class,
            'paid_at' => 'datetime',
            'payment_due_at' => 'datetime',
            'delivery_started_at' => 'datetime',
            'delivered_at' => 'datetime',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'code';
    }

    /** Short, unambiguous, unguessable: AR-261203-7KQ2XM (no 0/O/1/I). */
    public static function newCode(): string
    {
        do {
            $suffix = collect(str_split(strtoupper(Str::random(12))))
                ->reject(fn ($c) => in_array($c, ['0', 'O', '1', 'I', 'L'], true))
                ->take(6)->implode('');
            $code = 'AR-'.now()->format('ymd').'-'.$suffix;
        } while (strlen($suffix) < 6 || static::where('code', $code)->exists());

        return $code;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function histories(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderBy('created_at')->orderBy('id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class)->orderBy('id');
    }

    public function courier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'courier_id');
    }

    public function locations(): HasMany
    {
        return $this->hasMany(CourierLocation::class);
    }

    public function latestLocation(): HasOne
    {
        return $this->hasOne(CourierLocation::class)->latestOfMany();
    }

    public function prescription(): BelongsTo
    {
        return $this->belongsTo(Prescription::class);
    }

    /** Record a status change with who made it and why. */
    public function transitionTo(OrderStatus $status, ?User $actor = null, ?string $note = null): void
    {
        $this->status = $status;
        if ($status === OrderStatus::MenungguPembayaran && ! $this->payment_due_at) {
            $this->payment_due_at = now()->addHours(config('payment.due_hours'));
        }
        $this->save();
        $this->histories()->create([
            'status' => $status->value,
            'actor_id' => $actor?->id,
            'note' => $note,
            'created_at' => now(),
        ]);

        // Dispatched after the surrounding transaction commits (see the event class).
        OrderStatusChanged::dispatch($this, $note, $actor?->id);
    }

    /**
     * Payment is only possible once there is nothing left to verify: prescription orders
     * need an approved prescription first.
     */
    public function canBePaid(): bool
    {
        if ($this->status !== OrderStatus::MenungguPembayaran) {
            return false;
        }

        if ($this->payment_status === PaymentStatus::Paid) {
            return false;
        }

        return ! $this->requires_prescription || (bool) $this->prescription?->isApproved();
    }

    /** Customers may withdraw an order until it is paid for or being prepared. */
    public function canBeCancelledByCustomer(): bool
    {
        return in_array($this->status, [OrderStatus::MenungguVerifikasiResep, OrderStatus::MenungguPembayaran], true)
            && $this->payment_status !== PaymentStatus::Paid;
    }
}
