import { router } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { useCallback, useEffect, useRef } from 'react';

type Options = {
    /** Nama prop Inertia yang perlu dimuat ulang. */
    only: string[];
    /** Batasi ke satu tiket (mis. halaman detail). */
    ticketId?: number;
    /** Cadangan saat websocket terputus. */
    intervalMs?: number;
    /** Gabungkan beberapa event beruntun menjadi satu reload. */
    debounceMs?: number;
};

type TicketChangedPayload = {
    id?: number | null;
    action?: string;
};

/**
 * Update tiket realtime lewat Reverb/Echo, dengan polling cadangan dan
 * refresh saat tab kembali aktif. Sama seperti pola layar antrian.
 */
export default function useTicketRealtime({
    only,
    ticketId,
    intervalMs = 15000,
    debounceMs = 500,
}: Options): void {
    const timer = useRef<number | null>(null);
    const onlyKey = only.join(',');

    const refresh = useCallback(() => {
        if (document.visibilityState !== 'visible') {
            return;
        }

        if (timer.current !== null) {
            window.clearTimeout(timer.current);
        }

        timer.current = window.setTimeout(() => {
            timer.current = null;
            router.reload({
                only: onlyKey.split(','),
            });
        }, debounceMs);
    }, [onlyKey, debounceMs]);

    const onChange = useCallback(
        (payload: TicketChangedPayload) => {
            if (ticketId !== undefined && Number(payload?.id) !== ticketId) {
                return;
            }

            refresh();
        },
        [ticketId, refresh],
    );

    useEcho('tickets', '.ticket.changed', onChange);

    useEffect(() => {
        const poll = window.setInterval(refresh, intervalMs);

        window.addEventListener('focus', refresh);
        window.addEventListener('online', refresh);
        document.addEventListener('visibilitychange', refresh);

        return () => {
            window.clearInterval(poll);
            window.removeEventListener('focus', refresh);
            window.removeEventListener('online', refresh);
            document.removeEventListener('visibilitychange', refresh);

            if (timer.current !== null) {
                window.clearTimeout(timer.current);
            }
        };
    }, [refresh, intervalMs]);
}
