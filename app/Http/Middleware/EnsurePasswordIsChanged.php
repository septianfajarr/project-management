<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Setelah password direset admin, user hanya boleh membuka form ganti sandi
 * (dan logout) sampai sandi sementara diganti.
 */
class EnsurePasswordIsChanged
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->must_change_password) {
            return $next($request);
        }

        $allowed = $request->routeIs('password.change', 'password.change.update', 'logout')
            || $request->is('broadcasting/auth');

        if (! $allowed) {
            // Redirect juga untuk request Inertia/XHR: halaman ganti sandi
            // harus tampil, bukan dead-end 403.
            return redirect()->route('password.change');
        }

        return $next($request);
    }
}
