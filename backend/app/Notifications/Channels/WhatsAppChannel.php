<?php

namespace App\Notifications\Channels;

use App\Contracts\WhatsAppGateway;
use Illuminate\Notifications\Notification;

class WhatsAppChannel
{
    public function __construct(private WhatsAppGateway $gateway) {}

    public function send(object $notifiable, Notification $notification): void
    {
        $phone = self::normalize($notifiable->phone ?? null);
        if ($phone && method_exists($notification, 'toWhatsApp')) {
            $this->gateway->send($phone, $notification->toWhatsApp($notifiable));
        }
    }

    public static function normalize(?string $phone): ?string
    {
        $digits = preg_replace('/\D/', '', (string) $phone);

        return $digits ? preg_replace('/^0/', '62', $digits) : null;
    }

    /** @return list<string|class-string> */
    public static function channels(): array
    {
        return config('services.whatsapp.enabled') ? [self::class] : [];
    }
}
