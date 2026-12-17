<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

/**
 * Diagnostik sementara: catat User-Agent perangkat non-lokal
 * supaya versi WebView Android bisa diketahui dari log server.
 */
class LogClientAgent
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! in_array($request->ip(), ['127.0.0.1', '::1'], true) && ! $request->is('build/*')) {
            Log::info('client-agent', [
                'ip' => $request->ip(),
                'path' => $request->path(),
                'ua' => $request->userAgent(),
            ]);
        }

        return $next($request);
    }
}
