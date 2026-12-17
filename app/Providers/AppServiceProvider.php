<?php

namespace App\Providers;

use App\Models\Setting;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Pengaturan dibaca berkali-kali per request (template pengumuman per
        // tiket). Muat sekali per request/job, bukan sekali per pemanggilan.
        $this->app->scoped('settings.values', fn () => Setting::query()->pluck('value', 'key')->all());
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void {}
}
