import { Head } from '@inertiajs/react';
import { type ReactNode } from 'react';
import AppLayout from '../../layouts/AppLayout';
import InfoItem from '../../components/ui/InfoItem';
import LinkButton from '../../components/ui/LinkButton';
import { formatDate, formatDateTime } from '../../lib/dates';
import { roleLabel, statusLabel } from '../../lib/labels';
import { initialsOf } from '../../lib/text';

type Profile = {
    id: number;
    name: string;
    username: string;
    email: string | null;
    phone: string | null;
    site: string | null;
    nik: string | null;
    avatar: string | null;
    role: string | null;
    status: string;
    department: string | null;
    division: string | null;
    grade: string | null;
    position: string | null;
    employeeStatus: string | null;
    joinedAt: string | null;
    leaderNik: string | null;
    createdAt: string | null;
};

type ProfilePageProps = {
    profile: Profile;
    canManageUsers: boolean;
};

export default function Edit({ profile, canManageUsers }: ProfilePageProps) {
    const initials = initialsOf(profile.name);

    const meta = [
        profile.department,
        profile.site,
        profile.division,
        profile.employeeStatus,
    ].filter((value): value is string => Boolean(value && value.trim() !== ''));

    return (
        <>
            <Head title="My profile" />

            <AppLayout>
                <div className="flex min-h-full w-full flex-col gap-5">
                    <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                        <div className="relative h-36 overflow-hidden bg-gradient-to-br from-brand-600 via-brand-900 to-brand-600 sm:h-44">
                            <div
                                aria-hidden="true"
                                className="absolute -left-8 top-4 size-40 rounded-full bg-white/10 blur-2xl"
                            />
                            <div
                                aria-hidden="true"
                                className="absolute -top-10 right-8 size-48 rounded-full bg-white/10 blur-2xl"
                            />
                            <div
                                aria-hidden="true"
                                className="absolute -bottom-12 right-1/3 size-36 rounded-full bg-white/10 blur-xl"
                            />

                            <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white ring-1 ring-white/30 backdrop-blur-sm">
                                <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-300" />
                                {statusLabel(profile.status)}
                            </span>
                        </div>

                        <div className="px-5 pb-6 sm:px-8 sm:pb-8">
                            <div className="relative z-10 -mt-12 flex flex-wrap items-end justify-between gap-4 sm:-mt-14">
                                {profile.avatar ? (
                                    <img
                                        src={profile.avatar}
                                        alt={`Profile photo of ${profile.name}`}
                                        width={112}
                                        height={112}
                                        className="size-24 rounded-full object-cover ring-4 ring-white sm:size-28"
                                    />
                                ) : (
                                    <span
                                        aria-hidden="true"
                                        className="grid size-24 place-items-center rounded-full bg-brand-900 text-2xl font-semibold text-white ring-4 ring-white sm:size-28"
                                    >
                                        {initials}
                                    </span>
                                )}

                                {canManageUsers && (
                                    <LinkButton href="/user-management">Manage users</LinkButton>
                                )}
                            </div>

                            <h1 className="mt-4 truncate text-2xl font-semibold text-brand-900 sm:text-3xl">
                                {profile.name}
                            </h1>
                            <p className="mt-1 text-sm text-slate-600">
                                {profile.position ?? 'Employee'} · {roleLabel(profile.role)} · @{profile.username}
                            </p>

                            {meta.length > 0 && (
                                <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                                    {meta.map((item) => (
                                        <li key={item} className="flex items-center gap-1.5">
                                            <span aria-hidden="true" className="size-1 rounded-full bg-slate-400" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            )}

                            <dl className="mt-6 grid grid-cols-2 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50/60 sm:grid-cols-4 sm:divide-x sm:divide-slate-200">
                                <InfoItem variant="stat" label="Join date" value={profile.joinedAt ? formatDate(profile.joinedAt) : null} />
                                <InfoItem variant="stat" label="Grade" value={profile.grade} />
                                <InfoItem variant="stat" label="NIK" value={profile.nik} />
                                <InfoItem variant="stat" label="Member since" value={formatDateTime(profile.createdAt)} />
                            </dl>
                        </div>
                    </article>

                    <section
                        aria-labelledby="personal-information-heading"
                        className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm shadow-brand-900/5 sm:p-6"
                    >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h2 id="personal-information-heading" className="text-sm font-semibold text-brand-900">
                                Personal information
                            </h2>
                            <p className="text-xs text-slate-500">Read-only. Contact IT to change your data.</p>
                        </div>

                        <div className="mt-5 space-y-6">
                            <Group title="Identity">
                                <InfoItem label="Full name" value={profile.name} />
                                <InfoItem label="Username" value={`@${profile.username}`} />
                                <InfoItem label="Type role" value={roleLabel(profile.role)} />
                                <InfoItem label="NIK" value={profile.nik} />
                            </Group>

                            <Group title="Contact">
                                <InfoItem label="Email" value={profile.email} />
                                <InfoItem label="Phone" value={profile.phone} />
                                <InfoItem label="Site" value={profile.site} />
                            </Group>

                            <Group title="Work information">
                                <InfoItem label="Department" value={profile.department} />
                                <InfoItem label="Division" value={profile.division} />
                                <InfoItem label="Position" value={profile.position} />
                                <InfoItem label="Employee status" value={profile.employeeStatus} />
                                <InfoItem
                                    label="Join date"
                                    value={profile.joinedAt ? formatDate(profile.joinedAt) : null}
                                />
                                <InfoItem label="Leader NIK" value={profile.leaderNik} />
                                <InfoItem label="Grade" value={profile.grade} />
                            </Group>

                            <Group title="Account">
                                <InfoItem label="Status" value={statusLabel(profile.status)} />
                                <InfoItem label="Member since" value={formatDateTime(profile.createdAt)} />
                            </Group>
                        </div>
                    </section>
                </div>
            </AppLayout>
        </>
    );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-brand-600">{title}</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
        </div>
    );
}
