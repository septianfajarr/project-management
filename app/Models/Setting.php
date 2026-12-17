<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $fillable = ['key', 'value'];

    /**
     * Ambil satu nilai pengaturan.
     */
    public static function get(string $key, ?string $default = null): ?string
    {
        $value = app('settings.values')[$key] ?? null;

        return $value !== null && $value !== '' ? $value : $default;
    }

    /**
     * Simpan (atau perbarui) satu nilai pengaturan.
     */
    public static function put(string $key, ?string $value): void
    {
        static::query()->updateOrCreate(['key' => $key], ['value' => $value]);

        // Nilai lama di cache per-request harus dibuang setelah diubah.
        app()->forgetInstance('settings.values');
    }
}
