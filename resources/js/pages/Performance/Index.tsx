import { Head, router } from '@inertiajs/react';
import AppLayout from '../../layouts/AppLayout';
import { type PerformanceSummary } from '../../types/performance';

type Props = {
    period: string;
    summary: PerformanceSummary;
};

const PERIODS: Array<[string, string]> = [
    ['monthly', 'Monthly'],
    ['yearly', 'Yearly'],
];

export default function Index({ period, summary }: Props) {
    const visit = (nextPeriod: string) => {
        router.get('/performance', { period: nextPeriod }, { preserveState: true, preserveScroll: true });
    };

    return (
        <>
            <Head title="Performance" />

            <AppLayout>
                <div className="flex h-full w-full flex-col gap-4">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h1 className="text-xl font-semibold text-brand-900">Performance</h1>
                            <p className="text-sm text-slate-700">
                                Combined project and ticket performance for staff and operators.
                            </p>
                        </div>
                        <span className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-brand-900 ring-1 ring-brand-100">
                            {summary.scope}
                        </span>
                    </div>

                    <div
                        role="group"
                        aria-label="Performance period"
                        className="flex w-fit gap-1 rounded-full border border-slate-200 bg-white p-1"
                    >
                        {PERIODS.map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={period === key}
                                onClick={() => visit(key)}
                                className={`rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                                    period === key
                                        ? 'bg-brand-900 text-white shadow-sm'
                                        : 'text-brand-900 hover:bg-slate-100'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
                        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                                Overall score, {summary.period}
                            </p>
                            <p className="mt-2 text-4xl font-semibold text-brand-900">
                                {summary.score ?? 'N/A'}
                            </p>
                            <p className="mt-1 text-sm text-slate-700">
                                {summary.score === null
                                    ? 'Insufficient data for a score.'
                                    : `Based on ${summary.sample} completed items.`}
                            </p>
                            <p className="mt-1 text-xs text-slate-700">
                                {summary.from} to {summary.to}
                            </p>

                            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                                <ScoreBar label="Project" value={summary.projectScore} />
                                <ScoreBar label="Ticket" value={summary.ticketScore} />
                            </div>
                        </section>

                        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                            <h2 className="text-sm font-semibold text-brand-900">How the score is built</h2>
                            <ul className="mt-3 space-y-2 text-sm text-slate-700">
                                <li>Project: on-time 60%, completion 25%, rework 15%.</li>
                                <li>Ticket: resolution time 60%, throughput 25%, rework 15%.</li>
                                <li>Overall: project 50%, ticket 50%.</li>
                                <li>Minimum sample: 3 completed items.</li>
                            </ul>
                        </section>
                    </div>

                    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                            <h2 className="text-sm font-semibold text-brand-900">Team performance</h2>
                            <p className="text-xs text-slate-700">{summary.users.length} user(s)</p>
                        </div>

                        <div className="min-h-0 flex-1 overflow-auto [scrollbar-color:var(--color-brand-600)_var(--color-brand-50)]">
                            <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                                <thead className="sticky top-0 z-10 bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
                                    <tr>
                                        <th scope="col" className="px-4 py-3 font-semibold">User</th>
                                        <th scope="col" className="px-4 py-3 font-semibold">Department</th>
                                        <th scope="col" className="px-4 py-3 font-semibold">Score</th>
                                        <th scope="col" className="px-4 py-3 font-semibold">Sample</th>
                                        <th scope="col" className="px-4 py-3 font-semibold">Project</th>
                                        <th scope="col" className="px-4 py-3 font-semibold">Ticket</th>
                                        <th scope="col" className="px-4 py-3 font-semibold">Tasks</th>
                                        <th scope="col" className="px-4 py-3 font-semibold">Tickets</th>
                                        <th scope="col" className="px-4 py-3 font-semibold">Open / Overdue</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-brand-100">
                                    {summary.users.map((user) => (
                                        <tr key={user.id} className="transition hover:bg-slate-100/60">
                                            <td className="px-4 py-3">
                                                <p className="font-medium text-brand-900">{user.name}</p>
                                                <p className="text-xs text-slate-700">@{user.username}</p>
                                            </td>
                                            <td className="px-4 py-3">{user.department ?? 'Not assigned'}</td>
                                            <td className="px-4 py-3 font-semibold">{user.score ?? 'N/A'}</td>
                                            <td className="px-4 py-3">{user.sample}</td>
                                            <td className="px-4 py-3">{user.projectScore ?? 'N/A'}</td>
                                            <td className="px-4 py-3">{user.ticketScore ?? 'N/A'}</td>
                                            <td className="px-4 py-3">
                                                <p>{user.completedTasks} done</p>
                                                <p className="text-xs text-slate-700">{user.onTimeTasks} on time</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p>{user.doneTickets} done</p>
                                                <p className="text-xs text-slate-700">
                                                    {user.averageResolutionHours !== null
                                                        ? `${user.averageResolutionHours}h avg`
                                                        : 'No resolution data'}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p>{user.openTickets} ticket(s)</p>
                                                <p className="text-xs text-slate-700">{user.overdueTasks} overdue task(s)</p>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {summary.users.length === 0 && (
                                <p className="px-4 py-12 text-center text-sm text-slate-700">
                                    No staff or operators in this scope yet.
                                </p>
                            )}
                        </div>
                    </section>
                </div>
            </AppLayout>
        </>
    );
}

function ScoreBar({ label, value }: { label: string; value: number | null }) {
    return (
        <div>
            <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium text-brand-900">{label}</span>
                <span className="text-slate-700">{value ?? 'N/A'}</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                    className="h-full rounded-full bg-brand-600"
                    style={{ width: `${value ?? 0}%` }}
                />
            </div>
        </div>
    );
}
