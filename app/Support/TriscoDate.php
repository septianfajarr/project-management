<?php

namespace App\Support;

use Illuminate\Support\Carbon;

/**
 * API Trisco mengirim jam lokal Asia/Jakarta dengan sufiks "Z".
 *
 * Bukti: jam Issue/Solved terkumpul di 07:00-16:00 pada nilai mentahnya,
 * yaitu jam kerja lokal, bukan UTC. Nilai mentah harus dibaca sebagai
 * wall-clock Jakarta lalu disimpan sebagai UTC seperti konvensi Laravel.
 */
final class TriscoDate
{
    public static function toUtc(?string $value): ?Carbon
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        try {
            $wallClock = Carbon::parse($value)->format('Y-m-d H:i:s.u');

            return Carbon::parse($wallClock, 'Asia/Jakarta')->utc();
        } catch (\Throwable) {
            return null;
        }
    }
}
