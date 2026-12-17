import { router } from '@inertiajs/react';
import { useEffect, useState } from 'react';

const SHOW_DELAY_MS = 180;

/**
 * Indikator loading terpusat untuk navigasi Inertia.
 * Menggantikan progress bar tipis di atas halaman.
 */
export default function RouteLoadingOverlay() {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        let timer: number | undefined;

        const hide = () => {
            window.clearTimeout(timer);
            setVisible(false);
        };

        const offStart = router.on('start', (event) => {
            const visit = event.detail.visit;

            // Reload sebagian (polling / refresh props) tidak perlu overlay.
            if (!visit.showProgress || visit.only.length > 0) {
                return;
            }

            window.clearTimeout(timer);
            timer = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
        });
        const offFinish = router.on('finish', hide);
        const offError = router.on('error', hide);

        return () => {
            window.clearTimeout(timer);
            offStart();
            offFinish();
            offError();
        };
    }, []);

    if (!visible) {
        return null;
    }

    return (
        <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-0 z-[70] grid place-items-center bg-slate-950/20 backdrop-blur-[2px]"
        >
            <span className="sr-only">Loading page</span>

            <div
                aria-hidden="true"
                className="relative flex flex-col items-center gap-3 rounded-2xl border border-cyan-400/20 bg-slate-950/80 px-8 py-6 shadow-2xl shadow-cyan-500/10"
            >
                <div className="relative grid size-20 place-items-center">
                    <svg viewBox="0 0 100 100" className="absolute inset-0 size-full text-cyan-300/30">
                        <polygon
                            points="50,4 90,27 90,73 50,96 10,73 10,27"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.5"
                        />
                        <polygon
                            points="50,18 78,34 78,66 50,82 22,66 22,34"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="0.75"
                            className="text-cyan-300/20"
                        />
                    </svg>

                    <span className="absolute inset-2 animate-[loading-spin_1.6s_linear_infinite] rounded-full border border-transparent border-r-cyan-300/40 border-t-cyan-300" />

                    <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="size-7 text-cyan-200"
                    >
                        <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z" />
                        <path d="M9.5 12l1.8 1.8 3.4-3.6" />
                    </svg>

                    <span className="absolute inset-x-4 top-1/2 h-px animate-[loading-scan_1.6s_ease-in-out_infinite] bg-cyan-200/80 shadow-[0_0_10px_2px_rgba(34,211,238,0.55)]" />
                </div>

                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.32em] text-cyan-200">
                    Verifying
                </p>
            </div>
        </div>
    );
}
