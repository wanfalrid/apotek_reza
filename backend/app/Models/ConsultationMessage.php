<?php

namespace App\Models;

use App\Enums\MessageKind;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ConsultationMessage extends Model
{
    public $timestamps = false;

    protected $fillable = ['consultation_id', 'sender_id', 'kind', 'body', 'image_path', 'product_id', 'created_at'];

    protected $hidden = ['image_path'];

    protected function casts(): array
    {
        return ['kind' => MessageKind::class, 'created_at' => 'datetime'];
    }

    public function consultation(): BelongsTo
    {
        return $this->belongsTo(Consultation::class);
    }

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }
}
