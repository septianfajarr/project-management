<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Schedule::command('activity:archive')->monthlyOn(1, '00:05');

// Pengingat harian untuk tiket yang belum diambil (maksimal 3 hari).
Schedule::command('tickets:remind-unclaimed')->dailyAt('08:00');

// Sinkronisasi dari API Trisco mobile.
// Prototype: auto-sync dimatikan lewat config('trisco.auto_sync').
if (config('trisco.auto_sync')) {
    // Tiket setiap 5 detik: tiket baru dari Trisco mobile masuk antrian hampir
    // realtime, lalu kiosk menerima siaran TicketChanged lewat Reverb/Echo.
    Schedule::command('tickets:sync-trisco')->everyFiveSeconds()->withoutOverlapping();

    // Data diri user (profil) sekali sehari.
    Schedule::command('users:sync-profiles')->dailyAt('03:00')->withoutOverlapping();
}
