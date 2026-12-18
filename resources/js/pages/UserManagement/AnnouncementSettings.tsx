import { Head, useForm } from '@inertiajs/react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import BackButton from '../../components/BackButton';
import RequiredMark from '../../components/RequiredMark';
import Button from '../../components/ui/Button';
import SelectField from '../../components/ui/SelectField';
import { SpeakerIcon } from '../../components/ui/icons';
import { textareaClass as baseTextareaClass } from '../../lib/styles';
import { cn } from '../../lib/utils';
import AppLayout from '../../layouts/AppLayout';

type Voice = {
    file: string;
    size: number;
    active: boolean;
};

type Props = {
    template: string;
    defaultTemplate: string;
    reminderTemplate: string;
    defaultReminderTemplate: string;
    placeholderGroups: Array<{ label: string; items: Record<string, string> }>;
    voices: Voice[];
    activeVoice: string | null;
    voicesDir: string;
    maxUploadKb: number;
    ttsAvailable: boolean;
};

type TemplateField = 'template' | 'reminder_template';

type FieldConfig = {
    key: TemplateField;
    label: string;
    hint: string;
    defaultText: string;
};

// Sample values for the preview, not a real ticket.
const SAMPLE: Record<string, string> = {
    nomor: '12',
    trisco: '2-071226085403',
    judul: 'Troubleshoot Hardware',
    kategori: 'Troubleshoot Hardware',
    status: 'In Progress',
    prioritas: 'High',
    device: 'MOBILE',
    site: 'T2',
    pemohon: 'Siti Rahma',
    bagian: 'IT',
    divisi: 'Network',
    keluhan: 'Layar touchscreen error',
    extensi: '1234',
    ip: '10.0.0.5',
    pic: 'TRISCO 2',
    edp: 'edp.albiru',
    petugas: 'Budi Santoso',
    tanggal_issue: '7 Dec 2026',
    tanggal_respon: '8 Dec 2026',
    tanggal_selesai: '-',
    log: 'Done - file belum di extract',
};

const TOKEN_PATTERN = /\{([a-z_]+)\}/gi;

function renderPreview(template: string): string {
    return template
        .replace(TOKEN_PATTERN, (token, key: string) =>
            Object.hasOwn(SAMPLE, key.toLowerCase()) ? SAMPLE[key.toLowerCase()] : token,
        )
        .replace(/\s+/g, ' ')
        .trim();
}

function unknownPlaceholders(
    template: string,
    entries: Array<[string, string]>,
): string[] {
    const known = new Set(entries.map(([token]) => token));
    const found = template.match(TOKEN_PATTERN) ?? [];

    return [...new Set(found.map((token) => token.toLowerCase()))].filter(
        (token) => !known.has(token),
    );
}

function formatSize(bytes: number): string {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type PreviewState = 'idle' | 'loading' | 'playing';

const textareaClass = cn(
    baseTextareaClass,
    'mt-1.5 min-h-32 resize-none px-3.5 leading-relaxed text-slate-800 focus:ring-brand-600/25 @min-[56rem]:min-h-28 @min-[56rem]:flex-1',
);

const fileInputClass =
    'mt-1.5 w-full rounded-xl border border-brand-600 bg-white px-4 py-2 text-sm text-slate-800 outline-none transition file:mr-3 file:rounded-full file:border-0 file:bg-brand-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:border-brand-900 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/25';

export default function AnnouncementSettings({
    template,
    defaultTemplate,
    reminderTemplate,
    defaultReminderTemplate,
    placeholderGroups,
    voices,
    activeVoice,
    voicesDir,
    maxUploadKb,
    ttsAvailable,
}: Props) {
    const fields: FieldConfig[] = [
        { key: 'template', label: 'Incoming ticket', hint: 'Read aloud when a ticket arrives or changes status.', defaultText: defaultTemplate },
        { key: 'reminder_template', label: 'Unclaimed reminder', hint: 'Read aloud once a day (at most 3 days) while a ticket stays unclaimed.', defaultText: defaultReminderTemplate },
    ];

    const form = useForm({
        template,
        reminder_template: reminderTemplate,
    });
    const voiceForm = useForm({ voice: activeVoice ?? '' });
    const uploadForm = useForm<{ model: File | null; config: File | null }>({
        model: null,
        config: null,
    });
    const [activeField, setActiveField] = useState<TemplateField>('template');
    const [saved, setSaved] = useState({ template, reminder_template: reminderTemplate });
    const textarea = useRef<HTMLTextAreaElement | null>(null);
    const previewAudio = useRef<HTMLAudioElement | null>(null);
    const [previewState, setPreviewState] = useState<PreviewState>('idle');
    const [previewError, setPreviewError] = useState<string | null>(null);

    const activeConfig = fields.find((field) => field.key === activeField) ?? fields[0];
    const preview = renderPreview(form.data[activeField]);
    const placeholderItems = placeholderGroups.flatMap((group) => Object.entries(group.items));
    const unknown = unknownPlaceholders(form.data[activeField], placeholderItems);
    const canPlay = ttsAvailable && Boolean(voiceForm.data.voice) && preview.length > 0;
    const uploadError = uploadForm.errors.model ?? uploadForm.errors.config;

    // After an upload the active voice changes; keep the dropdown in sync.
    useEffect(() => {
        if (activeVoice) {
            voiceForm.setData('voice', activeVoice);
            voiceForm.setDefaults('voice', activeVoice);
        }
        // voiceForm is intentionally left out of the dependencies to avoid a loop.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeVoice]);

    useEffect(() => {
        return () => {
            const audio = previewAudio.current;
            audio?.pause();

            if (audio?.src.startsWith('blob:')) {
                URL.revokeObjectURL(audio.src);
            }
        };
    }, []);

    const focusTextareaAtEnd = () => {
        window.requestAnimationFrame(() => {
            const node = textarea.current;

            if (!node) {
                return;
            }

            node.focus();
            node.setSelectionRange(node.value.length, node.value.length);
        });
    };

    const selectField = (field: TemplateField) => {
        setActiveField(field);
        focusTextareaAtEnd();
    };

    const insertPlaceholder = (placeholder: string) => {
        const field = activeField;
        const current = form.data[field];
        const node = textarea.current;
        const editing = node !== null && document.activeElement === node;
        const start = editing ? (node.selectionStart ?? current.length) : current.length;
        const end = editing ? (node.selectionEnd ?? current.length) : current.length;
        const next = current.slice(0, start) + placeholder + current.slice(end);

        form.setData(field, next);

        window.requestAnimationFrame(() => {
            if (!node) {
                return;
            }

            node.focus();
            node.setSelectionRange(start + placeholder.length, start + placeholder.length);
        });
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const cleaned = {
            template: form.data.template.trim(),
            reminder_template: form.data.reminder_template.trim(),
        };

        form.transform(() => cleaned);
        form.patch('/user-management/announcement', {
            preserveScroll: true,
            onSuccess: () => {
                form.clearErrors();
                form.setData(cleaned);
                form.setDefaults(cleaned);
                setSaved(cleaned);
            },
        });
    };

    const saveVoice = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        voiceForm.patch('/user-management/announcement/voice', {
            preserveScroll: true,
            onSuccess: () => voiceForm.clearErrors(),
        });
    };

    const uploadVoice = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        uploadForm.post('/user-management/announcement/voice', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                uploadForm.reset();
                uploadForm.clearErrors();
            },
        });
    };

    const playTest = async () => {
        if (previewState !== 'idle') {
            const audio = previewAudio.current;
            audio?.pause();

            if (audio?.src.startsWith('blob:')) {
                URL.revokeObjectURL(audio.src);
            }

            previewAudio.current = null;
            setPreviewState('idle');

            return;
        }

        if (!voiceForm.data.voice) {
            setPreviewError('Select a voice pack before playing a test.');

            return;
        }

        if (!preview) {
            setPreviewError('Add notification text before playing a test.');

            return;
        }

        setPreviewError(null);
        setPreviewState('loading');
        previewAudio.current?.pause();

        try {
            const token =
                document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '';
            const response = await fetch('/user-management/announcement/preview', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'audio/wav',
                    'X-CSRF-TOKEN': token,
                },
                body: JSON.stringify({ voice: voiceForm.data.voice, text: preview }),
            });

            if (!response.ok) {
                throw new Error(`Preview failed with ${response.status}`);
            }

            const url = URL.createObjectURL(await response.blob());
            const audio = new Audio(url);
            previewAudio.current = audio;

            audio.onplaying = () => setPreviewState('playing');
            audio.onended = () => {
                URL.revokeObjectURL(url);
                setPreviewState('idle');
            };
            audio.onerror = () => {
                URL.revokeObjectURL(url);
                setPreviewState('idle');
                setPreviewError('The test audio could not be played. Try again.');
            };

            await audio.play();
        } catch {
            setPreviewState('idle');
            setPreviewError(
                'The test audio could not be generated. Check the selected voice pack and text-to-speech setup.',
            );
        }
    };

    return (
        <>
            <Head title="Ticket notification text" />

            <AppLayout contentClassName="no-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8">
                <div className="flex h-full min-h-0 w-full flex-col gap-3 @container">
                    <div className="flex min-w-0 items-center gap-3">
                        <BackButton href="/settings" label="Back to settings" />
                        <div className="min-w-0">
                            <h1 className="text-xl font-semibold text-brand-900">Ticket notification text</h1>
                            <p className="max-w-2xl text-sm text-slate-700">
                                Edit what is spoken when a ticket arrives or changes status, and manage
                                the announcement voice.
                            </p>
                        </div>
                    </div>

                    <div className="grid min-h-0 flex-1 items-stretch gap-3 @min-[56rem]:grid-cols-[minmax(0,1fr)_20rem]">
                            <form
                                onSubmit={submit}
                                className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-brand-300/60 bg-white/85 shadow-none"
                            >
                                <div className="border-b border-brand-100 p-1.5">
                                    <div
                                        role="group"
                                        aria-label="Notification text"
                                        className="flex gap-1 rounded-xl bg-brand-100/80 p-1"
                                    >
                                        {fields.map((field) => {
                                            const active = field.key === activeField;
                                            const dirty = form.data[field.key] !== saved[field.key];

                                            return (
                                                <button
                                                    key={field.key}
                                                    type="button"
                                                    aria-pressed={active}
                                                    onClick={() => selectField(field.key)}
                                                    className={[
                                                        'inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 sm:text-sm',
                                                        active
                                                            ? 'bg-white text-brand-900 shadow-sm'
                                                            : 'text-slate-700 hover:text-brand-900',
                                                    ].join(' ')}
                                                >
                                                    <span className="truncate">{field.label}</span>
                                                    {form.errors[field.key] ? (
                                                        <span
                                                            aria-hidden="true"
                                                            className="size-1.5 shrink-0 rounded-full bg-red-600"
                                                        />
                                                    ) : (
                                                        dirty && (
                                                            <span
                                                                aria-hidden="true"
                                                                className="size-1.5 shrink-0 rounded-full bg-brand-600"
                                                            />
                                                        )
                                                    )}
                                                    {form.errors[field.key] ? (
                                                        <span className="sr-only">(has an error)</span>
                                                    ) : (
                                                        dirty && <span className="sr-only">(unsaved changes)</span>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex flex-col gap-2.5 p-3 sm:p-4 @min-[56rem]:min-h-0 @min-[56rem]:flex-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex min-w-0 flex-1 items-center gap-2">
                                            <label
                                                htmlFor="placeholder-picker"
                                                className="shrink-0 text-xs font-medium text-slate-600"
                                            >
                                                Placeholder
                                            </label>
                                            <SelectField
                                                id="placeholder-picker"
                                                className="min-w-0 max-w-72 flex-1"
                                                value=""
                                                onChange={(value) => insertPlaceholder(value)}
                                                placeholder="Insert at cursor…"
                                                options={placeholderGroups.flatMap((group) =>
                                                    Object.entries(group.items).map(([placeholder, description]) => ({
                                                        value: placeholder,
                                                        label: `${placeholder} · ${description}`,
                                                        group: group.label,
                                                    })),
                                                )}
                                            />
                                        </div>

                                        <div className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
                                            <span id="notification-text-count" className="tabular-nums">
                                                {form.data[activeField].length}/500
                                            </span>
                                            <span aria-hidden="true">·</span>
                                            <button
                                                type="button"
                                                onClick={() => form.setData(activeField, activeConfig.defaultText)}
                                                className="inline-flex min-h-11 items-center rounded-full px-3 font-medium text-brand-900 transition hover:bg-brand-100/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                            >
                                                Reset to default
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex flex-col @min-[56rem]:flex-1">
                                        <label
                                            htmlFor="notification-text"
                                            className="text-sm font-medium text-slate-700"
                                        >
                                            Spoken text
                                            <RequiredMark />
                                        </label>

                                        <textarea
                                            id="notification-text"
                                            ref={textarea}
                                            maxLength={500}
                                            value={form.data[activeField]}
                                            onChange={(event) => form.setData(activeField, event.target.value)}
                                            aria-invalid={form.errors[activeField] ? true : undefined}
                                            aria-describedby={`${form.errors[activeField] ? 'notification-text-error' : 'notification-text-hint'} notification-text-count`}
                                            className={`${textareaClass} ${form.errors[activeField] ? 'border-red-500 focus:border-red-500 focus:ring-red-500/25' : ''}`}
                                        />

                                        {form.errors[activeField] ? (
                                            <p id="notification-text-error" role="alert" className="mt-1.5 text-xs text-red-600">
                                                {form.errors[activeField]}
                                            </p>
                                        ) : (
                                            <p id="notification-text-hint" className="mt-1.5 text-xs text-slate-500">
                                                {activeConfig.hint}
                                            </p>
                                        )}
                                    </div>

                                    {unknown.length > 0 && (
                                        <p aria-live="polite" className="text-xs text-amber-700">
                                            Unknown placeholder{unknown.length > 1 ? 's' : ''}:{' '}
                                            <span className="font-mono">{unknown.join(', ')}</span>. Unlisted
                                            tokens are read aloud exactly as typed.
                                        </p>
                                    )}

                                    <div className="rounded-xl border border-brand-300/60 bg-brand-50/80 p-2.5">
                                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                                            <p className="text-xs font-medium text-slate-600">
                                                Preview
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                Sample ticket #12, spoken as written.
                                            </p>
                                        </div>
                                        <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-700">
                                            {preview || 'Nothing will be read aloud. Add text above.'}
                                        </p>
                                    </div>
                                </div>

                                <div className="border-t border-brand-100">
                                    {previewError && (
                                        <p role="alert" className="px-4 pt-3 text-xs text-red-600 sm:px-5">
                                            {previewError}
                                        </p>
                                    )}
                                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 sm:px-4">
                                        <p aria-live="polite" className="text-xs text-slate-500">
                                            {form.processing
                                                ? 'Saving text…'
                                                : form.isDirty
                                                  ? 'Unsaved changes'
                                                  : 'All changes saved'}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                onClick={playTest}
                                                disabled={previewState === 'loading' || (previewState === 'idle' && !canPlay)}
                                                title={
                                                    previewState === 'playing'
                                                        ? 'Stop the test audio'
                                                        : ttsAvailable
                                                          ? 'Play the preview with the selected voice'
                                                          : 'Text-to-speech is not available on this server.'
                                                }
                                            >
                                                <SpeakerIcon />
                                                {previewState === 'loading'
                                                    ? 'Preparing…'
                                                    : previewState === 'playing'
                                                      ? 'Stop test'
                                                      : 'Play test'}
                                            </Button>
                                            <Button
                                                type="submit"
                                                disabled={form.processing || !form.isDirty}
                                            >
                                                {form.processing ? 'Saving...' : 'Save text'}
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </form>

                            <aside className="flex flex-col gap-2.5 self-start rounded-2xl border border-brand-300/60 bg-white/85 p-3 shadow-none sm:p-4 @min-[56rem]:min-h-0 @min-[56rem]:self-stretch @min-[56rem]:overflow-y-auto">
                                <div>
                                    <h2 className="text-base font-semibold text-brand-900">Announcement voice</h2>
                                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                        Every announcement on this server is spoken with the selected voice
                                        pack.
                                    </p>
                                </div>

                                <form onSubmit={saveVoice} className="flex flex-col gap-2">
                                    <label htmlFor="announcement-voice" className="text-sm font-medium text-brand-900">
                                        Voice pack
                                    </label>

                                    {voices.length > 0 ? (
                                        <>
                                            <SelectField
                                                id="announcement-voice"
                                                value={voiceForm.data.voice}
                                                onChange={(value) => voiceForm.setData('voice', value)}
                                                options={voices.map((voice) => ({
                                                    value: voice.file,
                                                    label: `${voice.file} (${formatSize(voice.size)})`,
                                                }))}
                                            />

                                            <p className="text-xs text-slate-500">
                                                Play test uses this selection before you save it.
                                            </p>

                                            {voiceForm.errors.voice && (
                                                <p role="alert" className="text-xs text-red-600">
                                                    {voiceForm.errors.voice}
                                                </p>
                                            )}

                                            <div>
                                                <Button
                                                    type="submit"
                                                    disabled={voiceForm.processing || !voiceForm.isDirty}
                                                >
                                                    {voiceForm.processing ? 'Saving...' : 'Use this voice'}
                                                </Button>
                                            </div>
                                        </>
                                    ) : (
                                        <p className="text-sm text-amber-700">
                                            No voice pack installed yet. Upload one below.
                                        </p>
                                    )}
                                </form>

                                {!ttsAvailable && (
                                    <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
                                        Text-to-speech is not available on this server. The text can still
                                        be saved, but no test audio will play.
                                    </p>
                                )}

                                <div className="border-t border-brand-100 pt-3">
                                    <h3 className="text-sm font-medium text-brand-900">
                                        Upload a voice pack
                                    </h3>

                                    <div className="mt-2">
                                        <p className="text-xs leading-relaxed text-slate-600">
                                            Piper format: one <span className="font-mono">.onnx</span> file and
                                            one <span className="font-mono">.onnx.json</span> file (model up to{' '}
                                            {Math.round(maxUploadKb / 1024)} MB). Voice packs are available on
                                            Hugging Face <span className="font-mono">rhasspy/piper-voices</span>.
                                        </p>

                                        <form onSubmit={uploadVoice} className="mt-2.5 flex flex-col gap-2.5">
                                            <label className="text-sm font-medium text-brand-900">
                                                Model file (.onnx)
                                                <input
                                                    type="file"
                                                    accept=".onnx"
                                                    onChange={(event) =>
                                                        uploadForm.setData('model', event.target.files?.[0] ?? null)
                                                    }
                                                    className={fileInputClass}
                                                />
                                            </label>
                                            <label className="text-sm font-medium text-brand-900">
                                                Config file (.onnx.json)
                                                <input
                                                    type="file"
                                                    accept=".json"
                                                    onChange={(event) =>
                                                        uploadForm.setData('config', event.target.files?.[0] ?? null)
                                                    }
                                                    className={fileInputClass}
                                                />
                                            </label>

                                            {uploadError && (
                                                <p role="alert" className="text-xs text-red-600">
                                                    {uploadError}
                                                </p>
                                            )}

                                            <div>
                                                <Button
                                                    type="submit"
                                                    disabled={uploadForm.processing}
                                                >
                                                    {uploadForm.processing ? 'Uploading...' : 'Upload and activate'}
                                                </Button>
                                            </div>
                                        </form>
                                    </div>
                                </div>

                                <p className="text-xs leading-relaxed text-slate-600">
                                    Voice packs can also be placed manually in{' '}
                                    <span className="break-all font-mono">{voicesDir}</span> as{' '}
                                    <span className="font-mono">name.onnx</span> +{' '}
                                    <span className="font-mono">name.onnx.json</span>.
                                </p>
                            </aside>
                        </div>
                </div>
            </AppLayout>
        </>
    );
}
