<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Akun kiosk hanya boleh mengakses layar antrian (dan logout).
 */
class RestrictAnnouncementUser
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user?->isAnnouncement()) {
            $allowed = $request->routeIs(
                'ticket-queue.index',
                'tickets.queueAnnouncement',
                'tickets.holdReminder',
                'password.change',
                'password.change.update',
                'logout',
            ) || $request->is('broadcasting/auth');

            if (! $allowed) {
                return $request->expectsJson()
                    ? response()->json(['message' => 'This account is limited to the queue display.'], 403)
                    : redirect()->route('ticket-queue.index');
            }
        }

        return $next($request);
    }
}
