import { type ReactNode } from 'react';
import { formatDate, formatDateTime } from '../lib/dates';
import { roleLabel, statusLabel } from '../lib/labels';
import { initialsOf } from '../lib/text';

export type UserProfileCardData = {
    name: string;
    username: string;
    avatar?: string | null;
    role: string | null;
    department?: string | null;
    site?: string | null;
    email?: string | null;
    phone?: string | null;
    nik?: string | null;
    grade?: string | null;
    status?: string | null;
    joinedAt?: string | null;
    createdAt?: string | null;
};

type Props = {
    user: UserProfileCardData;
    action?: ReactNode;
};

/**
 * Versi kecil dari hero card Profile, dipakai di dalam popup.
 */
export default function UserProfileCard({ user, action }: Props) {
    const initials = initialsOf(user.name);

    const meta = [user.department, user.site].filter((value): value is string => Boolean(value));

    const stats = [
        user.joinedAt !== undefined
            ? { label: 'Join date', value: user.joinedAt ? formatDate(user.joinedAt) : null }
            : null,
        user.grade !== undefined ? { label: 'Grade', value: user.grade } : null,
        user.nik !== undefined ? { label: 'NIK', value: user.nik } : null,
        user.createdAt !== undefined
            ? { label: 'Member since', value: user.createdAt ? formatDateTime(user.createdAt) : null }
            : null,
    ].filter((stat): stat is { label: string; value: string | null } => stat !== null);

    const contacts = [
        user.email !== undefined ? { label: 'Email', value: user.email } : null,
        user.phone !== undefined ? { label: 'Phone', value: user.phone } : null,
    ].filter((contact): contact is { label: string; value: string | null } => contact !== null);

    const statsColumns =
        stats.length >= 4 ? 'sm:grid-cols-4' : stats.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2';

    return (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
            <div className="relative h-16 overflow-hidden bg-gradient-to-br from-brand-600 via-brand-900 to-brand-600 sm:h-20">
                <div
                    aria-hidden="true"
                    className="absolute -left-6 top-0 size-24 rounded-full bg-white/10 blur-xl"
                />
                <div
                    aria-hidden="true"
                    className="absolute -top-6 right-6 size-28 rounded-full bg-white/10 blur-xl"
                />

                {user.status && (
                    <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white ring-1 ring-white/30 backdrop-blur-sm">
                        <span aria-hidden="true" className="size-1 rounded-full bg-emerald-300" />
                        {statusLabel(user.status)}
                    </span>
                )}
            </div>

            <div className="px-4 pb-4">
                <div className="relative z-10 -mt-8 flex flex-wrap items-end justify-between gap-2">
                    {user.avatar ? (
                        <img
                            src={user.avatar}
                            alt={`Profile photo of ${user.name}`}
                            width={64}
                            height={64}
                            className="size-16 rounded-full object-cover ring-4 ring-white"
                        />
                    ) : (
                        <span
                            aria-hidden="true"
                            className="grid size-16 place-items-center rounded-full bg-brand-900 text-lg font-semibold text-white ring-4 ring-white"
                        >
                            {initials}
                        </span>
                    )}

                    {action}
                </div>

                <h3 className="mt-2 truncate text-base font-semibold text-brand-900 sm:text-lg">
                    {user.name}
                </h3>
                <p className="text-xs text-slate-600">
                    {roleLabel(user.role)} · @{user.username}
                </p>
                {meta.length > 0 && <p className="mt-0.5 text-xs text-slate-500">{meta.join(' · ')}</p>}

                {stats.length > 0 && (
                    <dl
                        className={`mt-3 grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/60 sm:divide-x sm:divide-slate-200 ${statsColumns}`}
                    >
                        {stats.map((stat) => (
                            <div key={stat.label} className="min-w-0 px-2.5 py-2">
                                <dt className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                                    {stat.label}
                                </dt>
                                <dd
                                    className="mt-0.5 truncate text-xs font-semibold text-brand-900"
                                    title={stat.value ?? undefined}
                                >
                                    {stat.value && stat.value.trim() !== '' ? stat.value : 'Not set'}
                                </dd>
                            </div>
                        ))}
                    </dl>
                )}

                {contacts.length > 0 && (
                    <div className={`mt-2 grid gap-2 ${contacts.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                        {contacts.map((contact) => (
                            <div
                                key={contact.label}
                                className="min-w-0 rounded-xl border border-slate-200 px-2.5 py-2"
                            >
                                <p className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                                    {contact.label}
                                </p>
                                <p className="mt-0.5 break-words text-xs font-medium text-brand-900">
                                    {contact.value && contact.value.trim() !== '' ? contact.value : 'Not set'}
                                </p>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
