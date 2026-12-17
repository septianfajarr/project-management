<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class ClientErrorController extends Controller
{
    /**
     * Terima laporan error dari WebView/browser klien lalu tulis ke log.
     */
    public function store(Request $request): Response
    {
        Log::warning('client-error', [
            'message' => str((string) $request->input('message'))->limit(2000)->toString(),
            'source' => str((string) $request->input('source'))->limit(500)->toString(),
            'line' => $request->input('line'),
            'column' => $request->input('column'),
            'stack' => str((string) $request->input('stack'))->limit(10000)->toString(),
            'url' => str((string) $request->input('url'))->limit(2000)->toString(),
            'ua' => $request->userAgent(),
            'ip' => $request->ip(),
        ]);

        return response()->noContent();
    }
}
