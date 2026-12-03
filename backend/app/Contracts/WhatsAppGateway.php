<?php

namespace App\Contracts;

/**
 * Sends a WhatsApp text. Bind a real provider (WhatsApp Cloud API, Fonnte, Wablas, …) in
 * AppServiceProvider and set WHATSAPP_ENABLED=true. Until then messages are only logged.
 */
interface WhatsAppGateway
{
    /** @param string $phone Indonesian number in 62… form */
    public function send(string $phone, string $message): void;
}
