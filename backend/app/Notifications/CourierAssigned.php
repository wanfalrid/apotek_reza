<?php

namespace App\Notifications;

use App\Models\Order;
use App\Notifications\Channels\WhatsAppChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\BroadcastMessage;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class CourierAssigned extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Order $order) {}

    public function via(object $notifiable): array
    {
        return ['database', 'broadcast', 'mail', ...WhatsAppChannel::channels()];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'title' => 'Pesanan baru untuk diantar',
            'body' => "Pesanan {$this->order->code} ke {$this->order->recipient_name} ({$this->order->distance_km} km) ditugaskan kepada Anda.",
            'url' => '/kurir/pesanan/'.$this->order->code,
            'order_code' => $this->order->code,
        ];
    }

    public function toBroadcast(object $notifiable): BroadcastMessage
    {
        return new BroadcastMessage($this->toArray($notifiable));
    }

    public function toMail(object $notifiable): MailMessage
    {
        $d = $this->toArray($notifiable);

        return (new MailMessage)->subject("{$d['title']} · {$this->order->code}")
            ->line($d['body'])
            ->action('Buka panel kurir', rtrim(config('app.frontend_url'), '/').$d['url'])
            ->salutation('Apotek Reza');
    }

    public function toWhatsApp(object $notifiable): string
    {
        $d = $this->toArray($notifiable);

        return "{$d['title']}\n{$d['body']}\n".rtrim(config('app.frontend_url'), '/').$d['url'];
    }
}
