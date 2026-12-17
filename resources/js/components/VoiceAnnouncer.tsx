import { usePage } from '@inertiajs/react';
import { useCallback, useEffect, useRef, useState } from 'react';

export type AnnouncementItem = {
    /** Kunci unik agar pengumuman yang sama tidak diputar dua kali. */
    key: string;
    audioUrl: string | null;
    text: string;
};

type VoiceAnnouncerProps = {
    items: AnnouncementItem[];
    enabled?: boolean;
    className?: string;
};

type Phase = 'idle' | 'chime' | 'speaking';

// Nama suara wanita yang umum tersedia, dipakai sebagai cadangan browser.
const FEMALE_VOICE_HINTS = [
    'damayanti',
    'gadis',
    'google bahasa indonesia',
    'female',
    'wanita',
    'perempuan',
    'siti',
    'dewi',
    'ayu',
    'putri',
    'susan',
    'hazel',
    'zira',
    'aria',
    'jenny',
    'samantha',
    'karen',
    'moira',
    'tessa',
    'fiona',
    'serena',
    'allison',
    'ava',
    'victoria',
    'emma',
    'salli',
    'joanna',
    'amy',
];

const MALE_VOICE_HINTS = [
    'andika',
    'ardi',
    'male',
    'pria',
    'george',
    'david',
    'mark',
    'daniel',
    'alex',
    'fred',
];

function isFemaleVoice(voice: SpeechSynthesisVoice): boolean {
    const name = voice.name.toLowerCase();

    return (
        FEMALE_VOICE_HINTS.some((hint) => name.includes(hint)) &&
        !MALE_VOICE_HINTS.some((hint) => name.includes(hint))
    );
}

function isMaleVoice(voice: SpeechSynthesisVoice): boolean {
    const name = voice.name.toLowerCase();

    return MALE_VOICE_HINTS.some((hint) => name.includes(hint));
}

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
    const indonesianVoices = voices.filter((voice) =>
        voice.lang.toLowerCase().startsWith('id'),
    );

    if (indonesianVoices.length > 0) {
        return (
            indonesianVoices.find(isFemaleVoice) ??
            indonesianVoices.find((voice) => !isMaleVoice(voice)) ??
            indonesianVoices[0]
        );
    }

    return voices.find(isFemaleVoice) ?? null;
}

/**
 * Tunggu audio siap diputar, dengan batas waktu supaya antrian tidak macet.
 */
function waitForAudio(audio: HTMLAudioElement, timeoutMs: number): Promise<boolean> {
    if (audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
        return Promise.resolve(true);
    }

    return new Promise((resolve) => {
        let settled = false;

        const finish = (ok: boolean) => {
            if (settled) {
                return;
            }

            settled = true;
            audio.removeEventListener('canplaythrough', onReady);
            audio.removeEventListener('error', onError);
            window.clearTimeout(timer);
            resolve(ok);
        };

        const onReady = () => finish(true);
        const onError = () => finish(false);
        const timer = window.setTimeout(() => finish(false), timeoutMs);

        audio.addEventListener('canplaythrough', onReady);
        audio.addEventListener('error', onError);
    });
}

/**
 * Memutar pengumuman satu per satu: bel pembuka, lalu suara TTS.
 * Memakai audio Piper dari server bila tersedia, lalu suara browser sebagai cadangan.
 */
export default function VoiceAnnouncer({ items, enabled = true, className }: VoiceAnnouncerProps) {
    const { notificationSound } = usePage<{ notificationSound: string | null }>().props;
    const queue = useRef<AnnouncementItem[]>([]);
    const played = useRef<Set<string>>(new Set());
    const draining = useRef(false);
    const cancelled = useRef(false);
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const tonesRef = useRef<OscillatorNode[]>([]);
    const [unlocked, setUnlocked] = useState(false);
    const [phase, setPhase] = useState<Phase>('idle');

    // Bel pembuka dua nada, seperti pengeras suara bank atau rumah sakit.
    const playChime = useCallback(async () => {
        // Nada notifikasi dari public/sounds; bisa diganti dengan file sendiri.
        const played = notificationSound
            ? await new Promise<boolean>((resolve) => {
                  const audio = new Audio(notificationSound);
                  audio.volume = 0.9;

                  let settled = false;
                  const finish = (ok: boolean) => {
                      if (!settled) {
                          settled = true;
                          resolve(ok);
                      }
                  };

                  audio.onended = () => finish(true);
                  audio.onerror = () => finish(false);

                  void audio
                      .play()
                      .then(() => {
                          // Jaring pengaman bila event ended tidak terpanggil.
                          window.setTimeout(() => finish(true), 1500);
                      })
                      .catch(() => finish(false));
              })
            : false;

        if (played) {
            return;
        }

        // Cadangan: nada sintetis bila file tidak bisa diputar.
        const AudioContextClass =
            window.AudioContext ??
            (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

        if (!AudioContextClass) {
            return;
        }

        const context = audioContextRef.current ?? new AudioContextClass();
        audioContextRef.current = context;

        if (context.state === 'suspended') {
            // Tanpa interaksi pengguna, resume() bisa menggantung. Jangan sampai
            // bel menahan pengumuman: tunggu sebentar, lalu lanjut tanpa bel.
            await Promise.race([
                context.resume().catch(() => undefined),
                new Promise((resolve) => window.setTimeout(resolve, 400)),
            ]);
        }

        if (context.state !== 'running') {
            return;
        }

        const start = context.currentTime + 0.05;

        const ring = (frequency: number, offset: number, duration: number) => {
            const oscillator = context.createOscillator();
            const gain = context.createGain();

            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(frequency, start + offset);

            gain.gain.setValueAtTime(0.0001, start + offset);
            gain.gain.exponentialRampToValueAtTime(0.22, start + offset + 0.03);
            gain.gain.exponentialRampToValueAtTime(0.0001, start + offset + duration);

            oscillator.connect(gain);
            gain.connect(context.destination);
            oscillator.start(start + offset);
            oscillator.stop(start + offset + duration + 0.05);
            tonesRef.current.push(oscillator);
        };

        ring(880, 0, 0.45);
        ring(659.25, 0.5, 0.7);

        await new Promise((resolve) => {
            window.setTimeout(resolve, 1400);
        });
    }, [notificationSound]);

    const speak = useCallback(
        (text: string) =>
            new Promise<void>((resolve) => {
                if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
                    resolve();

                    return;
                }

                const utterance = new SpeechSynthesisUtterance(text);
                const voice = pickVoice(window.speechSynthesis.getVoices());

                if (voice) {
                    utterance.voice = voice;
                }

                utterance.lang = voice?.lang ?? 'id-ID';
                utterance.rate = 0.9;
                utterance.pitch = 1;
                utterance.volume = 1;

                let settled = false;
                const finish = () => {
                    if (!settled) {
                        settled = true;
                        resolve();
                    }
                };

                utterance.onend = finish;
                utterance.onerror = finish;
                window.setTimeout(finish, 30000);

                window.speechSynthesis.cancel();
                window.speechSynthesis.speak(utterance);
            }),
        [],
    );

    const playItem = useCallback(
        async (item: AnnouncementItem) => {
            setPhase('chime');

            try {
                await playChime();
            } catch {
                // Bel gagal; pengumuman tetap dilanjutkan.
            }

            setPhase('speaking');

            if (item.audioUrl) {
                const audio = new Audio(item.audioUrl);
                audio.preload = 'auto';
                audioRef.current = audio;
                audio.load();

                const ready = await waitForAudio(audio, 20000);

                if (ready) {
                    const started = await new Promise<boolean>((resolve) => {
                        let settled = false;
                        const finish = (ok: boolean) => {
                            if (!settled) {
                                settled = true;
                                resolve(ok);
                            }
                        };

                        audio.onplaying = () => finish(true);
                        audio.onerror = () => finish(false);
                        void audio.play().catch(() => finish(false));
                        window.setTimeout(() => finish(false), 1500);
                    });

                    if (started) {
                        await new Promise<void>((resolve) => {
                            audio.onended = () => resolve();
                            audio.onerror = () => resolve();
                        });

                        audioRef.current = null;

                        return;
                    }
                }

                audio.pause();
                audioRef.current = null;
            }

            await speak(item.text);
        },
        [playChime, speak],
    );

    const drain = useCallback(async () => {
        if (draining.current) {
            return;
        }

        draining.current = true;

        while (queue.current.length > 0 && !cancelled.current) {
            const item = queue.current.shift();

            if (!item) {
                break;
            }

            try {
                await playItem(item);
            } catch {
                // Item gagal; lanjut ke pengumuman berikutnya.
            }
        }

        draining.current = false;

        if (!cancelled.current) {
            setPhase('idle');
        }
    }, [playItem]);

    useEffect(() => {
        for (const item of items) {
            if (played.current.has(item.key)) {
                continue;
            }

            played.current.add(item.key);
            queue.current.push(item);
        }

        void drain();
    }, [items, drain]);

    // Kebijakan autoplay browser: suara baru boleh setelah satu interaksi.
    useEffect(() => {
        const unlock = () => {
            setUnlocked(true);
            void audioContextRef.current?.resume().catch(() => undefined);
        };

        document.addEventListener('pointerdown', unlock, { once: true });
        document.addEventListener('keydown', unlock, { once: true });

        return () => {
            document.removeEventListener('pointerdown', unlock);
            document.removeEventListener('keydown', unlock);
        };
    }, []);

    useEffect(() => {
        cancelled.current = false;

        return () => {
            cancelled.current = true;
            queue.current = [];
            audioRef.current?.pause();
            window.speechSynthesis?.cancel();
            tonesRef.current.forEach((tone) => {
                try {
                    tone.stop();
                } catch {
                    // Oscillator sudah berhenti.
                }
            });
            tonesRef.current = [];
            void audioContextRef.current?.close();
            audioContextRef.current = null;
        };
    }, []);

    if (!enabled) {
        return null;
    }

    const label =
        phase === 'chime'
            ? 'Playing notification chime...'
            : phase === 'speaking'
              ? 'Announcing ticket...'
              : 'Ready to announce tickets';

    return (
        <div
            className={
                className ??
                'pointer-events-none fixed bottom-4 left-4 z-20 flex flex-col gap-1 text-xs text-brand-900'
            }
        >
            <div className="flex items-center gap-1.5" role="status" aria-live="polite">
                <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${
                        phase === 'idle' ? 'bg-slate-300' : 'bg-brand-600 animate-pulse'
                    }`}
                />
                <span className="font-medium">{label}</span>
            </div>
            {!unlocked && (
                <p className="text-[11px] text-amber-700">
                    Click anywhere once to enable sound.
                </p>
            )}
        </div>
    );
}
