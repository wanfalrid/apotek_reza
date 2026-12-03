<?php

namespace App\Models;

use App\Enums\PrescriptionStatus;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Prescription extends Model
{
    use HasFactory;

    public const DISK = 'local';

    protected $fillable = [
        'user_id', 'file_path', 'original_name', 'mime', 'size', 'patient_note', 'status', 'review_note', 'reviewed_by', 'reviewed_at',
    ];

    protected $hidden = ['file_path'];

    protected function casts(): array
    {
        return ['status' => PrescriptionStatus::class, 'reviewed_at' => 'datetime', 'size' => 'integer'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function isApproved(): bool
    {
        return $this->status === PrescriptionStatus::Disetujui;
    }
}
