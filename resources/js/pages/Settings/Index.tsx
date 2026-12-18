import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Megaphone, SlidersHorizontal, UserRound } from 'lucide-react';
import AppLayout from '../../layouts/AppLayout';

type SettingRow = {
    key: string;
    title: string;
    description: string;
    href: string;
    access: string;
};

type Props = {
    settings: SettingRow[];
};

function RowIcon({ name }: { name: string }) {
    const Icon =
        name === 'user-control'
            ? UserRound
            : name === 'announcement-text'
              ? Megaphone
              : SlidersHorizontal;

    return <Icon aria-hidden="true" className="size-5" />;
}

function ArrowIcon() {
    return (
        <ArrowRight
            aria-hidden="true"
            className="size-3.5 transition-transform group-hover:translate-x-0.5"
        />
    );
}

export default function Index({ settings }: Props) {
    return (
        <>
            <Head title="Setting" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-hidden p-4 sm:p-6 2xl:p-8">
                <div className="flex h-full w-full flex-col gap-4">
                    <div>
                        <h1 className="text-xl font-semibold text-brand-900">Setting</h1>
                        <p className="max-w-xl text-sm text-slate-700">
                            Administrator tools for users, departments, and ticket announcements.
                        </p>
                    </div>

                    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
                        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            {settings.map((setting) => (
                                <li key={setting.key}>
                                    <Link
                                        href={setting.href}
                                        className="group flex h-full flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5 transition hover:border-brand-600 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                    >
                                        <div className="flex items-start justify-between gap-3">
                                            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-900 ring-1 ring-brand-100">
                                                <RowIcon name={setting.key} />
                                            </span>
                                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                                                {setting.access}
                                            </span>
                                        </div>

                                        <div className="min-w-0">
                                            <h2 className="text-base font-semibold text-brand-900">
                                                {setting.title}
                                            </h2>
                                            <p className="mt-1 text-sm leading-relaxed text-slate-600">
                                                {setting.description}
                                            </p>
                                        </div>

                                        <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-brand-600">
                                            Open
                                            <ArrowIcon />
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            </AppLayout>
        </>
    );
}
