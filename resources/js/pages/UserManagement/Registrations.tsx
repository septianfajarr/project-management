import { Head, useForm } from '@inertiajs/react';
import { type FormEvent, useMemo, useState } from 'react';
import BackButton from '../../components/BackButton';
import Modal from '../../components/Modal';
import RequiredMark from '../../components/RequiredMark';
import SelectField from '../../components/ui/SelectField';
import Button from '../../components/ui/Button';
import { inputBase } from '../../lib/styles';
import { roleLabel } from '../../lib/labels';
import { formatDateTime } from '../../lib/dates';
import AppLayout from '../../layouts/AppLayout';

type PendingUser = {
    id: number;
    name: string;
    username: string;
    email: string;
    requestedAt: string | null;
};

type RegistrationsProps = {
    pendingUsers: PendingUser[];
    roles: string[];
};

export default function Registrations({ pendingUsers, roles }: RegistrationsProps) {
    const [query, setQuery] = useState('');
    const [approving, setApproving] = useState<PendingUser | null>(null);
    const [rejecting, setRejecting] = useState<PendingUser | null>(null);
    const approveForm = useForm<{ role: string }>({ role: '' });
    const rejectForm = useForm({});

    const filtered = useMemo(() => {
        const term = query.trim().toLowerCase();

        if (!term) {
            return pendingUsers;
        }

        return pendingUsers.filter((user) =>
            [user.name, user.username, user.email].some((value) => value.toLowerCase().includes(term)),
        );
    }, [pendingUsers, query]);

    const openApprove = (user: PendingUser) => {
        approveForm.setData('role', '');
        approveForm.clearErrors();
        setApproving(user);
    };

    const submitApprove = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!approving) {
            return;
        }

        approveForm.patch(`/registrations/${approving.id}/approve`, {
            preserveScroll: true,
            onSuccess: () => setApproving(null),
        });
    };

    const confirmReject = () => {
        if (!rejecting) {
            return;
        }

        rejectForm.patch(`/registrations/${rejecting.id}/reject`, {
            preserveScroll: true,
            onSuccess: () => setRejecting(null),
        });
    };

    return (
        <>
            <Head title="Registration requests" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-hidden p-4 sm:p-6 2xl:p-8">
                <div className="flex h-full w-full flex-col gap-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-3">
                                <BackButton href="/user-management" label="Back to user control" />
                                <div className="min-w-0">
                                    <h1 className="text-xl font-semibold text-brand-900">Registration requests</h1>
                                    <p className="text-sm text-slate-700">
                                        Review pending accounts. Assign a role when approving, or reject the request.
                                    </p>
                                </div>
                            </div>
                            <div className="w-full sm:w-72">
                                <label htmlFor="registration-search" className="sr-only">
                                    Search registration requests
                                </label>
                                <input
                                    id="registration-search"
                                    type="search"
                                    value={query}
                                    onChange={(event) => setQuery(event.target.value)}
                                    placeholder="Search name, username, or email"
                                    className={`${inputBase} w-full`}
                                />
                            </div>
                        </div>

                        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                            <div className="min-h-0 flex-1 overflow-y-scroll [scrollbar-color:var(--color-brand-600)_var(--color-brand-50)]">
                                <table className="w-full border-collapse text-left text-sm 2xl:text-[15px] 2xl:[&_td]:py-4 2xl:[&_th]:py-4">
                                    <thead className="sticky top-0 z-10 bg-brand-100 text-xs uppercase tracking-wide text-brand-900">
                                        <tr>
                                            <th scope="col" className="px-4 py-3 font-semibold">Name</th>
                                            <th scope="col" className="px-4 py-3 font-semibold">Username</th>
                                            <th scope="col" className="px-4 py-3 font-semibold">Email</th>
                                            <th scope="col" className="px-4 py-3 font-semibold">Requested</th>
                                            <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-brand-100">
                                        {filtered.map((user) => (
                                            <tr key={user.id} className="transition hover:bg-slate-100/60">
                                                <td className="px-4 py-3 font-medium">{user.name}</td>
                                                <td className="px-4 py-3">@{user.username}</td>
                                                <td className="px-4 py-3">{user.email}</td>
                                                <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                                                    {formatDateTime(user.requestedAt)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => openApprove(user)}
                                                            className="rounded-full bg-brand-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-900 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                                        >
                                                            Approve
                                                        </button>
                                                        <Button
                                                            type="button"
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => setRejecting(user)}
                                                        >
                                                            Reject
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                {filtered.length === 0 && (
                                    <p className="px-4 py-10 text-center text-sm text-slate-700">
                                        No pending registration requests.
                                    </p>
                                )}
                            </div>
                        </div>
                </div>
            </AppLayout>

            {approving && (
                <Modal title="Approve registration" onClose={() => setApproving(null)}>
                    <p className="mt-1 text-sm text-slate-700">
                        Choose a role for <span className="font-medium text-brand-900">{approving.name}</span> (@
                        {approving.username}).
                    </p>

                    <form onSubmit={submitApprove} className="mt-5 space-y-4">
                        <div>
                            <label htmlFor="approval-role" className="text-sm font-medium text-brand-900">
                                Role
                                <RequiredMark />
                            </label>
                            <SelectField
                                id="approval-role"
                                className="mt-1.5"
                                value={approveForm.data.role}
                                onChange={(value) => approveForm.setData('role', value)}
                                placeholder="Select a role"
                                options={roles.map((role) => ({ value: role, label: roleLabel(role) }))}
                                invalid={Boolean(approveForm.errors.role)}
                            />
                            {approveForm.errors.role && (
                                <p role="alert" className="mt-1.5 text-sm text-red-600">
                                    {approveForm.errors.role}
                                </p>
                            )}
                        </div>

                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="secondary" onClick={() => setApproving(null)}>
                                Cancel
                            </Button>
                            <button
                                type="submit"
                                disabled={approveForm.processing || !approveForm.data.role}
                                className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-900 active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                                Approve
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {rejecting && (
                <Modal title="Reject registration" onClose={() => setRejecting(null)}>
                    <p className="mt-1 text-sm text-slate-700">
                        Reject the request from <span className="font-medium text-brand-900">{rejecting.name}</span> (@
                        {rejecting.username})? The account will not be able to sign in.
                    </p>

                    <div className="mt-5 flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setRejecting(null)}>
                            Cancel
                        </Button>
                        <Button type="button" variant="danger" onClick={confirmReject} disabled={rejectForm.processing}>
                            Reject request
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}


