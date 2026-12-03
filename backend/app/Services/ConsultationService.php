<?php

namespace App\Services;

use App\Enums\ConsultationStatus;
use App\Enums\ConsultationTopic;
use App\Enums\MessageKind;
use App\Enums\Role;
use App\Events\ConsultationMessageSent;
use App\Events\ConsultationUpdated;
use App\Models\Consultation;
use App\Models\ConsultationMessage;
use App\Models\User;
use App\Notifications\ConsultationNotification;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ConsultationService
{
    public const MAX_OPEN_PER_CUSTOMER = 3;

    /** Hours between two "we're closed" auto-replies in the same session. */
    private const AUTO_REPLY_GAP_HOURS = 6;

    public function __construct(private BusinessHours $hours) {}

    public function open(User $customer, ConsultationTopic $topic, string $subject, ?string $body, ?UploadedFile $image): Consultation
    {
        $open = $customer->consultations()->where('status', '!=', ConsultationStatus::Selesai->value)->count();
        if ($open >= self::MAX_OPEN_PER_CUSTOMER) {
            throw ValidationException::withMessages([
                'subject' => 'Anda masih punya '.self::MAX_OPEN_PER_CUSTOMER.' konsultasi yang belum selesai. Lanjutkan salah satunya dulu.',
            ]);
        }

        $consultation = DB::transaction(function () use ($customer, $topic, $subject, $body, $image) {
            $c = $customer->consultations()->create([
                'topic' => $topic,
                'subject' => $subject,
                'status' => ConsultationStatus::Menunggu,
                'last_message_at' => now(),
            ]);
            $this->store($c, $customer, $body, $image, null);
            $this->autoReplyIfClosed($c, force: true);

            return $c;
        });

        $pharmacists = User::role(Role::Apoteker->value)->where('is_active', true)->get();
        DB::afterCommit(fn () => Notification::send($pharmacists, new ConsultationNotification($consultation, 'baru')));
        ConsultationUpdated::dispatch($consultation->public_id, $consultation->status->value);

        return $consultation;
    }

    public function post(Consultation $c, User $sender, ?string $body, ?UploadedFile $image, ?int $productId): ConsultationMessage
    {
        if ($productId && ! $sender->hasAppRole(Role::Apoteker)) {
            throw ValidationException::withMessages(['product_id' => 'Hanya apoteker yang dapat menyisipkan produk.']);
        }

        return DB::transaction(function () use ($c, $sender, $body, $image, $productId) {
            $c = Consultation::query()->lockForUpdate()->findOrFail($c->id);
            $message = $this->store($c, $sender, $body, $image, $productId);
            if ($sender->id === $c->user_id) {
                $this->autoReplyIfClosed($c);
            }

            return $message;
        });
    }

    public function claim(Consultation $c, User $pharmacist): Consultation
    {
        $c = DB::transaction(function () use ($c, $pharmacist) {
            $c = Consultation::query()->lockForUpdate()->findOrFail($c->id);
            if ($c->status !== ConsultationStatus::Menunggu) {
                throw ValidationException::withMessages(['consultation' => 'Sesi ini sudah diambil apoteker lain.']);
            }
            $c->update(['status' => ConsultationStatus::Aktif, 'pharmacist_id' => $pharmacist->id, 'claimed_at' => now()]);
            $this->system($c, "{$pharmacist->name} bergabung dan akan menjawab pertanyaan Anda.");

            return $c;
        });

        DB::afterCommit(fn () => $c->user->notify(new ConsultationNotification($c->load('pharmacist'), 'diambil')));
        ConsultationUpdated::dispatch($c->public_id, $c->status->value);

        return $c;
    }

    public function close(Consultation $c, User $by, ?string $summary): Consultation
    {
        $byPharmacist = $by->id !== $c->user_id;
        if ($byPharmacist && blank($summary)) {
            throw ValidationException::withMessages(['summary' => 'Tulis ringkasan singkat untuk pembeli sebelum menutup sesi.']);
        }

        $c = DB::transaction(function () use ($c, $by, $summary, $byPharmacist) {
            $c = Consultation::query()->lockForUpdate()->findOrFail($c->id);
            if ($c->status === ConsultationStatus::Selesai) {
                throw ValidationException::withMessages(['consultation' => 'Sesi ini sudah selesai.']);
            }
            $c->update(['status' => ConsultationStatus::Selesai, 'summary' => $byPharmacist ? $summary : null, 'closed_at' => now()]);
            $this->system($c, $byPharmacist ? "Sesi ditutup oleh {$by->name}." : 'Konsultasi dibatalkan oleh penanya.');

            return $c;
        });

        if ($byPharmacist) {
            DB::afterCommit(fn () => $c->user->notify(new ConsultationNotification($c->load('pharmacist'), 'ditutup')));
        }
        ConsultationUpdated::dispatch($c->public_id, $c->status->value);

        return $c;
    }

    private function store(Consultation $c, User $sender, ?string $body, ?UploadedFile $image, ?int $productId): ConsultationMessage
    {
        $body = $body !== null ? trim($body) : null;
        if (blank($body) && ! $image && ! $productId) {
            throw ValidationException::withMessages(['body' => 'Tulis pesan atau lampirkan foto.']);
        }

        $path = $image?->storeAs("consultations/{$c->id}", Str::uuid().'.'.$image->extension(), Consultation::IMAGE_DISK);
        $kind = $productId ? MessageKind::Product : ($path ? MessageKind::Image : MessageKind::Text);

        $message = $c->messages()->create([
            'sender_id' => $sender->id,
            'kind' => $kind,
            'body' => blank($body) ? null : $body,
            'image_path' => $path,
            'product_id' => $productId,
            'created_at' => now(),
        ]);
        $c->update(['last_message_at' => now()]);
        ConsultationMessageSent::dispatch($c->public_id, $message->id);

        return $message;
    }

    private function system(Consultation $c, string $text): ConsultationMessage
    {
        $message = $c->messages()->create(['sender_id' => null, 'kind' => MessageKind::System, 'body' => $text, 'created_at' => now()]);
        ConsultationMessageSent::dispatch($c->public_id, $message->id);

        return $message;
    }

    /** Outside opening hours the buyer is told when to expect an answer (once per closed period). */
    private function autoReplyIfClosed(Consultation $c, bool $force = false): void
    {
        if ($this->hours->isOpen()) {
            return;
        }
        if (! $force && $c->messages()->where('kind', MessageKind::System->value)->where('body', 'like', 'Apotek sedang tutup%')
            ->where('created_at', '>=', now()->subHours(self::AUTO_REPLY_GAP_HOURS))->exists()) {
            return;
        }

        $next = $this->hours->nextOpening();
        $when = $next ? ' Apoteker akan menjawab '.$this->hours->describe($next).' WIB.' : ' Apoteker akan menjawab pada jam kerja berikutnya.';

        $this->system($c, 'Apotek sedang tutup.'.$when.' Bila keluhan berat atau darurat, segera ke IGD terdekat atau hubungi 119.');
    }
}
