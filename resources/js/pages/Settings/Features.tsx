import { Head, router } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import BackButton from '../../components/BackButton';
import Modal from '../../components/Modal';
import UserProfileCard from '../../components/UserProfileCard';
import Button from '../../components/ui/Button';
import SelectField from '../../components/ui/SelectField';
import { roleLabel } from '../../lib/labels';
import { inputBase } from '../../lib/styles';

type Feature = { key: string; label: string };

type FeatureUser = {
    id: number;
    name: string;
    username: string;
    role: string | null;
    department: string | null;
    status: string;
    nik: string | null;
    email: string | null;
    phone: string | null;
    grade: string | null;
    features: string[];
    isSuperuser: boolean;
};

type Props = {
    users: FeatureUser[];
    features: Feature[];
    groups: Array<{ label: string; features: Feature[] }>;
    departments: Array<{ id: number; name: string }>;
    roles: string[];
};

// Aksen per grup fitur: header berwarna, kolom diberi tint sangat muda.
const GROUP_TONES = [
    { header: 'bg-brand-50 text-brand-900', cell: 'bg-brand-50/50' },
    { header: 'bg-amber-50 text-amber-800', cell: 'bg-amber-50/40' },
    { header: 'bg-slate-100 text-slate-600', cell: 'bg-slate-50' },
];

export default function Features({ users, features, groups, departments, roles }: Props) {
    const [query, setQuery] = useState('');
    const [department, setDepartment] = useState('all');
    const [role, setRole] = useState('all');
    const [deleteTarget, setDeleteTarget] = useState<FeatureUser | null>(null);
    const [detailTarget, setDetailTarget] = useState<FeatureUser | null>(null);

    const filtered = useMemo(() => {
        const term = query.trim().toLowerCase();

        return users.filter((user) => {
            const matchesTerm =
                !term ||
                [user.name, user.username, user.department ?? '', user.role ?? ''].some((value) =>
                    value.toLowerCase().includes(term),
                );

            return (
                matchesTerm &&
                (department === 'all' || user.department === department) &&
                (role === 'all' || user.role === role)
            );
        });
    }, [users, query, department, role]);

    const toggle = (user: FeatureUser, feature: string) => {
        const next = user.features.includes(feature)
            ? user.features.filter((item) => item !== feature)
            : [...user.features, feature];

        router.patch(
            `/settings/features/${user.id}`,
            { features: next },
            { preserveScroll: true, preserveState: true },
        );
    };

    const confirmDelete = () => {
        if (!deleteTarget) {
            return;
        }

        router.delete(`/user-management/users/${deleteTarget.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <Head title="Feature management" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-hidden p-4 sm:p-6 2xl:p-8">
                <div className="flex h-full min-h-0 w-full flex-col gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <BackButton href="/settings" label="Back to settings" />
                        <div className="min-w-0">
                            <h1 className="text-xl font-semibold text-brand-900">Feature management</h1>
                            <p className="text-sm text-slate-700">
                                Check a feature to let a user use it. Unchecked means blocked.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-2">
                        <div className="min-w-0 flex-1">
                            <label htmlFor="feature-search" className="sr-only">
                                Search users
                            </label>
                            <input
                                id="feature-search"
                                type="search"
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Search name, username, department"
                                className={`${inputBase} w-full sm:max-w-sm`}
                            />
                        </div>

                        <div className="w-44">
                            <SelectField
                                value={department}
                                onChange={setDepartment}
                                options={[
                                    { value: 'all', label: 'All departments' },
                                    ...departments.map((item) => ({ value: item.name, label: item.name })),
                                ]}
                            />
                        </div>

                        <div className="w-40">
                            <SelectField
                                value={role}
                                onChange={setRole}
                                options={[
                                    { value: 'all', label: 'All roles' },
                                    ...roles.map((item) => ({ value: item, label: roleLabel(item) })),
                                ]}
                            />
                        </div>

                        <p className="pb-2.5 text-xs text-slate-700">{filtered.length} user(s)</p>
                    </div>

                    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                        <div className="no-scrollbar min-h-0 flex-1 overflow-auto">
                            {filtered.length > 0 ? (
                                <table className="w-full text-left text-sm">
                                    <thead className="sticky top-0 z-10 bg-white">
                                        <tr className="border-b border-slate-100 text-[10px] uppercase tracking-wide text-slate-500">
                                            <th
                                                rowSpan={2}
                                                scope="col"
                                                className="sticky left-0 z-20 min-w-[12rem] bg-white px-4 py-2 text-left font-medium"
                                            >
                                                User
                                            </th>
                                            {groups.map((group, groupIndex) => (
                                                <th
                                                    key={group.label}
                                                    scope="colgroup"
                                                    colSpan={group.features.length}
                                                    className={`border-l border-slate-200 px-2 py-2 text-center font-semibold ${
                                                        GROUP_TONES[groupIndex % GROUP_TONES.length].header
                                                    }`}
                                                >
                                                    {group.label}
                                                </th>
                                            ))}
                                            <th
                                                rowSpan={2}
                                                scope="col"
                                                className="sticky right-0 z-20 min-w-[5rem] bg-white px-4 py-2 text-right font-medium"
                                            >
                                                Delete
                                            </th>
                                        </tr>
                                        <tr className="border-b border-slate-200 text-[10px] uppercase tracking-wide text-slate-500">
                                            {groups.flatMap((group) =>
                                                group.features.map((feature) => (
                                                    <th
                                                        key={feature.key}
                                                        scope="col"
                                                        title={feature.label}
                                                        className="w-28 border-l border-slate-100 px-1 py-2 text-center font-medium"
                                                    >
                                                        <span className="block leading-tight">{feature.label}</span>
                                                    </th>
                                                )),
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filtered.map((user) => (
                                            <tr key={user.id} className="group transition hover:bg-slate-50">
                                                <td className="sticky left-0 z-10 bg-white px-4 py-2.5 group-hover:bg-slate-50">
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setDetailTarget(user)}
                                                            className="rounded text-left font-medium text-slate-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                                        >
                                                            {user.name}
                                                        </button>
                                                        <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-slate-600">
                                                            {user.features.length}/{features.length}
                                                        </span>
                                                    </div>
                                                </td>
                                                {groups.flatMap((group, groupIndex) =>
                                                    group.features.map((feature) => (
                                                        <td
                                                            key={feature.key}
                                                            className={`border-l border-slate-100 px-1 py-3 text-center transition hover:bg-brand-50 ${
                                                                GROUP_TONES[groupIndex % GROUP_TONES.length].cell
                                                            }`}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={user.features.includes(feature.key)}
                                                                disabled={user.isSuperuser}
                                                                onChange={() => toggle(user, feature.key)}
                                                                aria-label={`${feature.label} for ${user.name}`}
                                                                className="size-4 cursor-pointer rounded border-brand-600 accent-brand-900 disabled:cursor-not-allowed disabled:opacity-60"
                                                            />
                                                        </td>
                                                    )),
                                                )}
                                                <td className="sticky right-0 z-10 bg-white px-4 py-2.5 text-right group-hover:bg-slate-50">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(user)}
                                                        disabled={user.isSuperuser}
                                                        className="rounded-full px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                                                    >
                                                        Delete
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : (
                                <p className="px-5 py-16 text-center text-sm text-slate-500">No users match the filter.</p>
                            )}
                        </div>
                    </section>

                    <p className="text-xs text-slate-600">
                        Superuser always has every feature and cannot be changed here. An empty row means the user
                        keeps only the pages that need no feature (dashboard, profile, their own requests).
                    </p>
                </div>
            </AppLayout>

            {detailTarget && (
                <Modal title="User profile" bare onClose={() => setDetailTarget(null)}>
                    <UserProfileCard
                        user={{
                            name: detailTarget.name,
                            username: detailTarget.username,
                            role: detailTarget.role,
                            department: detailTarget.department,
                            email: detailTarget.email,
                            phone: detailTarget.phone,
                            nik: detailTarget.nik,
                            grade: detailTarget.grade,
                            status: detailTarget.status,
                        }}
                    />
                </Modal>
            )}

            {deleteTarget && (
                <Modal title="Delete user" onClose={() => setDeleteTarget(null)}>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                        Delete <span className="font-semibold">{deleteTarget.name}</span> (@{deleteTarget.username})?
                        This cannot be undone.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                            Cancel
                        </Button>
                        <Button variant="danger" onClick={confirmDelete}>
                            Delete user
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}
