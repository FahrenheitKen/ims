<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;
use Illuminate\Notifications\Messages\MailMessage;

class CompleteRegistrationNotification extends Notification
{
    use Queueable;

    public function __construct(private string $url) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $name = trim(($notifiable->first_name ?? '') . ' ' . ($notifiable->last_name ?? ''));
        if ($name === '') {
            $name = $notifiable->email ?? 'there';
        }
        return (new MailMessage)
            ->subject('Complete Your Registration — Zig Capital')
            ->view('emails.complete-registration', [
                'url' => $this->url,
                'name' => $name,
            ]);
    }
}