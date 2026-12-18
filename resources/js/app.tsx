import '../css/app.css';
import './polyfills';

import { createInertiaApp } from '@inertiajs/react';
import { type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { configureEcho } from '@laravel/echo-react';
import ThemeTransitionOverlay from './components/ThemeTransitionOverlay';

// Host websocket mengikuti host halaman supaya kiosk di perangkat lain dalam
// jaringan yang sama tetap tersambung ke Reverb server ini, bukan 127.0.0.1.
const reverbPort = Number(import.meta.env.VITE_REVERB_PORT ?? 8080);
const reverbScheme: string =
    import.meta.env.VITE_REVERB_SCHEME ?? (window.location.protocol === 'https:' ? 'https' : 'http');

configureEcho({
    broadcaster: 'reverb',
    wsHost: window.location.hostname,
    wsPort: reverbPort,
    wssPort: reverbPort,
    forceTLS: reverbScheme === 'https',
});

// Laporkan error WebView ke server supaya layar kiosk yang blank bisa didiagnosis.
const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';

function reportClientError(payload: Record<string, unknown>): void {
    try {
        const body = JSON.stringify({ ...payload, url: window.location.href, _token: csrfToken });

        if (navigator.sendBeacon) {
            navigator.sendBeacon('/client-error', new Blob([body], { type: 'application/json' }));
        } else {
            void fetch('/client-error', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body,
                keepalive: true,
            });
        }
    } catch {
        // Diagnostik tidak boleh mengganggu aplikasi.
    }
}

window.addEventListener('error', (event) => {
    reportClientError({
        message: event.message,
        source: event.filename,
        line: event.lineno,
        column: event.colno,
        stack: event.error instanceof Error ? event.error.stack : null,
    });
});

window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason as { message?: string; stack?: string } | string | undefined;
    reportClientError({
        message: typeof reason === 'string' ? reason : (reason?.message ?? String(reason)),
        stack: typeof reason === 'object' ? (reason?.stack ?? null) : null,
    });
});

const appName = import.meta.env.VITE_APP_NAME ?? 'Project Management';

createInertiaApp({
    title: (title) => (title ? `${title} - ${appName}` : appName),
    resolve: (name) => {
        const pages = import.meta.glob<{ default: ComponentType }>('./pages/**/*.tsx');
        const page = pages[`./pages/${name}.tsx`];

        if (!page) {
            throw new Error(`Halaman Inertia tidak ditemukan: ${name}`);
        }

        return page().then((module) => module.default);
    },
    setup({ el, App, props }) {
        createRoot(el).render(
            <>
                <App {...props} />
                <ThemeTransitionOverlay />
            </>,
        );
    },
});
