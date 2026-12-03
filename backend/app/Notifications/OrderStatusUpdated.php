<?php

namespace App\Notifications;

use App\Enums\Fulfillment;
use App\Enums\OrderStatus;
use App\Models\Order;
use App\Notifications\Channels\WhatsAppChannel;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\BroadcastMessage;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/** Tells the buyer their order moved on: in the web app (bell), by email, and WhatsApp when enabled. */
class OrderStatusUpdated extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public Order $order, public ?string $note = null) {}

    /** Statuses worth telling the buyer about, and how. */
    public static function message(Order $order): ?array
    {
        $code = $order->code;

        return match ($order->status) {
            OrderStatus::MenungguPembayaran => $order->requires_prescription
                ? ['Resep disetujui', "Resep untuk pesanan {$code} disetujui apoteker. Silakan pilih cara bayar."]
                : null,
            OrderStatus::Diproses => ['Pesanan diproses', "Pesanan {$code} sedang disiapkan di apotek."],
            OrderStatus::SiapDiambil => ['Pesanan siap diambil', "Pesanan {$code} siap. Tunjukkan kode pesanan di kasir Apotek Reza."],
            OrderStatus::SedangDiantar => ['Pesanan sedang diantar', "Kurir Apotek Reza sedang menuju alamat Anda dengan pesanan {$code}. Lacak posisinya di halaman pesanan."],
            OrderStatus::Selesai => ['Pesanan selesai', $order->fulfillment === Fulfillment::Antar
                ? "Pesanan {$code} sudah diterima. Terima kasih."
                : "Pesanan {$code} sudah diambil. Terima kasih."],
            OrderStatus::Dibatalkan => ['Pesanan dibatalkan', "Pesanan {$code} dibatalkan."],
            default => null,
        };
    }

    public function via(object $notifiable): array
    {
        return ['database', 'broadcast', 'mail', ...WhatsAppChannel::channels()];
    }

    private function content(): array
    {
        [$title, $body] = self::message($this->order) ?? ['Status pesanan berubah', "Pesanan {$this->order->code}: {$this->order->status->label()}."];
        if ($this->note && $this->order->status === OrderStatus::Dibatalkan) {
            $body .= ' '.$this->note;
        }

        return ['title' => $title, 'body' => $body, 'url' => '/pesanan/'.$this->order->code];
    }

    public function toArray(object $notifiable): array
    {
        return $this->content() + ['order_code' => $this->order->code, 'status' => $this->order->status->value];
    }

    public function toBroadcast(object $notifiable): BroadcastMessage
    {
        return new BroadcastMessage($this->toArray($notifiable));
    }

    public function toMail(object $notifiable): MailMessage
    {
        $c = $this->content();

        return (new MailMessage)
            ->subject("{$c['title']} · {$this->order->code}")
            ->greeting("Halo, {$notifiable->name}")
            ->line($c['body'])
            ->action('Lihat pesanan', rtrim(config('app.frontend_url'), '/').$c['url'])
            ->salutation('Apotek Reza');
    }

    public function toWhatsApp(object $notifiable): string
    {
        $c = $this->content();

        return "{$c['title']}\n{$c['body']}\n".rtrim(config('app.frontend_url'), '/').$c['url'];
    }
}
