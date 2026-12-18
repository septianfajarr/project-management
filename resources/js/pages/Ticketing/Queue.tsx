import { Head, router, usePage } from '@inertiajs/react';
import { useConnectionStatus, useEcho } from '@laravel/echo-react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Modal from '../../components/Modal';
import Button from '../../components/ui/Button';
import { BackIcon, LogoutIcon, MoonIcon, SpeakerIcon, SunIcon } from '../../components/ui/icons';
import VoiceAnnouncer, { type AnnouncementItem } from '../../components/VoiceAnnouncer';

type QueueTicket = {
    id: number;
    number: number;
    queueDate: string | null;
    subject: string;
    description: string;
    priority: string;
    category: string;
    code: string;
    status: string;
    requester: string;
    department: string | null;
    division: string | null;
    createdAt: string | null;
    ageDays: number;
    announcementText: string;
    reminderText: string;
    announcementUrl: string | null;
    reminderUrl: string | null;
};

type NowCalling = {
    callId: number;
    ticketId: number;
    number: number;
    queueDate: string | null;
    subject: string | null;
    issue: string | null;
    category: string | null;
    code: string | null;
    priority: string | null;
    requester: string | null;
    requesterDepartment: string | null;
    requesterSite: string | null;
    requesterIp: string | null;
    department: string | null;
    status: string | null;
    calledBy: string | null;
    calledAt: string | null;
};

type Technician = {
    id: number;
    name: string;
    avatar: string | null;
    busyTicket: { id: number; number: number; code: string; subject: string; status: string } | null;
};

type Props = {
    tickets: QueueTicket[];
    nowCalling: NowCalling | null;
    stats: { request: number; progress: number; hold: number };
    technicians: Technician[];
    holdReminderMinutes: number;
    holdReminderUrl: string | null;
    holdReminderText: string;
};

type SharedProps = {
    auth: {
        user: { role: string | null } | null;
    };
};

const STATUS_META: Record<string, { label: string; chip: string }> = {
    Request: { label: 'Request', chip: 'bg-sky-100 text-sky-900 ring-sky-200' },
    Progress: { label: 'Request', chip: 'bg-amber-100 text-amber-900 ring-amber-200' },
    Hold: { label: 'Hold', chip: 'bg-red-100 text-red-800 ring-red-200' },
    Done: { label: 'Done', chip: 'bg-green-100 text-green-800 ring-green-200' },
};

const PRIORITY_COLOR: Record<string, string> = {
    High: 'text-red-700',
    Medium: 'text-amber-800',
    Low: 'text-emerald-700',
};

const QUEUE_CODE_LABEL: Record<string, string> = {
    H: 'Hardware',
    P: 'Help',
    S: 'Software',
    J: 'Jaringan',
};

const REFRESH_DEBOUNCE_MS = 220;
const POLL_INTERVAL_MS = 10000;
const CALL_OUT_MS = 650;
const CALL_FLIGHT_MS = 680;

type RowCellSnapshot = {
    className: string;
    html: string;
    hasElements: boolean;
    width: number;
};

type RowSnapshot = {
    rect: DOMRect;
    cells: RowCellSnapshot[];
};

const STORAGE = {
    statuses: 'queue.ticket-status',
    hold: 'queue.hold-reminders',
};

function readStorage<T>(key: string, fallback: T): T {
    try {
        const raw = window.localStorage.getItem(key);

        return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
        return fallback;
    }
}

function writeStorage(key: string, value: unknown): void {
    try {
        window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Storage is full or blocked; ignore.
    }
}

function statusLabel(status: string): string {
    return STATUS_META[status]?.label ?? status;
}

function clockTime(value: string | null): string {
    if (!value) {
        return '';
    }

    return new Date(value).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: 'Asia/Jakarta',
    });
}

function queueNumberLabel(code: string | null | undefined, number: number): string {
    return `${code ?? 'H'}-${String(number).padStart(3, '0')}`;
}

function queueDateLabel(value: string | null): string | null {
    if (!value) {
        return null;
    }

    // Bandingkan sebagai tanggal Jakarta (YYYY-MM-DD), bukan tanggal lokal device.
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });

    if (value === today) {
        return null;
    }

    return new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
}

function initials(name: string): string {
    return name
        .split(' ')
        .map((part) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
}

function prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Salinan baris antrian yang terbang di atas halaman saat tiket dipanggil,
 * supaya perpindahan dari tabel ke kotak Now calling terasa seperti
 * mengangkat kartu lalu meletakkannya di kotak panggilan.
 */
function buildGhost(snapshot: RowSnapshot): HTMLDivElement {
    const ghost = document.createElement('div');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.className =
        'queue-ghost pointer-events-none fixed z-50 flex items-center overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-brand-900/15';

    const margin = 8;
    const width = Math.min(snapshot.rect.width, window.innerWidth - margin * 2);
    const left = Math.max(margin, Math.min(snapshot.rect.left, window.innerWidth - margin - width));
    ghost.style.left = `${left}px`;
    ghost.style.top = `${snapshot.rect.top}px`;
    ghost.style.width = `${width}px`;
    ghost.style.height = `${snapshot.rect.height}px`;

    for (const cell of snapshot.cells) {
        const div = document.createElement('div');
        div.className = `${cell.className} flex h-full items-center`;
        div.style.flex = `0 0 ${cell.width}px`;
        div.style.width = `${cell.width}px`;
        div.style.paddingTop = '0';
        div.style.paddingBottom = '0';
        if (cell.className.includes('text-right')) {
            div.style.justifyContent = 'flex-end';
        }
        div.innerHTML = cell.hasElements ? cell.html : `<span class="block truncate">${cell.html}</span>`;
        ghost.appendChild(div);
    }

    return ghost;
}

/**
 * Pengumuman kiosk:
 * - hanya tiket masuk baru (status Request),
 * - tidak ada pengumuman untuk Progress/Done,
 * - tiket Hold diingatkan berkala sampai statusnya diperbarui.
 */
function useAnnouncements(
    tickets: QueueTicket[],
    holdReminderMinutes: number,
    holdReminderUrl: string | null,
    holdReminderText: string,
): AnnouncementItem[] {
    const [items, setItems] = useState<AnnouncementItem[]>([]);

    useEffect(() => {
        const fresh: AnnouncementItem[] = [];
        const firstRun = window.localStorage.getItem(STORAGE.statuses) === null;
        const statuses = readStorage<Record<string, string>>(STORAGE.statuses, {});
        const holdReminders = readStorage<Record<string, number>>(STORAGE.hold, {});
        const nowMs = Date.now();
        const holdInterval = Math.max(1, holdReminderMinutes) * 60_000;

        for (const ticket of tickets) {
            const previous = statuses[String(ticket.id)];
            statuses[String(ticket.id)] = ticket.status;

            if (firstRun) {
                if (ticket.status === 'Hold') {
                    holdReminders[String(ticket.id)] = nowMs;
                }

                continue;
            }

            if (
                ticket.status === 'Request' &&
                previous !== 'Request' &&
                ticket.announcementUrl
            ) {
                fresh.push({
                    key: `incoming-${ticket.id}-${ticket.status}`,
                    audioUrl: ticket.announcementUrl,
                    text: ticket.announcementText,
                });
            }

            if (ticket.status === 'Hold') {
                const lastReminder = holdReminders[String(ticket.id)] ?? nowMs;

                if (nowMs - lastReminder >= holdInterval) {
                    holdReminders[String(ticket.id)] = nowMs;
                    fresh.push({
                        key: `hold-${ticket.id}-${Math.floor(nowMs / 60000)}`,
                        audioUrl: holdReminderUrl,
                        text: holdReminderText,
                    });
                } else if (!holdReminders[String(ticket.id)]) {
                    holdReminders[String(ticket.id)] = lastReminder;
                }
            } else {
                delete holdReminders[String(ticket.id)];
            }
        }

        writeStorage(STORAGE.statuses, statuses);
        writeStorage(STORAGE.hold, holdReminders);

        if (fresh.length > 0) {
            setItems((previous) => [...previous, ...fresh].slice(-100));
        }
    }, [tickets, holdReminderMinutes, holdReminderUrl, holdReminderText]);

    return items;
}

function ExpandIcon() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-4"
        >
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        </svg>
    );
}

export default function Queue({
    tickets,
    nowCalling,
    stats,
    technicians,
    holdReminderMinutes,
    holdReminderUrl,
    holdReminderText,
}: Props) {
    const { auth } = usePage<SharedProps>().props;
    const isSuperuser = auth.user?.role === 'superuser';
    const [now, setNow] = useState(() => new Date());
    const [online, setOnline] = useState(() => navigator.onLine);
    const [serverOk, setServerOk] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [dark, setDark] = useState(
        () => typeof document !== 'undefined' && document.documentElement.classList.contains('dark'),
    );
    const [displayed, setDisplayed] = useState<NowCalling | null>(nowCalling);
    const [leaving, setLeaving] = useState(false);
    const [signOutOpen, setSignOutOpen] = useState(false);
    const displayedRef = useRef<NowCalling | null>(nowCalling);
    const transitionTimer = useRef<number | null>(null);
    // Apa yang ditampilkan setelah animasi keluar selesai: tiket lain, atau
    // null (kosong). undefined berarti tidak ada transisi yang tertunda.
    const pendingNext = useRef<NowCalling | null | undefined>(undefined);
    const echoStatus = useConnectionStatus();
    const announcements = useAnnouncements(
        tickets,
        holdReminderMinutes,
        holdReminderUrl,
        holdReminderText,
    );

    useEffect(() => {
        displayedRef.current = displayed;
    }, [displayed]);

    useEffect(() => {
        const timer = window.setInterval(() => setNow(new Date()), 1000);

        return () => window.clearInterval(timer);
    }, []);

    useEffect(() => {
        const onOnline = () => setOnline(true);
        const onOffline = () => setOnline(false);
        const onFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));

        window.addEventListener('online', onOnline);
        window.addEventListener('offline', onOffline);
        document.addEventListener('fullscreenchange', onFullscreen);

        return () => {
            window.removeEventListener('online', onOnline);
            window.removeEventListener('offline', onOffline);
            document.removeEventListener('fullscreenchange', onFullscreen);
        };
    }, []);

    // Realtime: setiap perubahan tiket (panggilan, status, tiket baru dari
    // Trisco mobile) disiarkan lewat Reverb/Echo, lalu data dimuat ulang.
    // Permintaan beruntun digabung supaya tidak reload berkali-kali.
    const refreshTimer = useRef<number | null>(null);
    const refresh = useCallback(() => {
        if (document.visibilityState === 'hidden') {
            return;
        }

        if (refreshTimer.current !== null) {
            window.clearTimeout(refreshTimer.current);
        }

        refreshTimer.current = window.setTimeout(() => {
            refreshTimer.current = null;
            router.reload({
                only: ['tickets', 'nowCalling', 'stats', 'technicians'],
                onSuccess: () => setServerOk(true),
                onError: () => setServerOk(false),
            });
        }, REFRESH_DEBOUNCE_MS);
    }, []);

    useEcho('tickets', '.ticket.changed', refresh);

    // Cadangan bila websocket terputus: polling ringan, plus segarkan saat
    // tab kembali aktif / koneksi kembali.
    useEffect(() => {
        const timer = window.setInterval(refresh, POLL_INTERVAL_MS);
        const onVisible = () => {
            if (document.visibilityState === 'visible') {
                refresh();
            }
        };
        const onFocus = () => refresh();

        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', onFocus);
        window.addEventListener('online', refresh);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('focus', onFocus);
            window.removeEventListener('online', refresh);

            if (refreshTimer.current !== null) {
                window.clearTimeout(refreshTimer.current);
            }
        };
    }, [refresh]);

    const clearTransitionTimer = useCallback(() => {
        if (transitionTimer.current !== null) {
            window.clearTimeout(transitionTimer.current);
            transitionTimer.current = null;
        }
    }, []);

    const commitDisplayed = useCallback((next: NowCalling | null) => {
        displayedRef.current = next;
        setDisplayed(next);
    }, []);

    // Panggilan masuk: tampilkan dengan animasi masuk. Panggilan selesai
    // (Done): tarik keluar dengan halus dulu, baru kosongkan kotak.
    useEffect(() => {
        const current = displayedRef.current;
        const incoming = nowCalling;

        if (incoming && current && incoming.callId === current.callId) {
            if (transitionTimer.current !== null) {
                clearTransitionTimer();
                pendingNext.current = undefined;
                setLeaving(false);
            }

            return;
        }

        if (transitionTimer.current !== null) {
            // Sedang menarik panggilan lama keluar; tentukan apa yang tampil
            // setelah animasi selesai.
            pendingNext.current = incoming;
            return;
        }

        if (incoming) {
            if (current) {
                pendingNext.current = incoming;
                setLeaving(true);
                transitionTimer.current = window.setTimeout(() => {
                    transitionTimer.current = null;
                    const next = pendingNext.current ?? null;
                    pendingNext.current = undefined;
                    setLeaving(false);
                    commitDisplayed(next);
                }, CALL_OUT_MS);
            } else {
                setLeaving(false);
                commitDisplayed(incoming);
            }

            return;
        }

        if (!current) {
            return;
        }

        pendingNext.current = null;
        setLeaving(true);
        transitionTimer.current = window.setTimeout(() => {
            transitionTimer.current = null;
            pendingNext.current = undefined;
            setLeaving(false);
            commitDisplayed(null);
        }, CALL_OUT_MS);
    }, [nowCalling, clearTransitionTimer, commitDisplayed]);

    useEffect(() => {
        return () => {
            if (transitionTimer.current !== null) {
                window.clearTimeout(transitionTimer.current);
            }
        };
    }, []);

    const toggleFullscreen = () => {
        if (document.fullscreenElement) {
            void document.exitFullscreen();
        } else {
            void document.documentElement.requestFullscreen().catch(() => undefined);
        }
    };

    // Tema kiosk disimpan di localStorage dan dibaca lagi saat halaman dimuat.
    const toggleTheme = () => {
        const next = !dark;
        setDark(next);
        document.documentElement.classList.toggle('dark', next);
        window.localStorage.setItem('theme', next ? 'dark' : 'light');
    };

    const goBack = () => {
        if (window.history.length > 1) {
            window.history.back();
        } else {
            router.visit('/');
        }
    };

    const time = now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: 'Asia/Jakarta',
    });
    const date = now.toLocaleDateString('en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Jakarta',
    });

    // Tiket yang masih menunggu: belum dipanggil (Request) atau tertahan (Hold).
    const waiting = useMemo(
        () => tickets.filter((ticket) => ticket.status !== 'Done' && ticket.status !== 'Progress'),
        [tickets],
    );
    const done = tickets.filter((ticket) => ticket.status === 'Done');

    // Animasi perpindahan antrian:
    // - baris yang terangkat terbang sebagai "ghost" menuju kotak Now calling (FLIP),
    // - baris di bawahnya meluncur naik mengisi tempat yang kosong.
    const heroRef = useRef<HTMLElement | null>(null);
    const waitingBodyRef = useRef<HTMLTableSectionElement | null>(null);
    const snapshotsRef = useRef<Map<number, RowSnapshot>>(new Map());
    const previousCallIdRef = useRef<number | null>(nowCalling?.callId ?? null);
    const ghostRef = useRef<HTMLDivElement | null>(null);

    useLayoutEffect(() => {
        const body = waitingBodyRef.current;
        const rows = body
            ? [...body.querySelectorAll<HTMLTableRowElement>('tr[data-ticket-id]')]
            : [];
        const previous = snapshotsRef.current;
        const next = new Map<number, RowSnapshot>();
        const reduce = prefersReducedMotion();

        for (const row of rows) {
            const id = Number(row.dataset.ticketId);
            const rect = row.getBoundingClientRect();
            const old = previous.get(id);

            if (!reduce && old && Math.abs(old.rect.top - rect.top) > 1) {
                row.animate(
                    [
                        { transform: `translateY(${old.rect.top - rect.top}px)` },
                        { transform: 'translateY(0)' },
                    ],
                    { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
                );
            }

            next.set(id, {
                rect,
                cells: [...row.children].map((cell) => {
                    const td = cell as HTMLTableCellElement;

                    return {
                        className: td.className,
                        html: td.innerHTML,
                        hasElements: td.children.length > 0,
                        width: td.getBoundingClientRect().width,
                    };
                }),
            });
        }

        const incoming = nowCalling;

        if (!reduce && incoming && incoming.callId !== previousCallIdRef.current) {
            const source = previous.get(incoming.ticketId);
            const hero = heroRef.current;

            if (source && hero) {
                ghostRef.current?.remove();

                const ghost = buildGhost(source);
                document.body.appendChild(ghost);
                ghostRef.current = ghost;

                const heroRect = hero.getBoundingClientRect();
                const startX = source.rect.left + source.rect.width / 2;
                const startY = source.rect.top + source.rect.height / 2;
                const dx = heroRect.left + heroRect.width / 2 - startX;
                const dy = heroRect.top + heroRect.height / 2 - startY;

                const animation = ghost.animate(
                    [
                        {
                            transform: 'translate3d(0, 0, 0) scale(1) rotate(0deg)',
                            opacity: 1,
                            offset: 0,
                            easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
                        },
                        {
                            transform: `translate3d(${dx * 0.14}px, ${dy * 0.14 - 8}px, 0) scale(1.035) rotate(-0.6deg)`,
                            opacity: 1,
                            offset: 0.18,
                        },
                        {
                            transform: `translate3d(${dx * 0.7}px, ${dy * 0.7}px, 0) scale(0.96) rotate(1.2deg)`,
                            opacity: 0.96,
                            offset: 0.66,
                            easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)',
                        },
                        {
                            transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.58) rotate(2deg)`,
                            opacity: 0,
                            offset: 1,
                        },
                    ],
                    { duration: CALL_FLIGHT_MS, fill: 'both' },
                );
                const removeGhost = () => {
                    if (ghostRef.current === ghost) {
                        ghostRef.current = null;
                    }
                    ghost.remove();
                };

                animation.addEventListener('finish', removeGhost, { once: true });
                animation.addEventListener('cancel', removeGhost, { once: true });
            }
        }

        previousCallIdRef.current = incoming?.callId ?? null;
        snapshotsRef.current = next;
    }, [waiting, nowCalling]);

    useEffect(() => {
        return () => {
            ghostRef.current?.remove();
            ghostRef.current = null;
        };
    }, []);

    const echoLive = echoStatus === 'connected';
    const connection = !online
        ? 'Offline'
        : !serverOk
          ? 'Reconnecting'
          : echoLive
            ? 'Live'
            : echoStatus === 'connecting'
              ? 'Connecting'
              : 'Reconnecting';
    const connectionOk = online && serverOk && echoLive;
    const displayedDate = queueDateLabel(displayed?.queueDate ?? null);

    return (
        <>
            <Head title="IT Support Queue" />

            <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-brand-900 text-white">
                <header className="mx-3 mt-3 grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 rounded-3xl bg-white/10 px-4 py-3 text-left shadow-lg shadow-brand-900/20 ring-1 ring-white/15 backdrop-blur-md sm:mx-4 sm:mt-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-x-5 lg:gap-y-0">
                    <div className="min-w-0">
                        <h1 className="text-lg font-bold tracking-wide text-white">IT Support Queue</h1>
                        <p className="hidden text-xs text-brand-100 sm:block">
                            Ticketing · IT Room · automatic announcements
                        </p>
                    </div>

                    <div className="flex flex-col items-end text-right lg:col-start-2 lg:row-start-1 lg:items-center lg:text-center">
                        <p className="font-mono text-2xl font-bold leading-none tabular-nums text-white sm:text-3xl">{time}</p>
                        <p className="mt-1 text-[10px] text-brand-100 sm:text-xs">{date}</p>
                    </div>

                    <div className="col-span-2 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:justify-self-end">
                        <span
                            className={`mr-1.5 inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold sm:px-3 sm:text-sm ${
                                !online
                                    ? 'bg-red-700 text-white'
                                    : connectionOk
                                      ? 'bg-emerald-700 text-white'
                                      : 'bg-amber-400 text-amber-950 dark:bg-amber-700 dark:text-amber-50'
                            }`}
                        >
                            <span aria-hidden="true" className="size-2 rounded-full bg-white" />
                            {connection}
                        </span>

                        {isSuperuser && (
                            <button
                                type="button"
                                onClick={goBack}
                                aria-label="Back"
                                title="Back"
                                className="inline-flex min-h-11 items-center gap-2 rounded-full px-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-3"
                            >
                                <BackIcon />
                                <span className="hidden sm:inline">Back</span>
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={toggleTheme}
                            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
                            title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
                            className="grid size-11 place-items-center rounded-full text-white transition hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            {dark ? <SunIcon /> : <MoonIcon />}
                        </button>

                        <button
                            type="button"
                            onClick={toggleFullscreen}
                            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                            className="grid size-11 place-items-center rounded-full text-white transition hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            <ExpandIcon />
                        </button>

                        <button
                            type="button"
                            onClick={() => setSignOutOpen(true)}
                            aria-label="Sign out"
                            title="Sign out"
                            className="inline-flex min-h-11 items-center gap-2 rounded-full px-2.5 text-sm font-semibold text-white transition hover:bg-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:px-3"
                        >
                            <LogoutIcon />
                            <span className="hidden sm:inline">Sign out</span>
                        </button>
                    </div>
                </header>

                <main className="no-scrollbar flex min-h-0 flex-col gap-4 overflow-y-auto p-4 xl:grid xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] xl:overflow-hidden">
                    <div className="flex shrink-0 flex-col gap-4 xl:grid xl:min-h-0 xl:grid-rows-[minmax(0,1fr)_auto]">
                        <section
                            ref={heroRef}
                            className="flex min-h-0 shrink-0 flex-col overflow-hidden rounded-3xl bg-white p-5 text-brand-900 shadow-2xl"
                        >
                            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2">
                                <p className="whitespace-nowrap text-sm font-bold uppercase tracking-[0.2em] text-brand-600">
                                    Now calling
                                </p>
                                {displayed?.calledAt && (
                                    <div className="flex flex-wrap items-center gap-2">
                                        {displayed.status && (
                                            <span
                                                className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ring-1 ${
                                                    STATUS_META[displayed.status]?.chip ??
                                                    'bg-slate-100 text-slate-700 ring-slate-200'
                                                }`}
                                            >
                                                {statusLabel(displayed.status)}
                                            </span>
                                        )}
                                        <span className="whitespace-nowrap rounded-full bg-amber-200 px-3 py-1 text-xs font-semibold tabular-nums text-amber-950 ring-1 ring-amber-300 dark:bg-amber-900 dark:text-amber-100 dark:ring-amber-800">
                                            {clockTime(displayed.calledAt)}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="no-scrollbar mt-2 min-h-[12rem] flex-1 overflow-x-hidden overflow-y-auto max-xl:flex-none max-xl:overflow-visible">
                                <div
                                    className={`flex min-h-full flex-col items-center justify-center py-1 text-center ${
                                        leaving ? 'queue-call-leave' : ''
                                    }`}
                                >
                                    {displayed ? (
                                        <div
                                            key={displayed.callId}
                                            className="queue-call-enter flex w-full flex-col items-center"
                                        >
                                            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2">
                                                <p className="flex items-baseline gap-2 text-brand-900">
                                                    <span className="text-3xl font-bold text-brand-600">No.</span>
                                                    <span className="text-[clamp(3.5rem,min(9vw,13vh),8rem)] font-black leading-none tracking-tight tabular-nums">
                                                        {queueNumberLabel(displayed.code, displayed.number)}
                                                    </span>
                                                </p>
                                                {displayedDate && (
                                                    <span className="whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                                                        {displayedDate}
                                                    </span>
                                                )}
                                                {displayed.code && (
                                                    <span
                                                        title={displayed.category ?? undefined}
                                                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand-900 ring-1 ring-brand-100"
                                                    >
                                                        <span
                                                            aria-hidden="true"
                                                            className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-900 text-[10px] text-white"
                                                        >
                                                            {displayed.code}
                                                        </span>
                                                        {QUEUE_CODE_LABEL[displayed.code] ?? displayed.code}
                                                    </span>
                                                )}
                                            </div>

                                            <p className="mt-2 w-full max-w-3xl break-words whitespace-pre-wrap text-left text-lg font-semibold leading-snug text-brand-900 sm:text-xl">
                                                {displayed.issue ?? displayed.subject ?? 'Ticket'}
                                            </p>

                                            <dl className="mt-2.5 grid w-full max-w-3xl grid-cols-2 items-baseline gap-x-5 gap-y-1.5 text-left text-sm 2xl:grid-cols-4">
                                                <QueueField label="Nama" value={displayed.requester} />
                                                <QueueField label="Bagian" value={displayed.requesterDepartment} />
                                                <QueueField label="Site" value={displayed.requesterSite} />
                                                <QueueField label="IP" value={displayed.requesterIp} />
                                            </dl>
                                        </div>
                                    ) : (
                                        <div className="queue-idle-enter">
                                            <span
                                                aria-hidden="true"
                                                className="mx-auto grid size-14 place-items-center rounded-full bg-brand-50 text-brand-600 ring-1 ring-brand-100"
                                            >
                                                <SpeakerIcon />
                                            </span>
                                            <p className="mt-3 text-xl font-semibold text-slate-700">
                                                Waiting for a call
                                            </p>
                                            <p className="mt-0.5 text-sm text-slate-500">
                                                The latest called ticket will appear here.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="mt-3 flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-slate-200/80 pt-2.5">
                                <VoiceAnnouncer
                                    items={announcements}
                                    className="pointer-events-none flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] leading-4 text-brand-900"
                                />
                                {displayed && (
                                    <p className="inline-flex shrink-0 items-center gap-1.5 text-[11px] leading-4 font-medium text-brand-900">
                                        <SpeakerIcon className="size-3.5 shrink-0" />
                                        Called by {displayed.calledBy ?? 'staff'} · Ticket ID {displayed.ticketId}
                                    </p>
                                )}
                            </div>
                        </section>

                        <section className="flex min-h-0 shrink-0 flex-col rounded-3xl border border-brand-300/60 bg-white p-4 text-brand-900 shadow-2xl">
                            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                <h2 className="text-lg font-bold">Technician availability</h2>
                                <span className="inline-flex items-center gap-3 text-xs text-slate-500">
                                    <span className="inline-flex items-center gap-1">
                                        <span aria-hidden="true" className="size-2 rounded-full bg-emerald-500" />
                                        Free
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <span aria-hidden="true" className="size-2 rounded-full bg-red-500" />
                                        Working
                                    </span>
                                </span>
                            </div>

                            <div
                                role="region"
                                aria-label="Technician availability"
                                tabIndex={0}
                                className="no-scrollbar mt-2 grid min-h-0 grid-cols-1 gap-3 overflow-y-auto rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 sm:grid-cols-2 max-xl:flex-none max-xl:overflow-visible"
                            >
                                {technicianGroups(technicians).map((group, index) => (
                                    <TechnicianTable key={index} technicians={group} />
                                ))}
                            </div>
                        </section>
                    </div>

                    <section className="flex min-h-0 shrink-0 flex-col rounded-3xl border border-brand-300/60 bg-white p-4 text-brand-900 shadow-2xl">
                        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
                            <div>
                                <h2 className="text-lg font-bold">Waiting queue</h2>
                                <p className="text-sm text-slate-500">High priority and oldest first.</p>
                            </div>
                            <div className="flex items-center gap-3 text-sm text-slate-600">
                                <span className="whitespace-nowrap">
                                    Requests{' '}
                                    <strong className="tabular-nums text-brand-900">{stats.request}</strong>
                                </span>
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-500">|</span>
                                <span className="whitespace-nowrap">
                                    In progress{' '}
                                    <strong className="tabular-nums text-amber-800">{stats.progress}</strong>
                                </span>
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-500">|</span>
                                <span className="whitespace-nowrap">
                                    Hold <strong className="tabular-nums text-red-700">{stats.hold}</strong>
                                </span>
                            </div>
                        </div>

                        <div
                            role="region"
                            aria-label="Waiting queue"
                            tabIndex={0}
                            className="no-scrollbar mt-3 min-h-0 flex-1 overflow-auto rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 max-xl:flex-none max-xl:overflow-y-visible"
                        >
                            <table className="w-full min-w-[35rem] table-fixed border-collapse text-left text-base">
                                <colgroup>
                                    <col className="w-[4.5rem]" />
                                    <col />
                                    <col className="w-[22%]" />
                                    <col className="w-[4.75rem]" />
                                    <col className="w-[6.25rem]" />
                                </colgroup>
                                <thead className="sticky top-0 z-10 bg-white text-[11px] uppercase tracking-wide text-slate-500">
                                    <tr className="border-b border-slate-200">
                                        <th scope="col" className="py-2 pr-3 font-semibold">No.</th>
                                        <th scope="col" className="py-2 pr-3 font-semibold">Ticket</th>
                                        <th scope="col" className="py-2 pr-3 font-semibold">Dept. · Requester</th>
                                        <th scope="col" className="py-2 pr-3 font-semibold">Priority</th>
                                        <th scope="col" className="py-2 pr-3 text-right font-semibold">Age</th>
                                    </tr>
                                </thead>
                                <tbody ref={waitingBodyRef} className="divide-y divide-slate-100">
                                    {waiting.map((ticket) => (
                                        <QueueRow key={ticket.id} ticket={ticket} />
                                    ))}

                                    {waiting.length === 0 && (
                                        <tr>
                                            <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                                                No tickets waiting.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {done.length > 0 && (
                            <p className="mt-2 shrink-0 text-xs text-slate-500">
                                {done.length} recently completed ticket{done.length > 1 ? 's' : ''}
                            </p>
                        )}
                    </section>
                </main>
            </div>

            {signOutOpen && (
                <Modal title="Sign out" onClose={() => setSignOutOpen(false)}>
                    <p className="mt-2 text-sm text-slate-600">
                        Sign out of the kiosk? The queue display will return to the login screen.
                    </p>

                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setSignOutOpen(false)}>
                            Cancel
                        </Button>
                        <Button variant="danger" onClick={() => router.post('/logout')}>
                            Sign out
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}

function QueueField({ label, value }: { label: string; value: string | null }) {
    return (
        <div className="flex max-w-full min-w-0 items-baseline gap-1.5">
            <dt className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
            <dd className="min-w-0 truncate font-medium text-brand-900" title={value ?? undefined}>
                {value && value.trim() !== '' ? value : '–'}
            </dd>
        </div>
    );
}

/**
 * Bagi teknisi ke dua tabel sejajar supaya panel tidak memanjang ke samping.
 *
 * @return list<list<Technician>>
 */
function technicianGroups(technicians: Technician[]): Technician[][] {
    if (technicians.length === 0) {
        return [[]];
    }

    const half = Math.ceil(technicians.length / 2);

    return [technicians.slice(0, half), technicians.slice(half)].filter(
        (group) => group.length > 0,
    );
}

function TechnicianTable({ technicians }: { technicians: Technician[] }) {
    return (
        <div className="overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full table-fixed border-collapse text-left text-sm">
                <colgroup>
                    <col />
                    <col className="w-[28%]" />
                    <col className="w-[24%]" />
                </colgroup>
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500">
                    <tr className="border-b border-slate-200">
                        <th scope="col" className="px-3 py-2 font-semibold">Technician</th>
                        <th scope="col" className="px-3 py-2 font-semibold">Serving</th>
                        <th scope="col" className="px-3 py-2 text-right font-semibold">Status</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {technicians.map((technician) => (
                        <tr key={technician.id}>
                            <td className="px-3 py-2">
                                <div className="flex min-w-0 items-center gap-2">
                                    {technician.avatar ? (
                                        <img
                                            src={technician.avatar}
                                            alt=""
                                            className="size-7 shrink-0 rounded-full object-cover ring-1 ring-brand-100"
                                        />
                                    ) : (
                                        <span
                                            aria-hidden="true"
                                            className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-100 text-[9px] font-bold text-brand-900"
                                        >
                                            {initials(technician.name)}
                                        </span>
                                    )}
                                    <span className="truncate font-medium" title={technician.name}>
                                        {technician.name}
                                    </span>
                                </div>
                            </td>
                            <td
                                className="truncate px-3 py-2 text-slate-500"
                                title={technician.busyTicket?.subject}
                            >
                                {technician.busyTicket
                                    ? queueNumberLabel(
                                          technician.busyTicket.code,
                                          technician.busyTicket.number,
                                      )
                                    : '–'}
                            </td>
                            <td className="px-3 py-2 text-right">
                                <span
                                    className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                        technician.busyTicket
                                            ? 'bg-red-700 text-white'
                                            : 'bg-emerald-700 text-white'
                                    }`}
                                >
                                    {technician.busyTicket ? 'Working' : 'Free'}
                                </span>
                            </td>
                        </tr>
                    ))}

                    {technicians.length === 0 && (
                        <tr>
                            <td colSpan={3} className="px-3 py-6 text-center text-slate-500">
                                No IT technicians found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}

function QueueRow({ ticket }: { ticket: QueueTicket }) {
    const dateLabel = queueDateLabel(ticket.queueDate);
    const meta = ticket.department ? `${ticket.department} · ${ticket.requester}` : ticket.requester;
    const metaTitle = `${ticket.department ?? 'No department'} · ${ticket.requester}`;

    return (
        <tr data-ticket-id={ticket.id}>
            <td className="py-2 pr-3">
                <span className="inline-grid min-w-10 place-items-center whitespace-nowrap rounded-lg bg-brand-900 px-1.5 py-1 text-base font-black text-white tabular-nums">
                    {queueNumberLabel(ticket.code, ticket.number)}
                </span>
            </td>
            <td className="py-2 pr-3">
                <div className="flex min-w-0 items-center gap-2">
                    <p className="min-w-0 truncate font-medium" title={ticket.subject}>
                        {ticket.subject}
                    </p>
                    {ticket.status === 'Hold' && (
                        <span className="shrink-0 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-red-800 ring-1 ring-red-200">
                            Hold
                        </span>
                    )}
                </div>
            </td>
            <td className="truncate py-2 pr-3 text-sm text-slate-500" title={metaTitle}>
                {meta}
            </td>
            <td className={`whitespace-nowrap py-2 pr-3 font-semibold ${PRIORITY_COLOR[ticket.priority] ?? 'text-slate-500'}`}>
                {ticket.priority}
            </td>
            <td className="whitespace-nowrap py-2 pr-3 text-right text-sm tabular-nums text-slate-500">
                {dateLabel ? `${dateLabel} · ` : ''}
                {ticket.ageDays > 0 ? `${ticket.ageDays}d` : 'Today'}
            </td>
        </tr>
    );
}
