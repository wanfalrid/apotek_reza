<?php

namespace App\Notifications;

use App\Models\Consultation;
use App\Notifications\Channels\WhatsAppChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\BroadcastMessage;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** One class for the consultation events people are told about. */
class ConsultationNotification extends Notification implements ShouldQueue
{
    use Queueable;

    /** @param 'baru'|'diambil'|'ditutup' $event */
    public function __construct(public Consultation $consultation, public string $event) {}

    public function via(object $notifiable): array
    {
        // Pharmacists get new-session alerts in the panel only; buyers also by email.
        return $this->event === 'baru'
            ? ['database', 'broadcast']
            : ['database', 'broadcast', 'mail', ...WhatsAppChannel::channels()];
    }

    public function toArray(object $notifiable): array
    {
        $c = $this->consultation;
        $pharmacist = $c->pharmacist?->name ?? 'Apoteker';

        [$title, $body, $url] = match ($this->event) {
            'baru' => ['Konsultasi baru', "{$c->topic->label()}: {$c->subject}", '/apoteker/konsultasi'],
            'diambil' => ['Apoteker menjawab konsultasi Anda', "{$pharmacist} bergabung di konsultasi \"{$c->subject}\".", "/konsultasi/{$c->public_id}"],
            'ditutup' => ['Konsultasi selesai', "Ringkasan dari {$pharmacist} tersedia di halaman konsultasi.", "/konsultasi/{$c->public_id}"],
        };

        return ['title' => $title, 'body' => $body, 'url' => $url, 'consultation_id' => $c->public_id];
    }

    public function toBroadcast(object $notifiable): BroadcastMessage
    {
        return new BroadcastMessage($this->toArray($notifiable));
    }

    public function toMail(object $notifiable): MailMessage
    {
        $d = $this->toArray($notifiable);
        $mail = (new MailMessage)->subject($d['title'])->greeting("Halo, {$notifiable->name}")->line($d['body']);
        if ($this->event === 'ditutup' && $this->consultation->summary) {
            $mail->line('Ringkasan: '.$this->consultation->summary);
        }

        return $mail->action('Buka konsultasi', rtrim(config('app.frontend_url'), '/').$d['url'])
            ->line('Konsultasi apoteker bukan pengganti pemeriksaan dokter. Dalam keadaan darurat, segera ke IGD terdekat atau hubungi 119.')
            ->salutation('Apotek Reza');
    }

    public function toWhatsApp(object $notifiable): string
    {
        $d = $this->toArray($notifiable);

        return "{$d['title']}\n{$d['body']}\n".rtrim(config('app.frontend_url'), '/').$d['url'];
    }
}
