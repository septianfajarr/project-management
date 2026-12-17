<?php

use App\Http\Middleware\EnsureUserCanViewReports;
use App\Http\Middleware\EnsureUserIsSuperuser;
use App\Http\Middleware\EnsurePasswordIsChanged;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\LogClientAgent;
use App\Http\Middleware\RestrictAnnouncementUser;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Session\Middleware\AuthenticateSession;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->web(append: [
            AuthenticateSession::class,
            EnsurePasswordIsChanged::class,
            RestrictAnnouncementUser::class,
            HandleInertiaRequests::class,
            LogClientAgent::class,
        ]);

        // Endpoint diagnostik dari WebView kiosk (tanpa sesi login).
        $middleware->validateCsrfTokens(except: ['client-error']);

        $middleware->alias([
            'superuser' => EnsureUserIsSuperuser::class,
            'reports' => EnsureUserCanViewReports::class,
        ]);

        $middleware->redirectGuestsTo(fn () => route('login'));
        $middleware->redirectUsersTo(fn () => route('home'));
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
