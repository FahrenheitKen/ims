<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class RegistrationVerifyNotification extends Notification
{
    use Queueable;

    public function __construct(private string $url) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject('Verify Your Email — Zig Capital Investment')
            ->greeting('Welcome to Zig Capital!')
            ->line('You\'re one step away from creating your investment account.')
            ->line('Click the button below to verify your email and continue your registration.')
            ->action('Continue Registration', $this->url)
            ->line('This link expires in 24 hours.')
            ->line('If you did not request this, please ignore this email.')
            ->salutation('Zig Capital Investment Ltd');
    }
}
