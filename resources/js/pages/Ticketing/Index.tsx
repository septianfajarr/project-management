import { Head, Link, router } from '@inertiajs/react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import {
    createColumnHelper,
    flexRender,
    getCoreRowModel,
    getSortedRowModel,
    useReactTable,
    type RowSelectionState,
    type SortingState,
} from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import useTicketRealtime from '../../hooks/useTicketRealtime';
import Modal from '../../components/Modal';
import Button, { buttonVariants } from '../../components/ui/Button';
import { CheckIcon, FilterIcon } from '../../components/ui/icons';
import { inputBase } from '../../lib/styles';
import TicketStatusBadge from '../../components/TicketStatusBadge';
import AppLayout from '../../layouts/AppLayout';
import { formatDateTime } from '../../lib/dates';

type TicketRow = {
    id: number;
    subject: string;
    status: string;
    requester: string;
    department: string | null;
    departmentId: number | null;
    priority: string;
    category: string;
    difficulty: string;
    reference: string | null;
    requesterDepartment: string | null;
    createdAt: string | null;
    externalId: string | null;
    externalStatus: string | null;
    site: string | null;
    issue: string;
    pic: string | null;
    respondDate: string | null;
};

type Props = {
    tickets: TicketRow[];
    statuses: string[];
    canSyncTrisco: boolean;
    canDelete: boolean;
};

type FilterOption = {
    value: string;
    label: string;
};

function SortIcon() {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-3.5"
        >
            <path d="m8 10 4-4 4 4M8 14l4 4 4-4" />
        </svg>
    );
}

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
    return (
        <Menu as="div" className="relative inline-flex">
            <MenuButton
                type="button"
                aria-label={`Filter by ${label}`}
                title={`Filter by ${label}`}
                className={`relative ml-1 grid size-6 place-items-center rounded-full transition after:absolute after:-inset-2.5 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                    active ? 'bg-brand-900 text-white' : 'text-slate-700 hover:bg-slate-200'
                }`}
            >
                <FilterIcon />
            </MenuButton>

            <MenuItems
                transition
                anchor="bottom start"
                className="z-30 max-h-64 w-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-xs normal-case tracking-normal text-brand-900 shadow-lg shadow-brand-900/10 transition duration-150 ease-out [--anchor-gap:0.25rem] data-[closed]:scale-95 data-[closed]:opacity-0"
            >
                {options.map((option) => (
                    <MenuItem
                        key={option.value}
                        as="button"
                        type="button"
                        onClick={() => onChange(option.value)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition data-[focus]:bg-slate-100 ${
                            value === option.value ? 'font-semibold' : ''
                        }`}
                    >
                        <span className="truncate">{option.label}</span>
                        {value === option.value && <CheckIcon />}
                    </MenuItem>
                ))}
            </MenuItems>
        </Menu>
    );
}

const TRISCO_STATUS: Record<string, { label: string; chip: string }> = {
    Request: { label: 'Request', chip: 'bg-sky-100 text-sky-900 ring-sky-200' },
    OnProses: { label: 'OnProses', chip: 'bg-amber-100 text-amber-900 ring-amber-200' },
    Hold: { label: 'Hold', chip: 'bg-red-100 text-red-800 ring-red-200' },
    Solved: { label: 'Solved', chip: 'bg-green-100 text-green-800 ring-green-200' },
};

function elapsedLabel(startValue: string | null, endValue: string | null): string {
    if (!startValue) {
        return '-';
    }

    const start = new Date(startValue).getTime();
    const end = endValue ? new Date(endValue).getTime() : Date.now();

    if (Number.isNaN(start) || Number.isNaN(end)) {
        return '-';
    }

    const totalSeconds = Math.max(0, Math.floor((end - start) / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = (part: number) => String(part).padStart(2, '0');

    return `${days} Hari (${pad(hours)}:${pad(minutes)}:${pad(seconds)})`;
}

function dateText(value: string | null): string {
    if (!value) {
        return '-';
    }

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? value : formatDateTime(value);
}

export default function Index({ tickets, statuses, canSyncTrisco, canDelete }: Props) {
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('all');
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
    const [sorting, setSorting] = useState<SortingState>([]);

    // Daftar tiket ikut berubah tanpa refresh saat sync/antrian mengubah tiket.
    useTicketRealtime({ only: ['tickets'] });

    const statusOptions = useMemo<FilterOption[]>(() => [
        { value: 'all', label: 'All statuses' },
        ...statuses.map((item) => ({ value: item, label: item })),
    ], [statuses]);

    const filtered = useMemo(() => {
        const term = query.trim().toLowerCase();

        return tickets.filter((ticket) => {
            const matchesTerm =
                !term ||
                [
                    ticket.issue,
                    ticket.pic ?? '',
                    ticket.site ?? '',
                    ticket.category,
                    ticket.reference ?? '',
                    ticket.requesterDepartment ?? '',
                ].some((value) => value.toLowerCase().includes(term));

            return matchesTerm && (status === 'all' || ticket.status === status);
        });
    }, [tickets, query, status]);

    const columns = useMemo(() => {
        const columnHelper = createColumnHelper<TicketRow>();

        return [
            ...(canDelete
                ? [
                      columnHelper.display({
                          id: 'select',
                          header: ({ table }) => (
                              <input
                                  type="checkbox"
                                  checked={table.getIsAllRowsSelected()}
                                  onChange={table.getToggleAllRowsSelectedHandler()}
                                  ref={(element) => {
                                      if (element) {
                                          element.indeterminate =
                                              table.getIsSomeRowsSelected() &&
                                              !table.getIsAllRowsSelected();
                                      }
                                  }}
                                  aria-label="Pilih semua ticket yang difilter"
                                  className="size-4 rounded border-brand-600 accent-brand-900"
                              />
                          ),
                          cell: ({ row }) => (
                              <input
                                  type="checkbox"
                                  checked={row.getIsSelected()}
                                  onChange={row.getToggleSelectedHandler()}
                                  aria-label={`Pilih ${row.original.subject}`}
                                  className="size-4 rounded border-brand-600 accent-brand-900"
                              />
                          ),
                      }),
                  ]
                : []),
            columnHelper.display({
                id: 'no',
                header: 'No',
                cell: (info) => (
                    <span className="tabular-nums text-slate-600">{info.row.index + 1}</span>
                ),
            }),
            columnHelper.accessor('externalId', {
                header: 'ID',
                cell: (info) => <span className="tabular-nums">{info.getValue() ?? '-'}</span>,
                enableSorting: false,
            }),
            columnHelper.accessor('reference', {
                header: 'Ticket no',
                cell: (info) => (
                    <Link
                        href={`/tickets/${info.row.original.id}`}
                        className="whitespace-nowrap font-medium text-brand-900 underline-offset-4 hover:underline"
                    >
                        {info.getValue() ?? `#${info.row.original.id}`}
                    </Link>
                ),
                enableSorting: false,
            }),
            columnHelper.accessor('externalStatus', {
                header: () => (
                    <span className="inline-flex items-center">
                        Status
                        <ColumnFilter
                            label="status"
                            value={status}
                            options={statusOptions}
                            onChange={setStatus}
                            active={status !== 'all'}
                        />
                    </span>
                ),
                cell: (info) => {
                    const value = info.getValue();
                    const meta = value ? TRISCO_STATUS[value] : undefined;

                    return meta ? (
                        <span
                            className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ring-1 ${meta.chip}`}
                        >
                            {meta.label}
                        </span>
                    ) : (
                        <TicketStatusBadge status={info.row.original.status} />
                    );
                },
                enableSorting: false,
            }),
            columnHelper.accessor('createdAt', {
                header: ({ column }) => (
                    <button
                        type="button"
                        onClick={column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1 font-semibold transition hover:text-brand-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                    >
                        Issue date
                        <span
                            className={`transition-transform ${column.getIsSorted() === 'desc' ? 'rotate-180' : ''}`}
                        >
                            <SortIcon />
                        </span>
                    </button>
                ),
                cell: (info) => (
                    <span className="whitespace-nowrap text-slate-700">
                        {formatDateTime(info.getValue())}
                    </span>
                ),
            }),
            columnHelper.accessor('category', {
                header: 'Category',
                cell: (info) => <span className="whitespace-nowrap">{info.getValue()}</span>,
                enableSorting: false,
            }),
            columnHelper.accessor('site', {
                header: 'Site',
                cell: (info) => info.getValue() ?? '-',
                enableSorting: false,
            }),
            columnHelper.accessor('issue', {
                header: 'Issue',
                cell: (info) => (
                    <Link
                        href={`/tickets/${info.row.original.id}`}
                        title={info.getValue()}
                        className="block max-w-[26rem] truncate text-slate-800 underline-offset-4 hover:underline"
                    >
                        {info.getValue()}
                    </Link>
                ),
                enableSorting: false,
            }),
            columnHelper.accessor('pic', {
                header: 'PIC',
                cell: (info) =>
                    info.getValue() ?? <span className="text-slate-500">Not yet responded</span>,
                enableSorting: false,
            }),
            columnHelper.accessor('respondDate', {
                header: 'Respond date',
                cell: (info) => <span className="whitespace-nowrap">{dateText(info.getValue())}</span>,
                enableSorting: false,
            }),
            columnHelper.display({
                id: 'counting',
                header: 'Counting',
                cell: (info) => (
                    <span className="whitespace-nowrap tabular-nums text-slate-700">
                        {elapsedLabel(info.row.original.createdAt, info.row.original.respondDate)}
                    </span>
                ),
            }),
        ];
    }, [canDelete, status, statusOptions]);

    const table = useReactTable({
        data: filtered,
        columns,
        state: { rowSelection, sorting },
        onRowSelectionChange: setRowSelection,
        onSortingChange: setSorting,
        enableRowSelection: () => canDelete,
        getRowId: (row) => String(row.id),
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
    });

    const selected = table.getSelectedRowModel().rows.map((row) => row.original.id);

    const clearSelection = () => {
        table.resetRowSelection();
    };

    const deleteSelected = () => {
        if (selected.length === 0) {
            return;
        }

        setDeleteConfirmOpen(true);
    };

    const confirmDeleteSelected = () => {
        if (selected.length === 0) {
            setDeleteConfirmOpen(false);
            return;
        }

        setDeleting(true);

        router.delete('/tickets', {
            data: { ids: selected },
            preserveScroll: true,
            onSuccess: () => {
                table.resetRowSelection();
                setDeleteConfirmOpen(false);
            },
            onFinish: () => setDeleting(false),
        });
    };

    return (
        <>
            <Head title="Tickets" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-hidden p-4 sm:p-6 2xl:p-8">
                <div className="flex h-full w-full flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-xl font-semibold text-brand-900">Tickets</h1>
                            <p className="text-sm text-slate-700">Track internal support tickets from Trisco Mobile.</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href="/ticket-queue" className={buttonVariants({ variant: 'secondary' })}>
                                Notification board
                            </Link>
                            {canSyncTrisco && (
                                <Button
                                    variant="secondary"
                                    onClick={() => router.post('/tickets/sync-trisco', {}, { preserveScroll: true })}
                                >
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
                                        <path d="M20 11a8 8 0 1 0-2.3 5.7" />
                                        <path d="M20 4v7h-7" />
                                    </svg>
                                    Sync Trisco
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="ticket-search" className="sr-only">
                            Search tickets
                        </label>
                        <input
                            id="ticket-search"
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search ticket, issue, PIC, site"
                            className={`${inputBase} w-full sm:w-80`}
                        />

                        <p className="text-xs text-slate-700">{filtered.length} ticket(s)</p>

                        {canDelete && selected.length > 0 && (
                            <>
                                <Button
                                    variant="outline"
                                    onClick={deleteSelected}
                                    className="border-red-600 text-red-700 hover:border-red-700 hover:bg-red-50"
                                >
                                    Hapus terpilah ({selected.length})
                                </Button>
                                <Button variant="ghost" onClick={clearSelection}>
                                    Hapus pilihan
                                </Button>
                            </>
                        )}
                    </div>

                    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                        <div className="min-h-0 flex-1 overflow-auto [scrollbar-color:var(--color-brand-600)_var(--color-brand-50)]">
                            <table className="w-full min-w-[1500px] border-collapse text-left text-sm">
                                <thead className="sticky top-0 z-10 bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
                                    {table.getHeaderGroups().map((headerGroup) => (
                                        <tr key={headerGroup.id}>
                                            {headerGroup.headers.map((header) => (
                                                <th
                                                    key={header.id}
                                                    scope="col"
                                                    className={
                                                        header.column.id === 'select'
                                                            ? 'w-12 px-4 py-3'
                                                            : 'px-4 py-3 font-semibold'
                                                    }
                                                >
                                                    {header.isPlaceholder
                                                        ? null
                                                        : flexRender(
                                                              header.column.columnDef.header,
                                                              header.getContext(),
                                                          )}
                                                </th>
                                            ))}
                                        </tr>
                                    ))}
                                </thead>
                                <tbody className="divide-y divide-brand-100">
                                    {table.getRowModel().rows.map((row) => (
                                        <tr key={row.id} className="transition hover:bg-slate-100/60">
                                            {row.getVisibleCells().map((cell) => (
                                                <td key={cell.id} className="px-4 py-3">
                                                    {flexRender(
                                                        cell.column.columnDef.cell,
                                                        cell.getContext(),
                                                    )}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {filtered.length === 0 && (
                                <p className="px-4 py-12 text-center text-sm text-slate-700">No tickets found.</p>
                            )}
                        </div>
                    </div>
                </div>
            </AppLayout>

            {deleteConfirmOpen && (
                <Modal title="Delete tickets" onClose={() => (deleting ? undefined : setDeleteConfirmOpen(false))}>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                        Delete {selected.length} selected ticket(s)? Comments and history will also be removed. This
                        cannot be undone.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button
                            variant="secondary"
                            onClick={() => setDeleteConfirmOpen(false)}
                            disabled={deleting}
                        >
                            No
                        </Button>
                        <Button variant="danger" onClick={confirmDeleteSelected} disabled={deleting}>
                            {deleting ? 'Deleting…' : 'Yes, delete'}
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}

