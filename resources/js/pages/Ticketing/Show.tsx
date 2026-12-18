import { Head, useForm } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import BackButton from '../../components/BackButton';
import Modal from '../../components/Modal';
import RequiredMark from '../../components/RequiredMark';
import SelectField from '../../components/ui/SelectField';
import Button from '../../components/ui/Button';
import TicketPriorityBadge from '../../components/TicketPriorityBadge';
import TicketStatusBadge from '../../components/TicketStatusBadge';
import AppLayout from '../../layouts/AppLayout';
import InfoItem from '../../components/ui/InfoItem';
import { formatDateTime } from '../../lib/dates';
import { fieldInputClass, textareaClass } from '../../lib/styles';
import useTicketRealtime from '../../hooks/useTicketRealtime';

type HistoryRow = {
    id: number;
    event: string;
    actor: string;
    assignee: string | null;
    fromStatus: string | null;
    toStatus: string | null;
    occurredAt: string | null;
};

type Ticket = {
    id: number;
    subject: string;
    description: string;
    status: string;
    priority: string;
    category: string;
    difficulty: string;
    csat: number | null;
    csatSource: string | null;
    firstResponseAt: string | null;
    closedReason: string | null;
    holdReason: string | null;
    requester: { name: string; username: string; email: string | null } | null;
    assignee: { id: number; name: string; username: string } | null;
    department: string | null;
    requesterDepartment: string | null;
    createdAt: string | null;
    doneAt: string | null;
};

type Props = {
    ticket: Ticket;
    priorities: string[];
    can: {
        update: boolean;
        rateCsat: boolean;
    };
    history: HistoryRow[];
    trisco: Record<string, unknown> | null;
};

const formatEvent = (event: string) =>
    event.replace(/[._-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());

const text = (value: unknown): string =>
    value === null || value === undefined || value === '' ? '-' : String(value);

const dateText = (value: unknown): string =>
    typeof value === 'string' && value !== '' ? formatDateTime(value) : '-';

export default function Show({ ticket, priorities, can, history, trisco }: Props) {
    const [editOpen, setEditOpen] = useState(false);

    const editForm = useForm({
        subject: ticket.subject,
        description: ticket.description,
        priority: ticket.priority,
    });
    const csatForm = useForm({
        csat: 0,
    });

    // Detail tiket ini ikut diperbarui tanpa refresh saat status/assignee berubah.
    useTicketRealtime({
        only: ['ticket', 'history', 'trisco'],
        ticketId: ticket.id,
    });

    const submitEdit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        editForm.patch(`/tickets/${ticket.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditOpen(false),
        });
    };

    const submitCsat = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        csatForm.patch(`/tickets/${ticket.id}/csat`, { preserveScroll: true });
    };

    return (
        <>
            <Head title={ticket.subject} />

            <AppLayout contentClassName="no-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 xl:p-8 xl:overflow-hidden">
                <div className="flex h-full min-h-0 w-full flex-col gap-4">
                    <div className="flex items-start gap-3">
                        <BackButton href="/tickets" label="Back to tickets" />
                        <div className="min-w-0">
                            <h1 className="truncate text-xl font-bold tracking-tight text-brand-900">{ticket.subject}</h1>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                <TicketStatusBadge status={ticket.status} />
                                <TicketPriorityBadge priority={ticket.priority} />
                                <span className="text-xs font-medium text-slate-500">
                                    #{ticket.id} · {ticket.department ?? 'No department'}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="grid min-h-0 flex-none gap-4 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] xl:gap-x-5">
                        <div className="no-scrollbar flex min-h-0 flex-col gap-4 xl:overflow-y-auto xl:pr-1">
                            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <h2 className="text-sm font-semibold text-brand-900">Description</h2>
                                    {can.update && (
                                        <Button type="button" variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                                            Edit ticket
                                        </Button>
                                    )}
                                </div>
                                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-brand-900">
                                    {ticket.description}
                                </p>
                            </section>

                            {trisco && (
                                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                                    <div className="flex items-center justify-between gap-3">
                                        <h2 className="text-sm font-semibold text-brand-900">Trisco mobile</h2>
                                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-600 ring-1 ring-slate-200">
                                            {text(trisco.Status)}
                                        </span>
                                    </div>

                                    <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                                        <InfoItem variant="row" label="Ticket" value={text(trisco.Activity_Ticket)} />
                                        <InfoItem variant="row" label="Activity ID" value={text(trisco.Activity_Id)} />
                                        <InfoItem variant="row" label="Category" value={text(trisco.Activity_CatName)} />
                                        <InfoItem variant="row"
                                            label="PIC"
                                            value={`${text(trisco.PIC_User)} (${text(trisco.PIC_ID)})`}
                                        />
                                        <InfoItem variant="row"
                                            label="EDP"
                                            value={`${text(trisco.PIC_EDP)} (${text(trisco.ID_EDP)})`}
                                        />
                                        <InfoItem variant="row" label="Issue date" value={dateText(trisco.Issue_Date)} />
                                        <InfoItem variant="row" label="Response" value={dateText(trisco.Respon_Date)} />
                                        <InfoItem variant="row" label="Solved" value={dateText(trisco.Solved_Date)} />
                                        <InfoItem variant="row" label="Device" value={text(trisco.Device)} />
                                        <InfoItem variant="row" label="Site" value={text(trisco.Site)} />
                                    </dl>

                                    {typeof trisco.Activity_log === 'string' && trisco.Activity_log !== '' && (
                                        <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-brand-900">
                                            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                                                Activity log
                                            </p>
                                            <p className="mt-1 whitespace-pre-wrap">{trisco.Activity_log}</p>
                                        </div>
                                    )}

                                    {(trisco.HasTroubleEvidence === true ||
                                        trisco.HasSolvedEvidence === true) && (
                                        <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                            {trisco.HasTroubleEvidence === true && (
                                                <figure>
                                                    <a
                                                        href={`/tickets/${ticket.id}/evidence/trouble`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="block overflow-hidden rounded-xl border border-slate-200"
                                                    >
                                                        <img
                                                            src={`/tickets/${ticket.id}/evidence/trouble`}
                                                            alt="Trouble evidence"
                                                            loading="lazy"
                                                            className="h-40 w-full object-contain"
                                                        />
                                                    </a>
                                                    <figcaption className="mt-1 text-[11px] text-slate-500">
                                                        Trouble evidence
                                                    </figcaption>
                                                </figure>
                                            )}
                                            {trisco.HasSolvedEvidence === true && (
                                                <figure>
                                                    <a
                                                        href={`/tickets/${ticket.id}/evidence/solved`}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="block overflow-hidden rounded-xl border border-slate-200"
                                                    >
                                                        <img
                                                            src={`/tickets/${ticket.id}/evidence/solved`}
                                                            alt="Solved evidence"
                                                            loading="lazy"
                                                            className="h-40 w-full object-contain"
                                                        />
                                                    </a>
                                                    <figcaption className="mt-1 text-[11px] text-slate-500">
                                                        Solved evidence
                                                    </figcaption>
                                                </figure>
                                            )}
                                        </div>
                                    )}
                                </section>
                            )}
                        </div>

                        <div className="no-scrollbar flex min-h-0 flex-col gap-4 xl:overflow-y-auto xl:pr-1">
                            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                                <h2 className="text-sm font-semibold text-brand-900">Details</h2>
                                <dl className="mt-3 space-y-2 text-sm">
                                    <InfoItem variant="row" label="Assignee" value={ticket.assignee?.name ?? 'Unassigned'} />
                                    <InfoItem variant="row" label="Department" value={ticket.department ?? 'Not assigned'} />
                                    <InfoItem variant="row" label="Requester dept" value={ticket.requesterDepartment ?? 'Not provided'} />
                                    <InfoItem variant="row" label="Priority" value={ticket.priority} />
                                    <InfoItem variant="row" label="Category" value={ticket.category} />
                                    <InfoItem variant="row" label="Difficulty" value={ticket.difficulty} />
                                    {ticket.status === 'Hold' && (
                                        <InfoItem variant="row" label="Hold reason" value={ticket.holdReason ?? 'No reason provided'} />
                                    )}
                                    {ticket.closedReason && (
                                        <InfoItem variant="row" label="Closed reason" value={ticket.closedReason} />
                                    )}
                                    <InfoItem variant="row" label="First response" value={ticket.firstResponseAt ? formatDateTime(ticket.firstResponseAt) : 'No response yet'} />
                                    <InfoItem variant="row" label="CSAT" value={ticket.csatSource === 'trisco_auto' ? `${ticket.csat}/5 (otomatis dari Trisco)` : (ticket.csat ? `${ticket.csat}/5` : 'Not rated')} />
                                    <InfoItem variant="row" label="Created" value={formatDateTime(ticket.createdAt)} />
                                    <InfoItem variant="row" label="Done" value={ticket.doneAt ? formatDateTime(ticket.doneAt) : 'Not done'} />
                                </dl>
                            </section>

                            {can.rateCsat && ticket.status === 'Done' && ticket.csat === null && ticket.csatSource !== 'trisco_auto' && (
                                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                                    <h2 className="text-sm font-semibold text-brand-900">Rate the service</h2>
                                    <p className="mt-1 text-xs text-slate-700">1 = poor, 5 = excellent.</p>
                                    <form onSubmit={submitCsat} className="mt-3 space-y-3">
                                        <div className="flex flex-wrap gap-1">
                                            {[1, 2, 3, 4, 5].map((value) => (
                                                <button
                                                    key={value}
                                                    type="button"
                                                    aria-pressed={csatForm.data.csat === value}
                                                    onClick={() => csatForm.setData('csat', value)}
                                                    className={`min-h-11 min-w-11 rounded-full border text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                                                        csatForm.data.csat === value
                                                            ? 'border-brand-900 bg-brand-900 text-white'
                                                            : 'border-brand-600 text-brand-900 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    {value}
                                                </button>
                                            ))}
                                        </div>
                                        {csatForm.errors.csat && <p role="alert" className="text-sm text-red-600">{csatForm.errors.csat}</p>}
                                        <Button type="submit" disabled={csatForm.processing || csatForm.data.csat === 0} className="w-full">
                                            Submit rating
                                        </Button>
                                    </form>
                                </section>
                            )}

                            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                                <h2 className="text-sm font-semibold text-brand-900">History</h2>
                                <ol className="mt-3">
                                    {history.length > 0 ? (
                                        history.map((row, index) => (
                                            <li key={row.id} className="relative pb-4 pl-5 last:pb-0">
                                                {index < history.length - 1 && (
                                                    <span
                                                        aria-hidden="true"
                                                        className="absolute bottom-0 left-[3px] top-3 w-px bg-brand-100"
                                                    />
                                                )}
                                                <span
                                                    aria-hidden="true"
                                                    className="absolute left-0 top-1.5 size-[7px] rounded-full bg-brand-600"
                                                />
                                                <p className="text-xs font-semibold text-brand-900">{formatEvent(row.event)}</p>
                                                <p className="mt-0.5 text-xs text-slate-600">
                                                    {row.actor}
                                                    {row.assignee ? ` untuk ${row.assignee}` : ''}
                                                    {row.fromStatus ? ` · ${row.fromStatus} ke ${row.toStatus}` : ''}
                                                </p>
                                                <p className="mt-0.5 text-[11px] text-slate-500">{formatDateTime(row.occurredAt)}</p>
                                            </li>
                                        ))
                                    ) : (
                                        <li className="text-xs text-slate-700">No history yet.</li>
                                    )}
                                </ol>
                            </section>
                        </div>
                    </div>
                </div>
            </AppLayout>

            {editOpen && (
                <Modal title="Edit ticket" onClose={() => setEditOpen(false)}>
                    <form onSubmit={submitEdit} className="mt-5 space-y-4">
                        <div>
                            <label htmlFor="edit-subject" className="text-sm font-medium text-brand-900">
                                Subject
                                <RequiredMark />
                            </label>
                            <input
                                id="edit-subject"
                                value={editForm.data.subject}
                                onChange={(event) => editForm.setData('subject', event.target.value)}
                                className={fieldInputClass}
                                required
                            />
                            {editForm.errors.subject && (
                                <p role="alert" className="mt-1.5 text-sm text-red-600">
                                    {editForm.errors.subject}
                                </p>
                            )}
                        </div>

                        <div>
                            <label htmlFor="edit-description" className="text-sm font-medium text-brand-900">
                                Description
                                <RequiredMark />
                            </label>
                            <textarea
                                id="edit-description"
                                rows={6}
                                value={editForm.data.description}
                                onChange={(event) => editForm.setData('description', event.target.value)}
                                className={`${textareaClass} mt-1.5`}
                                required
                            />
                            {editForm.errors.description && (
                                <p role="alert" className="mt-1.5 text-sm text-red-600">
                                    {editForm.errors.description}
                                </p>
                            )}
                        </div>

                        <div>
                            <label htmlFor="edit-priority" className="text-sm font-medium text-brand-900">
                                Priority
                                <RequiredMark />
                            </label>
                            <SelectField
                                id="edit-priority"
                                value={editForm.data.priority}
                                onChange={(value) => editForm.setData('priority', value)}
                                options={priorities.map((priority) => ({ value: priority, label: priority }))}
                                invalid={Boolean(editForm.errors.priority)}
                            />
                            {editForm.errors.priority && (
                                <p role="alert" className="mt-1.5 text-sm text-red-600">
                                    {editForm.errors.priority}
                                </p>
                            )}
                        </div>

                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="secondary" onClick={() => setEditOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={editForm.processing}>
                                Save changes
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}

        </>
    );
}
