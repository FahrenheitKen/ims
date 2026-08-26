<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $fillable = ['key', 'value'];

    public const ALLOWED_KEYS = ['app_name', 'app_logo', 'whatsapp_number', 'commission_rate'];

    public static function get(string $key, ?string $default = null): ?string
    {
        return static::where('key', $key)->value('value') ?? $default;
    }

    public static function set(string $key, ?string $value): void
    {
        if (!in_array($key, self::ALLOWED_KEYS, true)) {
            throw new \InvalidArgumentException("Invalid setting key: {$key}");
        }
        static::updateOrCreate(['key' => $key], ['value' => $value]);
    }
}
