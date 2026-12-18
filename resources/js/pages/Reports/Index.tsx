import { Head, router } from '@inertiajs/react';
import { useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import { formatDateTime } from '../../lib/dates';
import { CHART_PALETTE } from '../../lib/chartColors';
import { inputBase } from '../../lib/styles';

type BreakdownRow = {
    key: string;
    total: number;
};

type RecentRow = {
    id: number;
    time: string | null;
    actor: string;
    event: string;
    detail: string;
};

type Props = {
    module: string;
    period: string;
    total: number;
    breakdown: BreakdownRow[];
    recent: RecentRow[];
    scope: string;
    from: string;
    to: string;
};

const MODULES: Array<[string, string]> = [
    ['project', 'Project'],
    ['ticketing', 'Ticketing'],
    ['security', 'Security'],
];

const PERIODS: Array<[string, string]> = [
    ['daily', 'Daily'],
    ['monthly', 'Monthly'],
    ['yearly', 'Yearly'],
];

const PALETTE = CHART_PALETTE;

const formatKey = (key: string) =>
    key.replace(/[._-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());

export default function Index({ module, period, total, breakdown, recent, scope, from, to }: Props) {
    const [fromDate, setFromDate] = useState(from);
    const [toDate, setToDate] = useState(to);

    const visit = (nextModule: string, nextPeriod: string, nextFrom = fromDate, nextTo = toDate) => {
        router.get(
            '/reports',
            { module: nextModule, period: nextPeriod, from: nextFrom, to: nextTo },
            { preserveState: true, preserveScroll: true },
        );
    };

    const max = Math.max(1, ...breakdown.map((row) => row.total));
    const moduleLabel = MODULES.find(([key]) => key === module)?.[1] ?? module;
    const periodLabel = PERIODS.find(([key]) => key === period)?.[1] ?? period;

    return (
        <>
            <Head title="Reports" />

            <AppLayout contentClassName="no-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8 xl:overflow-hidden">
                <div className="flex min-h-0 w-full flex-col gap-4 xl:h-full">
                    <PageHeader
                        title="Reports"
                        description="Daily, monthly, and yearly activity for tickets and security, with a custom date range for projects."
                        titleAdornment={
                            <span className="rounded-full bg-white px-3 py-1.5 text-xs font-medium text-brand-900 ring-1 ring-brand-100">
                                {scope}
                            </span>
                        }
                        toolbar={
                            <>
                                <div
                                    role="group"
                                    aria-label="Report module"
                                    className="flex w-fit gap-1 rounded-xl border border-slate-200 bg-white p-1"
                                >
                                    {MODULES.map(([key, label]) => (
                                        <button
                                            key={key}
                                            type="button"
                                            aria-pressed={module === key}
                                            onClick={() => visit(key, period)}
                                            className={`rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                                                module === key
                                                    ? 'bg-brand-900 text-white shadow-sm'
                                                    : 'text-brand-900 hover:bg-slate-100'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                </div>

                                {module !== 'project' ? (
                                    <div
                                        role="group"
                                        aria-label="Report period"
                                        className="flex w-fit gap-1 rounded-xl border border-slate-200 bg-white p-1"
                                    >
                                        {PERIODS.map(([key, label]) => (
                                            <button
                                                key={key}
                                                type="button"
                                                aria-pressed={period === key}
                                                onClick={() => visit(module, key)}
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
                                ) : (
                                    <div className="flex flex-wrap items-center gap-2">
                                        <label htmlFor="report-from" className="text-xs font-medium text-slate-700">From</label>
                                        <input id="report-from" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className={`${inputBase} w-auto px-3`} />
                                        <label htmlFor="report-to" className="text-xs font-medium text-slate-700">To</label>
                                        <input id="report-to" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className={`${inputBase} w-auto px-3`} />
                                        <Button type="button" onClick={() => visit('project', period, fromDate, toDate)}>Apply</Button>
                                    </div>
                                )}
                            </>
                        }
                    />

                    <div className="grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
                        <div className="flex min-h-0 flex-col gap-4">
                            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                                    {module === 'project'
                                        ? `Project activity, ${from} to ${to}`
                                        : `${moduleLabel} activity, ${periodLabel.toLowerCase()}`}
                                </p>
                                <p className="mt-2 text-4xl font-semibold text-brand-900">{total}</p>
                                <p className="mt-1 text-sm text-slate-700">
                                    {total === 0
                                        ? 'No events recorded in this period.'
                                        : 'events recorded in this period.'}
                                </p>
                            </section>

                            <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                                <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-3 py-2">
                                    <h2 className="text-sm font-semibold text-brand-900">Recent activity</h2>
                                    <span className="text-xs text-slate-700">{recent.length} shown</span>
                                </div>

                                <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
                                    <table className="w-full border-collapse text-left text-sm">
                                        <thead className="sticky top-0 z-10 bg-brand-100 text-xs uppercase tracking-wide text-brand-900">
                                            <tr>
                                                <th scope="col" className="px-3 py-2 font-semibold">Time</th>
                                                <th scope="col" className="px-3 py-2 font-semibold">Actor</th>
                                                <th scope="col" className="px-3 py-2 font-semibold">Event</th>
                                                <th scope="col" className="px-3 py-2 font-semibold">Detail</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-brand-100">
                                            {recent.map((row) => (
                                                <tr key={row.id} className="transition hover:bg-slate-100/60">
                                                    <td className="whitespace-nowrap px-3 py-2 text-slate-700">
                                                        {formatDateTime(row.time)}
                                                    </td>
                                                    <td className="px-3 py-2">{row.actor}</td>
                                                    <td className="px-3 py-2">
                                                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-brand-900 ring-1 ring-brand-100">
                                                            {formatKey(row.event)}
                                                        </span>
                                                    </td>
                                                    <td className="px-3 py-2">{row.detail}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>

                                    {recent.length === 0 && (
                                        <p className="px-4 py-12 text-center text-sm text-slate-700">
                                            No {moduleLabel.toLowerCase()} activity in this period.
                                        </p>
                                    )}
                                </div>
                            </section>
                        </div>

                        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                            <div className="border-b border-slate-200 px-3 py-2">
                                <h2 className="text-sm font-semibold text-brand-900">Events by type</h2>
                                <p className="text-xs text-slate-700">What happened most in this period.</p>
                            </div>

                            <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-4">
                                {breakdown.length > 0 ? (
                                    <ul className="space-y-4">
                                        {breakdown.map((row, index) => (
                                            <li key={row.key}>
                                                <div className="flex items-baseline justify-between gap-3 text-sm">
                                                    <span className="min-w-0 truncate font-medium text-brand-900" title={formatKey(row.key)}>
                                                        {formatKey(row.key)}
                                                    </span>
                                                    <span className="shrink-0 text-slate-700">{row.total}</span>
                                                </div>
                                                <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{
                                                            width: `${(row.total / max) * 100}%`,
                                                            backgroundColor: PALETTE[index % PALETTE.length],
                                                        }}
                                                    />
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="py-8 text-center text-sm text-slate-700">
                                        No events to break down yet.
                                    </p>
                                )}
                            </div>
                        </section>
                    </div>
                </div>
            </AppLayout>
        </>
    );
}
