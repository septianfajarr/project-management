<?php

namespace App\Http\Middleware;

use App\Support\Features;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Menegakkan fitur per user yang diatur di Settings → Feature management.
 * Superuser selalu lolos; fitur yang tidak dicentang tidak bisa dipakai.
 */
class EnsureFeatureAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            return $next($request);
        }

        foreach ($this->map() as [$prefix, $feature, $withChildren]) {
            if ($request->is($prefix) || ($withChildren && $request->is($prefix.'/*'))) {
                abort_unless(
                    $user->hasFeature($feature),
                    403,
                    'This feature is not enabled for your account.',
                );

                break;
            }
        }

        return $next($request);
    }

    /**
     * Prefix rute → fitur. Yang lebih spesifik harus di atas.
     *
     * @return array<int, array{0: string, 1: string, 2: bool}>
     */
    private function map(): array
    {
        return [
            ['user-management/announcement', Features::ANNOUNCEMENT, true],
            ['user-management', Features::USER_MANAGEMENT, true],
            ['registrations', Features::REGISTRATIONS, true],
            ['settings/assets', Features::ASSETS, true],
            ['settings/master-assets', Features::ASSETS, true],
            ['maintenance', Features::MAINTENANCE, true],
            ['settings', Features::SETTINGS, true],
            ['projects', Features::PROJECTS, true],
            ['tickets', Features::TICKETING, false],
            ['ticket-queue', Features::QUEUE, true],
            ['reports', Features::REPORTS, true],
            ['performance', Features::PERFORMANCE, true],
        ];
    }
}
