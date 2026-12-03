<?php

namespace App\Models;

use App\Enums\ConsultationStatus;
use App\Enums\ConsultationTopic;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Consultation extends Model
{
    use HasFactory, HasUlids;

    public const IMAGE_DISK = 'local';

    protected $fillable = [
        'user_id', 'pharmacist_id', 'topic', 'subject', 'status', 'summary', 'claimed_at', 'closed_at', 'last_message_at',
    ];

    protected function casts(): array
    {
        return [
            'topic' => ConsultationTopic::class,
            'status' => ConsultationStatus::class,
            'claimed_at' => 'datetime',
            'closed_at' => 'datetime',
            'last_message_at' => 'datetime',
        ];
    }

    /** HasUlids fills public_id only; the primary key stays an integer. */
    public function uniqueIds(): array
    {
        return ['public_id'];
    }

    public function getRouteKeyName(): string
    {
        return 'public_id';
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function pharmacist(): BelongsTo
    {
        return $this->belongsTo(User::class, 'pharmacist_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(ConsultationMessage::class)->orderBy('id');
    }

    public function isParticipant(User $user): bool
    {
        return $user->id === $this->user_id || ($this->pharmacist_id !== null && $user->id === $this->pharmacist_id);
    }
}
