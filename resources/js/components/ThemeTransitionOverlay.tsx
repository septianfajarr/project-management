import { useEffect, useState } from 'react';
import { THEME_EVENT } from '../lib/theme';

const VISIBLE_MS = 500;

/**
 * Overlay singkat saat berpindah light/dark: logo TRISCO berputar halus,
 * lalu hilang sendiri. Tidak memblokir klik.
 */
export default function ThemeTransitionOverlay() {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        let timer: number | undefined;

        const onChange = () => {
            window.clearTimeout(timer);
            setVisible(true);
            timer = window.setTimeout(() => setVisible(false), VISIBLE_MS);
        };

        window.addEventListener(THEME_EVENT, onChange);

        return () => {
            window.clearTimeout(timer);
            window.removeEventListener(THEME_EVENT, onChange);
        };
    }, []);

    if (!visible) {
        return null;
    }

    return (
        <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-0 z-[80] grid place-items-center bg-white/70 backdrop-blur-sm dark:bg-slate-950/70"
        >
            <span className="sr-only">Switching theme</span>

            <img
                src="/images/trisco/trisco-emblem.png"
                alt=""
                width={121}
                height={155}
                aria-hidden="true"
                className="h-24 w-auto animate-[queue-idle-enter_320ms_ease-out]"
            />
        </div>
    );
}
