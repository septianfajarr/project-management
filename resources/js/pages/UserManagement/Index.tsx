import { Head, router, useForm, usePage } from '@inertiajs/react';
import { type FormEvent, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import Modal from '../../components/Modal';
import UserProfileCard from '../../components/UserProfileCard';
import BackButton from '../../components/BackButton';
import PasswordVisibilityButton from '../../components/PasswordVisibilityButton';
import RequiredMark from '../../components/RequiredMark';
import SelectField from '../../components/ui/SelectField';
import Button from '../../components/ui/Button';
import LinkButton from '../../components/ui/LinkButton';
import { CheckIcon, FilterIcon } from '../../components/ui/icons';
import { roleLabel, statusLabel } from '../../lib/labels';
import { formatDateTime } from '../../lib/dates';
import { fieldInputClass, inputBase } from '../../lib/styles';
import AppLayout from '../../layouts/AppLayout';

type ManagedUser = {
    id: number;
    name: string;
    username: string;
    email: string;
    role: string | null;
    status: string;
    departmentId: number | null;
    department: string | null;
    divisionId: number | null;
    division: string | null;
    grade: string | null;
    nik: string | null;
    manageTicket: boolean;
    createdAt: string | null;
};

type DepartmentRow = {
    id: number;
    name: string;
    usersCount: number;
    divisionsCount: number;
    divisions: Array<{ id: number; name: string }>;
};

type DivisionRow = {
    id: number;
    name: string;
    departmentId: number;
    department: string | null;
    usersCount: number;
};

type Permissions = {
    manageUsers: boolean;
    createUsers: boolean;
    manageDepartments: boolean;
    manageDivisions: boolean;
    viewActivity: boolean;
    approveRegistrations: boolean;
};

type Props = {
    pageTitle: string;
    backHref: string | null;
    users: ManagedUser[];
    departments: DepartmentRow[];
    divisions: DivisionRow[];
    activityLogs: ActivityLogRow[];
    roles: string[];
    creatableRoles: string[];
    statuses: string[];
    grades: string[];
    can: Permissions;
};

type Tab = 'users' | 'departments' | 'divisions' | 'activity';

type ActivityLogRow = {
    id: number;
    actor: string;
    action: string;
    description: string;
    createdAt: string | null;
};

type DeleteTarget =
    | { type: 'user'; id: number; label: string }
    | { type: 'department'; id: number; label: string }
    | { type: 'division'; id: number; label: string }
    | { type: 'bulk'; ids: number[]; label: string };

type SharedProps = {
    notifications: Array<{ id: string; title: string; count: number; href: string }>;
};

export default function Index({ pageTitle, backHref, users, departments, divisions, activityLogs, roles, creatableRoles, statuses, grades, can }: Props) {
    const { notifications } = usePage<SharedProps>().props;
    const pendingRegistrations =
        notifications.find((notification) => notification.id === 'registration-requests')?.count ?? 0;
    const [tab, setTab] = useState<Tab>('users');
    const [userModal, setUserModal] = useState<ManagedUser | 'new' | null>(null);
    const [passwordUser, setPasswordUser] = useState<ManagedUser | null>(null);
    const [departmentModal, setDepartmentModal] = useState<DepartmentRow | 'new' | null>(null);
    const [divisionModal, setDivisionModal] = useState<DivisionRow | 'new' | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
    const [deleting, setDeleting] = useState(false);

    const tabs: Array<[Tab, string]> = [['users', 'Users']];

    if (can.manageDepartments) {
        tabs.push(['departments', 'Departments']);
    }

    tabs.push(['divisions', 'Divisions']);

    if (can.viewActivity) {
        tabs.push(['activity', 'Activity']);
    }

    const openCreate = () => {
        if (tab === 'users') setUserModal('new');
        if (tab === 'departments') setDepartmentModal('new');
        if (tab === 'divisions') setDivisionModal('new');
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;

        setDeleting(true);
        const options = {
            preserveScroll: true,
            onFinish: () => setDeleting(false),
            onSuccess: () => setDeleteTarget(null),
        };

        if (deleteTarget.type === 'user') {
            router.delete(`/user-management/users/${deleteTarget.id}`, options);
        } else if (deleteTarget.type === 'department') {
            router.delete(`/user-management/departments/${deleteTarget.id}`, options);
        } else if (deleteTarget.type === 'division') {
            router.delete(`/user-management/divisions/${deleteTarget.id}`, options);
        } else {
            router.delete('/user-management/users', {
                ...options,
                data: { ids: deleteTarget.ids },
            });
        }
    };

    return (
        <>
            <Head title={pageTitle} />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-hidden p-4 sm:p-6 2xl:p-8">
                <div className="flex h-full w-full flex-col gap-4">
                        <div className="flex min-w-0 items-center gap-3">
                            {backHref && <BackButton href={backHref} label="Back to settings" />}
                            <div className="min-w-0">
                                <h1 className="text-xl font-semibold text-brand-900">{pageTitle}</h1>
                                <p className="max-w-xl text-sm text-slate-700">
                                    {can.manageUsers
                                        ? 'Manage accounts, departments, and the divisions inside each department.'
                                        : 'View users and manage the divisions in your department.'}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div
                                role="group"
                                aria-label="User control sections"
                                className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-slate-200 bg-white p-1"
                            >
                                {tabs.map(([key, label]) => (
                                    <button
                                        key={key}
                                        type="button"
                                        aria-pressed={tab === key}
                                        onClick={() => setTab(key)}
                                        className={`shrink-0 rounded-full px-2.5 py-2 text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 sm:px-4 sm:text-sm ${
                                            tab === key
                                                ? 'bg-brand-900 text-white shadow-sm'
                                                : 'text-brand-900 hover:bg-slate-100'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                {((tab === 'users' && can.createUsers) ||
                                    (tab === 'departments' && can.manageDepartments) ||
                                    (tab === 'divisions' && can.manageDivisions)) && (
                                    <Button type="button" onClick={openCreate}>
                                        {tab === 'users' ? 'Add user' : tab === 'departments' ? 'Add department' : 'Add division'}
                                    </Button>
                                )}

                                {can.approveRegistrations && (
                                    <LinkButton
                                        href="/registrations"
                                        variant="secondary"
                                        aria-label={`Registration requests${pendingRegistrations > 0 ? `, ${pendingRegistrations} pending` : ''}`}
                                    >
                                        Registration requests
                                        {pendingRegistrations > 0 && (
                                            <span
                                                aria-hidden="true"
                                                className="inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                                            >
                                                {pendingRegistrations > 9 ? '9+' : pendingRegistrations}
                                            </span>
                                        )}
                                    </LinkButton>
                                )}
                            </div>
                        </div>

                        <div className="flex min-h-0 flex-1 flex-col">
                            {tab === 'users' && (
                                <UsersPanel
                                    users={users}
                                    departments={departments}
                                    roles={roles}
                                    statuses={statuses}
                                    onEdit={setUserModal}
                                    onResetPassword={setPasswordUser}
                                    onDelete={(user) =>
                                        setDeleteTarget({ type: 'user', id: user.id, label: user.name })
                                    }
                                    onBulkDelete={(ids) =>
                                        setDeleteTarget({
                                            type: 'bulk',
                                            ids,
                                            label: `${ids.length} selected user(s)`,
                                        })
                                    }
                                    canManage={can.manageUsers}
                                />
                            )}

                            {tab === 'departments' && (
                                <DepartmentsPanel
                                    departments={departments}
                                    onEdit={setDepartmentModal}
                                    onDelete={(department) =>
                                        setDeleteTarget({
                                            type: 'department',
                                            id: department.id,
                                            label: department.name,
                                        })
                                    }
                                />
                            )}

                            {tab === 'divisions' && (
                                <DivisionsPanel
                                    divisions={divisions}
                                    departments={departments}
                                    onEdit={setDivisionModal}
                                    onDelete={(division) =>
                                        setDeleteTarget({
                                            type: 'division',
                                            id: division.id,
                                            label: division.name,
                                        })
                                    }
                                />
                            )}

                            {tab === 'activity' && <ActivityPanel logs={activityLogs} />}
                        </div>
                </div>
            </AppLayout>

            {userModal && (
                <UserFormModal
                    user={userModal === 'new' ? null : userModal}
                    departments={departments}
                    divisions={divisions}
                    roles={creatableRoles}
                    statuses={statuses}
                    grades={grades}
                    canManageTicket={can.manageUsers}
                    onClose={() => setUserModal(null)}
                />
            )}

            {departmentModal && (
                <DepartmentFormModal
                    department={departmentModal === 'new' ? null : departmentModal}
                    onClose={() => setDepartmentModal(null)}
                />
            )}

            {passwordUser && (
                <ResetPasswordModal user={passwordUser} onClose={() => setPasswordUser(null)} />
            )}

            {divisionModal && (
                <DivisionFormModal
                    division={divisionModal === 'new' ? null : divisionModal}
                    departments={departments}
                    onClose={() => setDivisionModal(null)}
                />
            )}

            {deleteTarget && (
                <Modal title="Confirm deletion" onClose={() => setDeleteTarget(null)}>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                        {deleteTarget.type === 'department'
                            ? `Delete department "${deleteTarget.label}"? Its divisions will also be deleted, and assigned users will be unassigned.`
                            : deleteTarget.type === 'division'
                              ? `Delete division "${deleteTarget.label}"? Assigned users will be unassigned from it.`
                              : deleteTarget.type === 'bulk'
                                ? `Delete ${deleteTarget.label}? This cannot be undone.`
                                : `Delete user "${deleteTarget.label}"? This cannot be undone.`}
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)}>
                            Cancel
                        </Button>
                        <Button type="button" variant="danger" onClick={confirmDelete} disabled={deleting}>
                            Delete
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}

type UsersPanelProps = {
    users: ManagedUser[];
    departments: DepartmentRow[];
    roles: string[];
    statuses: string[];
    onEdit: (user: ManagedUser) => void;
    onResetPassword: (user: ManagedUser) => void;
    onDelete: (user: ManagedUser) => void;
    onBulkDelete: (ids: number[]) => void;
    canManage: boolean;
};

type FilterOption = {
    value: string;
    label: string;
};

/**
 * Filter button in a table column header with a dropdown of options.
 */
function ColumnFilter({
    label,
    value,
    options,
    onChange,
    active,
}: {
    label: string;
    value: string;
    options: FilterOption[];
    onChange: (value: string) => void;
    active: boolean;
}) {
    const [open, setOpen] = useState(false);
    const container = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }

        const onPointerDown = (event: PointerEvent) => {
            if (container.current && !container.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        document.addEventListener('pointerdown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.removeEventListener('pointerdown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    return (
        <div ref={container} className="relative inline-flex">
            <button
                type="button"
                onClick={() => setOpen((current) => !current)}
                aria-expanded={open}
                aria-haspopup="menu"
                aria-label={`Filter by ${label}`}
                title={`Filter by ${label}`}
                className={`relative ml-1 grid size-6 place-items-center rounded-full transition after:absolute after:-inset-2.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                    active ? 'bg-brand-900 text-white' : 'text-slate-700 hover:bg-slate-200'
                }`}
            >
                <FilterIcon />
            </button>

            {open && (
                <div
                    role="menu"
                    aria-label={`${label} filter`}
                    className="absolute left-0 top-full z-30 mt-1 max-h-64 w-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-xs normal-case tracking-normal text-brand-900 shadow-lg shadow-brand-900/10"
                >
                    {options.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="menuitemradio"
                            aria-checked={value === option.value}
                            onClick={() => {
                                onChange(option.value);
                                setOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-slate-100 ${
                                value === option.value ? 'font-semibold' : ''
                            }`}
                        >
                            <span className="truncate">{option.label}</span>
                            {value === option.value && <CheckIcon />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}

function UserInfoModal({ user, onClose }: { user: ManagedUser; onClose: () => void }) {
    return (
        <Modal title="User details" bare onClose={onClose}>
            <UserProfileCard
                user={{
                    name: user.name,
                    username: user.username,
                    role: user.role,
                    department: user.department,
                    email: user.email,
                    nik: user.nik,
                    grade: user.grade,
                    status: user.status,
                    createdAt: user.createdAt,
                }}
            />
        </Modal>
    );
}

function UsersPanel({ users, departments, roles, statuses, onEdit, onResetPassword, onDelete, onBulkDelete, canManage }: UsersPanelProps) {
    const [query, setQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [departmentFilter, setDepartmentFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [nameOrder, setNameOrder] = useState<'az' | 'za'>('az');
    const [infoUser, setInfoUser] = useState<ManagedUser | null>(null);
    const [selected, setSelected] = useState<number[]>([]);
    const [visibleCount, setVisibleCount] = useState(12);
    const scrollRef = useRef<HTMLDivElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);

    const filtered = useMemo(() => {
        const term = query.trim().toLowerCase();

        return users
            .filter((user) => {
                const matchesTerm =
                    !term ||
                    [user.name, user.username, user.email, user.department ?? '', user.division ?? '', user.grade ?? '', user.nik ?? ''].some((value) =>
                        value.toLowerCase().includes(term),
                    );

                return (
                    matchesTerm &&
                    (roleFilter === 'all' || user.role === roleFilter) &&
                    (departmentFilter === 'all' || String(user.departmentId) === departmentFilter) &&
                    (statusFilter === 'all' || user.status === statusFilter)
                );
            })
            .sort((a, b) => a.name.localeCompare(b.name) * (nameOrder === 'az' ? 1 : -1));
    }, [users, query, roleFilter, departmentFilter, statusFilter, nameOrder]);

    const visible = filtered.slice(0, visibleCount);
    const filteredIds = filtered.map((user) => user.id);
    const allSelected = filteredIds.length > 0 && filteredIds.every((id) => selected.includes(id));
    const someSelected = !allSelected && filteredIds.some((id) => selected.includes(id));

    useEffect(() => {
        setVisibleCount(12);
    }, [query, roleFilter, departmentFilter, statusFilter, nameOrder]);

    useEffect(() => {
        const root = scrollRef.current;
        const sentinel = sentinelRef.current;

        if (!root || !sentinel) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0]?.isIntersecting) {
                    setVisibleCount((count) => Math.min(count + 12, filtered.length));
                }
            },
            { root, rootMargin: '120px' },
        );

        observer.observe(sentinel);

        return () => observer.disconnect();
    }, [filtered.length]);

    const toggleAll = () => {
        if (allSelected) {
            setSelected((current) => current.filter((id) => !filteredIds.includes(id)));
        } else {
            setSelected((current) => [...new Set([...current, ...filteredIds])]);
        }
    };

    const toggleRow = (id: number) => {
        setSelected((current) => (current.includes(id) ? current.filter((value) => value !== id) : [...current, id]));
    };

    const clearFilters = () => {
        setQuery('');
        setRoleFilter('all');
        setDepartmentFilter('all');
        setStatusFilter('all');
        setNameOrder('az');
    };

    const departmentOptions = useMemo<FilterOption[]>(
        () => [
            { value: 'all', label: 'All departments' },
            ...[...departments]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((department) => ({ value: String(department.id), label: department.name })),
        ],
        [departments],
    );

    const roleOptions = useMemo<FilterOption[]>(
        () => [
            { value: 'all', label: 'All roles' },
            ...[...roles]
                .sort((a, b) => roleLabel(a).localeCompare(roleLabel(b)))
                .map((role) => ({ value: role, label: roleLabel(role) })),
        ],
        [roles],
    );

    const statusOptions = useMemo<FilterOption[]>(
        () => [
            { value: 'all', label: 'All statuses' },
            ...[...statuses]
                .sort((a, b) => statusLabel(a).localeCompare(statusLabel(b)))
                .map((status) => ({ value: status, label: statusLabel(status) })),
        ],
        [statuses],
    );

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="user-search" className="sr-only">
                    Search users
                </label>
                <input
                    id="user-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search name, username, email, department"
                    className={`${inputBase} w-full sm:w-64`}
                />

                {canManage && selected.length > 0 && (
                    <>
                        <button
                            type="button"
                            onClick={() => onBulkDelete(selected)}
                            className="h-11 rounded-full border border-red-600 px-4 text-sm font-medium text-red-700 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                        >
                            Delete selected ({selected.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelected([])}
                            className="h-11 rounded-full px-4 text-sm font-medium text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                        >
                            Clear selection
                        </button>
                    </>
                )}
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-scroll [scrollbar-color:var(--color-brand-600)_var(--color-brand-50)]">
                    <table className="w-full border-collapse text-left text-sm 2xl:text-[15px] 2xl:[&_td]:py-4 2xl:[&_th]:py-4">
                        <thead className="sticky top-0 z-10 bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
                            <tr>
                                {canManage && (
                                    <th scope="col" className="w-12 px-4 py-3">
                                        <input
                                            type="checkbox"
                                            checked={allSelected}
                                            onChange={toggleAll}
                                            ref={(element) => {
                                                if (element) element.indeterminate = someSelected;
                                            }}
                                            aria-label="Select all filtered users"
                                            className="size-4 rounded border-brand-600 accent-brand-900"
                                        />
                                    </th>
                                )}
                                <th scope="col" className="px-4 py-3 font-semibold">
                                    <span className="inline-flex items-center">
                                        User
                                        <ColumnFilter
                                            label="user name"
                                            value={nameOrder}
                                            options={[
                                                { value: 'az', label: 'Name A-Z' },
                                                { value: 'za', label: 'Name Z-A' },
                                            ]}
                                            onChange={(value) => setNameOrder(value === 'za' ? 'za' : 'az')}
                                            active={nameOrder !== 'az'}
                                        />
                                    </span>
                                </th>
                                <th scope="col" className="px-4 py-3 font-semibold">
                                    <span className="inline-flex items-center">
                                        Department / Division
                                        <ColumnFilter
                                            label="department"
                                            value={departmentFilter}
                                            options={departmentOptions}
                                            onChange={setDepartmentFilter}
                                            active={departmentFilter !== 'all'}
                                        />
                                    </span>
                                </th>
                                <th scope="col" className="px-4 py-3 font-semibold">
                                    <span className="inline-flex items-center">
                                        Role
                                        <ColumnFilter
                                            label="role"
                                            value={roleFilter}
                                            options={roleOptions}
                                            onChange={setRoleFilter}
                                            active={roleFilter !== 'all'}
                                        />
                                    </span>
                                </th>
                                <th scope="col" className="px-4 py-3 font-semibold">
                                    <span className="inline-flex items-center">
                                        Status
                                        <ColumnFilter
                                            label="status"
                                            value={statusFilter}
                                            options={statusOptions}
                                            onChange={setStatusFilter}
                                            active={statusFilter !== 'all'}
                                        />
                                    </span>
                                </th>
                                {canManage && (
                                    <th scope="col" className="px-4 py-3 text-right font-semibold">
                                        Actions
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-100">
                            {visible.map((user) => (
                                <tr key={user.id} className="transition hover:bg-slate-100/60">
                                    {canManage && (
                                        <td className="px-4 py-3">
                                            <input
                                                type="checkbox"
                                                checked={selected.includes(user.id)}
                                                onChange={() => toggleRow(user.id)}
                                                aria-label={`Select ${user.name}`}
                                                className="size-4 rounded border-brand-600 accent-brand-900"
                                            />
                                        </td>
                                    )}
                                    <td className="px-4 py-3">
                                        <button
                                            type="button"
                                            onClick={() => setInfoUser(user)}
                                            className="font-medium text-brand-900 underline-offset-4 transition hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                        >
                                            {user.name}
                                        </button>
                                    </td>
                                    <td className="px-4 py-3">
                                        <p>{user.department ?? 'Unassigned'}</p>
                                        <p className="text-xs text-slate-700">{user.division ?? 'No division'}</p>
                                    </td>
                                    <td className="px-4 py-3">
                                        <RoleBadge role={user.role} />
                                    </td>
                                    <td className="px-4 py-3">
                                        <StatusBadge status={user.status} />
                                    </td>
                                    {canManage && (
                                        <td className="px-4 py-3">
                                            <div className="flex justify-end gap-1">
                                                <IconButton label={`Edit ${user.name}`} onClick={() => onEdit(user)}>
                                                    <EditIcon />
                                                </IconButton>
                                                <IconButton label={`Reset password for ${user.name}`} onClick={() => onResetPassword(user)}>
                                                    <KeyIcon />
                                                </IconButton>
                                                <IconButton label={`Delete ${user.name}`} onClick={() => onDelete(user)} destructive>
                                                    <TrashIcon />
                                                </IconButton>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {filtered.length === 0 && (
                        <div className="px-4 py-12 text-center">
                            <p className="text-sm font-medium">No users match your filters.</p>
                            <Button type="button" variant="secondary" className="mt-3" onClick={clearFilters}>
                                Clear filters
                            </Button>
                        </div>
                    )}

                    {visibleCount < filtered.length && (
                        <div ref={sentinelRef} className="flex items-center justify-center gap-2 px-4 py-4 text-xs text-slate-700">
                            <span aria-hidden="true" className="size-3 rounded-full border-2 border-brand-600 border-t-transparent motion-safe:animate-spin" />
                            Loading more users...
                        </div>
                    )}

                    {filtered.length > 0 && visibleCount >= filtered.length && (
                        <p className="px-4 py-3 text-center text-xs text-slate-700">All users loaded.</p>
                    )}
                </div>
            </div>

            {infoUser && (
                <UserInfoModal
                    user={infoUser}
                    onClose={() => setInfoUser(null)}
                />
            )}
        </div>
    );
}

type DepartmentsPanelProps = {
    departments: DepartmentRow[];
    onEdit: (department: DepartmentRow) => void;
    onDelete: (department: DepartmentRow) => void;
};

function DepartmentsPanel({ departments, onEdit, onDelete }: DepartmentsPanelProps) {
    const [query, setQuery] = useState('');
    const filtered = departments.filter((department) => department.name.toLowerCase().includes(query.trim().toLowerCase()));

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="department-search" className="sr-only">Search departments</label>
                <input
                    id="department-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search departments"
                    className={`${inputBase} w-full max-w-sm`}
                />
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                <div className="min-h-0 flex-1 overflow-y-scroll [scrollbar-color:var(--color-brand-600)_var(--color-brand-50)]">
                    <table className="w-full border-collapse text-left text-sm 2xl:text-[15px] 2xl:[&_td]:py-4 2xl:[&_th]:py-4">
                        <thead className="sticky top-0 z-10 bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
                            <tr>
                                <th scope="col" className="px-4 py-3 font-semibold">Department</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Divisions</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Users</th>
                                <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-100">
                            {filtered.map((department) => (
                                <tr key={department.id} className="transition hover:bg-slate-100/60">
                                    <td className="px-4 py-3 font-medium">{department.name}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex flex-wrap gap-1">
                                            {department.divisions.length > 0 ? (
                                                <>
                                                    {department.divisions.slice(0, 4).map((division) => (
                                                        <span key={division.id} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-brand-900 ring-1 ring-brand-100">
                                                            {division.name}
                                                        </span>
                                                    ))}
                                                    {department.divisions.length > 4 && (
                                                        <span className="px-1 text-xs text-slate-700">+{department.divisions.length - 4}</span>
                                                    )}
                                                </>
                                            ) : (
                                                <span className="text-xs text-slate-700">No divisions</span>
                                            )}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">{department.usersCount}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex justify-end gap-1">
                                            <IconButton label={`Edit ${department.name}`} onClick={() => onEdit(department)}>
                                                <EditIcon />
                                            </IconButton>
                                            <IconButton label={`Delete ${department.name}`} onClick={() => onDelete(department)} destructive>
                                                <TrashIcon />
                                            </IconButton>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {filtered.length === 0 && (
                        <p className="px-4 py-12 text-center text-sm text-slate-700">No departments found.</p>
                    )}
                </div>
            </div>
        </div>
    );
}

type DivisionsPanelProps = {
    divisions: DivisionRow[];
    departments: DepartmentRow[];
    onEdit: (division: DivisionRow) => void;
    onDelete: (division: DivisionRow) => void;
};

function DivisionsPanel({ divisions, departments, onEdit, onDelete }: DivisionsPanelProps) {
    const [query, setQuery] = useState('');
    const [departmentFilter, setDepartmentFilter] = useState('all');

    const filtered = divisions.filter((division) => {
        const term = query.trim().toLowerCase();
        const matchesTerm = !term || division.name.toLowerCase().includes(term) || (division.department ?? '').toLowerCase().includes(term);
        return matchesTerm && (departmentFilter === 'all' || String(division.departmentId) === departmentFilter);
    });

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="division-search" className="sr-only">Search divisions</label>
                <input
                    id="division-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search divisions or departments"
                    className={`${inputBase} w-full max-w-sm`}
                />
                <SelectField
                    variant="filter"
                    label="Filter divisions by department"
                    value={departmentFilter}
                    onChange={setDepartmentFilter}
                    options={[
                        { value: 'all', label: 'All departments' },
                        ...departments.map((department) => ({
                            value: String(department.id),
                            label: department.name,
                        })),
                    ]}
                />
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                <div className="min-h-0 flex-1 overflow-y-scroll [scrollbar-color:var(--color-brand-600)_var(--color-brand-50)]">
                    <table className="w-full border-collapse text-left text-sm 2xl:text-[15px] 2xl:[&_td]:py-4 2xl:[&_th]:py-4">
                        <thead className="sticky top-0 z-10 bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
                            <tr>
                                <th scope="col" className="px-4 py-3 font-semibold">Division</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Department</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Users</th>
                                <th scope="col" className="px-4 py-3 text-right font-semibold">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-100">
                            {filtered.map((division) => (
                                <tr key={division.id} className="transition hover:bg-slate-100/60">
                                    <td className="px-4 py-3 font-medium">{division.name}</td>
                                    <td className="px-4 py-3">{division.department ?? 'Unassigned'}</td>
                                    <td className="px-4 py-3">{division.usersCount}</td>
                                    <td className="px-4 py-3">
                                        <div className="flex justify-end gap-1">
                                            <IconButton label={`Edit ${division.name}`} onClick={() => onEdit(division)}>
                                                <EditIcon />
                                            </IconButton>
                                            <IconButton label={`Delete ${division.name}`} onClick={() => onDelete(division)} destructive>
                                                <TrashIcon />
                                            </IconButton>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    {filtered.length === 0 && (
                        <p className="px-4 py-12 text-center text-sm text-slate-700">No divisions found.</p>
                    )}
                </div>
            </div>
        </div>
    );
}

function localDate(value: string | null): string {
    if (!value) {
        return '';
    }

    const date = new Date(value);

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function CalendarIcon() {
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
            <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
            <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
        </svg>
    );
}

function ActivityPanel({ logs }: { logs: ActivityLogRow[] }) {
    const [query, setQuery] = useState('');
    const [date, setDate] = useState('');

    const filtered = logs.filter((log) => {
        const term = query.trim().toLowerCase();
        const matchesTerm =
            !term ||
            [log.actor, log.action, log.description].some((value) => value.toLowerCase().includes(term));

        return matchesTerm && (!date || localDate(log.createdAt) === date);
    });

    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="activity-search" className="sr-only">
                    Search activity
                </label>
                <input
                    id="activity-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search activity"
                    className={`${inputBase} w-full max-w-sm`}
                />

                <div className="relative">
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-600"
                    >
                        <CalendarIcon />
                    </span>
                    <label htmlFor="activity-date" className="sr-only">
                        Filter activity by date
                    </label>
                    <input
                        id="activity-date"
                        type="date"
                        value={date}
                        onChange={(event) => setDate(event.target.value)}
                        className={`${inputBase} pl-10 pr-3`}
                    />
                </div>

                {date && (
                    <button
                        type="button"
                        onClick={() => setDate('')}
                        className="h-11 rounded-full px-3 text-sm font-medium text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                    >
                        Clear date
                    </button>
                )}
            </div>

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                <div className="min-h-0 flex-1 overflow-y-scroll [scrollbar-color:var(--color-brand-600)_var(--color-brand-50)]">
                    <table className="w-full border-collapse text-left text-sm 2xl:text-[15px] 2xl:[&_td]:py-4 2xl:[&_th]:py-4">
                        <thead className="sticky top-0 z-10 bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
                            <tr>
                                <th scope="col" className="px-4 py-3 font-semibold">Time</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Actor</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Action</th>
                                <th scope="col" className="px-4 py-3 font-semibold">Description</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-brand-100">
                            {filtered.map((log) => (
                                <tr key={log.id} className="transition hover:bg-slate-100/60">
                                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                                        {formatDateTime(log.createdAt)}
                                    </td>
                                    <td className="px-4 py-3">{log.actor}</td>
                                    <td className="px-4 py-3">
                                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-brand-900 ring-1 ring-brand-100">
                                            {log.action}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3">{log.description}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {filtered.length === 0 && (
                        <p className="px-4 py-12 text-center text-sm text-slate-700">No activity found.</p>
                    )}
                </div>
            </div>
        </div>
    );
}

type UserFormModalProps = {
    user: ManagedUser | null;
    departments: DepartmentRow[];
    divisions: DivisionRow[];
    roles: string[];
    statuses: string[];
    grades: string[];
    canManageTicket: boolean;
    onClose: () => void;
};

function UserFormModal({ user, departments, divisions, roles, statuses, grades, canManageTicket, onClose }: UserFormModalProps) {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, post, patch, processing, errors } = useForm({
        name: user?.name ?? '',
        username: user?.username ?? '',
        email: user?.email ?? '',
        role: user?.role ?? 'staff',
        status: user?.status ?? 'active',
        department_id: user?.departmentId ? String(user.departmentId) : '',
        division_id: user?.divisionId ? String(user.divisionId) : '',
        grade: user?.grade ?? '',
        nik: user?.nik ?? '',
        manage_ticket: user?.manageTicket ?? false,
        password: '',
    });

    const availableDivisions = divisions.filter((division) => String(division.departmentId) === data.department_id);

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (user) {
            patch(`/user-management/users/${user.id}`, { preserveScroll: true, onSuccess: onClose });
        } else {
            post('/user-management/users', { preserveScroll: true, onSuccess: onClose });
        }
    };

    return (
        <Modal title={user ? 'Edit user' : 'Add user'} onClose={onClose} width="lg">
            <form onSubmit={submit} className="mt-4 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                    <Field id="user-name" label="Full name" error={errors.name} required>
                        <input id="user-name" value={data.name} onChange={(event) => setData('name', event.target.value)} placeholder="e.g. Budi Santoso" className={fieldInputClass} required />
                    </Field>

                    <div className="contents">
                        <Field id="user-username" label="Username" error={errors.username} required>
                            <input id="user-username" value={data.username} onChange={(event) => setData('username', event.target.value)} autoComplete="off" placeholder="e.g. budi" className={fieldInputClass} required />
                        </Field>
                        <Field id="user-email" label="Email (optional)" error={errors.email}>
                            <input id="user-email" type="email" value={data.email} onChange={(event) => setData('email', event.target.value)} placeholder="e.g. budi@company.com" className={fieldInputClass} />
                        </Field>
                    </div>

                    <Field id="user-nik" label="NIK" error={errors.nik}>
                        <input id="user-nik" value={data.nik} onChange={(event) => setData('nik', event.target.value)} autoComplete="off" spellCheck={false} placeholder="0103.4578" className={`${fieldInputClass} block max-w-40`} />
                    </Field>

                    <div className="contents">
                        <Field id="user-role" label="Role" error={errors.role} required>
                            <SelectField
                                id="user-role"
                                value={data.role}
                                onChange={(role) => {
                                    setData('role', role);

                                    if (role !== 'operator') {
                                        setData('grade', '');
                                    }
                                }}
                                options={roles.map((role) => ({ value: role, label: roleLabel(role) }))}
                                invalid={Boolean(errors.role)}
                            />
                        </Field>
                        <Field id="user-status" label="Status" error={errors.status} required>
                            <SelectField
                                id="user-status"
                                value={data.status}
                                onChange={(value) => setData('status', value)}
                                options={statuses.map((status) => ({ value: status, label: statusLabel(status) }))}
                                invalid={Boolean(errors.status)}
                            />
                        </Field>
                    </div>

                    <div className="grid gap-3 sm:col-span-2 sm:grid-cols-2">
                        <div className="contents">
                            <Field id="user-department" label="Department" error={errors.department_id} className="sm:col-start-1 sm:row-start-1">
                                <SelectField
                                    id="user-department"
                                    value={data.department_id}
                                    onChange={(value) => {
                                        setData('department_id', value);
                                        setData('division_id', '');
                                    }}
                                    placeholder="Unassigned"
                                    options={[
                                        { value: '', label: 'Unassigned' },
                                        ...departments.map((department) => ({ value: String(department.id), label: department.name })),
                                    ]}
                                />
                            </Field>
                            <Field id="user-division" label="Division" error={errors.division_id} className="sm:col-start-1 sm:row-start-2">
                                <SelectField
                                    id="user-division"
                                    value={data.division_id}
                                    onChange={(value) => setData('division_id', value)}
                                    disabled={!data.department_id}
                                    placeholder="No division"
                                    options={[
                                        { value: '', label: 'No division' },
                                        ...availableDivisions.map((division) => ({ value: String(division.id), label: division.name })),
                                    ]}
                                />
                            </Field>
                        </div>

                        <div className="contents">
                            {canManageTicket && data.role !== 'superuser' && (
                                <div className="sm:col-start-2 sm:row-start-1 sm:pt-[26px]">
                                    <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm text-brand-900">
                                        <input
                                            type="checkbox"
                                            checked={data.manage_ticket}
                                            onChange={(event) => setData('manage_ticket', event.target.checked)}
                                            className="size-4 rounded border-brand-600 accent-brand-900"
                                        />
                                        Manage tickets
                                    </label>
                                </div>
                            )}

                            {data.role === 'operator' && (
                                <div className="sm:col-start-2 sm:row-start-2 sm:mt-1">
                                    <p className="text-sm font-medium text-brand-900">Grade</p>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                        {grades.map((grade) => (
                                            <button
                                                key={grade}
                                                type="button"
                                                onClick={() => setData('grade', grade)}
                                                aria-pressed={data.grade === grade}
                                                className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                                                    data.grade === grade
                                                        ? 'border-brand-900 bg-brand-900 text-white'
                                                        : 'border-brand-600 text-brand-900 hover:bg-slate-100'
                                                }`}
                                            >
                                                {grade}
                                            </button>
                                        ))}

                                        {data.grade && (
                                            <button
                                                type="button"
                                                onClick={() => setData('grade', '')}
                                                aria-label="Remove grade"
                                                title="Remove grade"
                                                className="grid size-11 place-items-center rounded-full text-red-600 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                                            >
                                                <RemoveIcon />
                                            </button>
                                        )}
                                    </div>
                                    {errors.grade && <p role="alert" className="mt-1 text-sm text-red-600">{errors.grade}</p>}
                                </div>
                            )}
                        </div>
                    </div>

                    {!user && (
                        <Field id="user-password" label="Password" error={errors.password} required className="sm:col-span-2">
                            <div className="relative">
                                <input
                                    id="user-password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={data.password}
                                    onChange={(event) => setData('password', event.target.value)}
                                    autoComplete="new-password"
                                    required
                                    placeholder="8+ chars, upper & lower, symbol"
                                    className={`${fieldInputClass} pr-12`}
                                />
                                <PasswordVisibilityButton
                                    visible={showPassword}
                                    onToggle={() => setShowPassword((visible) => !visible)}
                                />
                            </div>
                        </Field>
                    )}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" disabled={processing}>
                        {user ? 'Save changes' : 'Create user'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function ResetPasswordModal({ user, onClose }: { user: ManagedUser; onClose: () => void }) {
    const [showPassword, setShowPassword] = useState(false);
    const { data, setData, patch, processing, errors, reset } = useForm({
        password: '',
    });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        patch(`/user-management/users/${user.id}/password`, {
            preserveScroll: true,
            onSuccess: () => {
                onClose();
                reset();
            },
        });
    };

    return (
        <Modal title={`Reset password for ${user.name}`} onClose={onClose}>
            <p className="mt-1 text-sm leading-relaxed text-slate-700">
                Set a temporary password for @{user.username}. They must replace it right after
                signing in, before they can use the app.
            </p>

            <form onSubmit={submit} className="mt-5 space-y-4">
                <Field id="reset-password" label="Temporary password" error={errors.password} required>
                    <div className="relative">
                        <input
                            id="reset-password"
                            type={showPassword ? 'text' : 'password'}
                            value={data.password}
                            onChange={(event) => setData('password', event.target.value)}
                            autoComplete="new-password"
                            required
                            placeholder="8+ chars, upper & lower, symbol"
                            className={`${fieldInputClass} pr-12`}
                        />
                        <PasswordVisibilityButton visible={showPassword} onToggle={() => setShowPassword((visible) => !visible)} />
                    </div>
                    <p className="mt-1 text-xs text-slate-700">At least 8 characters with uppercase, lowercase, and a symbol.</p>
                </Field>

                <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" disabled={processing}>
                        Reset password
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function DepartmentFormModal({ department, onClose }: { department: DepartmentRow | null; onClose: () => void }) {
    const { data, setData, post, patch, processing, errors } = useForm({ name: department?.name ?? '' });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (department) {
            patch(`/user-management/departments/${department.id}`, { preserveScroll: true, onSuccess: onClose });
        } else {
            post('/user-management/departments', { preserveScroll: true, onSuccess: onClose });
        }
    };

    return (
        <Modal title={department ? 'Edit department' : 'Add department'} onClose={onClose}>
            <form onSubmit={submit} className="mt-5 space-y-4">
                <Field id="department-name" label="Department name" error={errors.name} required>
                    <input id="department-name" value={data.name} onChange={(event) => setData('name', event.target.value)} placeholder="e.g. Quality Assurance" className={fieldInputClass} required />
                </Field>
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" disabled={processing}>
                        {department ? 'Save changes' : 'Create department'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function DivisionFormModal({ division, departments, onClose }: { division: DivisionRow | null; departments: DepartmentRow[]; onClose: () => void }) {
    const { data, setData, post, patch, processing, errors } = useForm({
        department_id: division?.departmentId ? String(division.departmentId) : '',
        name: division?.name ?? '',
    });

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (division) {
            patch(`/user-management/divisions/${division.id}`, { preserveScroll: true, onSuccess: onClose });
        } else {
            post('/user-management/divisions', { preserveScroll: true, onSuccess: onClose });
        }
    };

    return (
        <Modal title={division ? 'Edit division' : 'Add division'} onClose={onClose}>
            <form onSubmit={submit} className="mt-5 space-y-4">
                <Field id="division-department" label="Department" error={errors.department_id} required>
                    <SelectField
                        id="division-department"
                        value={data.department_id}
                        onChange={(value) => setData('department_id', value)}
                        placeholder="Select a department"
                        options={departments.map((department) => ({ value: String(department.id), label: department.name }))}
                        invalid={Boolean(errors.department_id)}
                    />
                </Field>
                <Field id="division-name" label="Division name" error={errors.name} required>
                    <input id="division-name" value={data.name} onChange={(event) => setData('name', event.target.value)} placeholder="e.g. Inspection" className={fieldInputClass} required />
                </Field>
                <div className="flex justify-end gap-2">
                    <Button type="button" variant="secondary" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" disabled={processing}>
                        {division ? 'Save changes' : 'Create division'}
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

function Field({ id, label, error, required = false, className = '', children }: { id: string; label: string; error?: string; required?: boolean; className?: string; children: ReactNode }) {
    return (
        <div className={className}>
            <label htmlFor={id} className="text-sm font-medium text-brand-900">
                {label}
                {required && <RequiredMark />}
            </label>
            {children}
            {error && (
                <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">{error}</p>
            )}
        </div>
    );
}

function RoleBadge({ role }: { role: string | null }) {
    return (
        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-brand-900 ring-1 ring-brand-100">
            {roleLabel(role)}
        </span>
    );
}

function StatusBadge({ status }: { status: string }) {
    const styles: Record<string, string> = {
        active: 'bg-green-50 text-green-700 ring-green-200',
        pending: 'bg-amber-50 text-amber-800 ring-amber-200',
        rejected: 'bg-red-50 text-red-700 ring-red-200',
    };

    return (
        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${styles[status] ?? 'bg-slate-100 text-brand-900 ring-brand-100'}`}>
            {statusLabel(status)}
        </span>
    );
}

function IconButton({ label, onClick, destructive = false, children }: { label: string; onClick: () => void; destructive?: boolean; children: ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className={`grid size-11 place-items-center rounded-full transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                destructive
                    ? 'text-red-600 hover:bg-red-50 focus-visible:outline-red-600'
                    : 'text-brand-900 hover:bg-slate-100 focus-visible:outline-brand-900'
            }`}
        >
            {children}
        </button>
    );
}

function EditIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
        </svg>
    );
}

function KeyIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
            <circle cx="8" cy="15" r="4" />
            <path d="M10.8 12.2 20 3M15 8l3 3M18 5l2 2" />
        </svg>
    );
}

function RemoveIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="size-5">
            <path d="M6 6l12 12M18 6L6 18" />
        </svg>
    );
}

function TrashIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-5">
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M19 6l-1 14H6L5 6" />
            <path d="M10 11v5M14 11v5" />
        </svg>
    );
}
