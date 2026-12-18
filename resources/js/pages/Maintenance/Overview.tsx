import { Head, Link, router } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import PageHeader from '../../components/ui/PageHeader';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import SelectField from '../../components/ui/SelectField';
import { formatDateTime } from '../../lib/dates';
import { cardBase, inputBase } from '../../lib/styles';

type TypeMeta = { key: string; label: string; items: Array<{ key: string; label: string }> };

type SummaryRow = {
    type: string;
    label: string;
    pending: number;
    done: number;
    units: number;
};

type TaskRow = {
    id: number;
    unitId: number;
    unitCode: string | null;
    unitName: string | null;
    unitType: string | null;
    schedule: string | null;
    status: string;
    checkedBy: string | null;
    checkedAt: string | null;
};

type LogRow = {
    id: number;
    unit: string | null;
    unitName: string | null;
    component: string;
    oldValue: string | null;
    newValue: string | null;
    reason: string | null;
    actor: string;
    createdAt: string | null;
};

type Props = {
    types: TypeMeta[];
    filter: { type: string };
    summary: SummaryRow[];
    todayTasks: TaskRow[];
    recentLogs: LogRow[];
    todayLabel: string;
};

const TYPE_HREF: Record<string, string> = {
    doorlock: '/maintenance/doorlock',
    cctv: '/maintenance/cctv',
    pc: '/maintenance/pc-physical',
};

export default function Overview({ types, filter, summary, todayTasks, recentLogs, todayLabel }: Props) {
    const [scan, setScan] = useState('');
    const [generating, setGenerating] = useState(false);

    const generate = () => {
        setGenerating(true);
        router.post('/maintenance/generate', {}, {
            preserveScroll: true,
            onFinish: () => setGenerating(false),
        });
    };

    const submitScan = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (scan.trim() === '') {
            return;
        }

        router.post('/maintenance/scan', { code: scan.trim() }, {
            preserveScroll: true,
            onSuccess: () => setScan(''),
        });
    };

    return (
        <>
            <Head title="Maintenance & inspection" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8">
                <div className="flex w-full flex-col gap-4">
                    <PageHeader
                        title="Maintenance & inspection"
                        description={`Operation queue for ${todayLabel}.`}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                            <SelectField
                                variant="filter"
                                label="Category"
                                value={filter.type}
                                onChange={(value) =>
                                    router.get('/maintenance', value !== '' ? { type: value } : {}, {
                                        preserveScroll: true,
                                        replace: true,
                                    })
                                }
                                options={[
                                    { value: '', label: 'All categories' },
                                    ...types.map((type) => ({ value: type.key, label: type.label })),
                                ]}
                            />

                            <Button variant="secondary" onClick={generate} disabled={generating}>
                                {generating ? 'Generating…' : 'Generate daily'}
                            </Button>

                            <form onSubmit={submitScan} className="flex items-center gap-2">
                                <label htmlFor="scan-code" className="sr-only">
                                    Scan asset code
                                </label>
                                <input
                                    id="scan-code"
                                    value={scan}
                                    onChange={(event) => setScan(event.target.value)}
                                    placeholder="Asset code"
                                    className={`${inputBase} h-11 w-40`}
                                />
                                <Button type="submit">Scan asset</Button>
                            </form>
                        </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                        {summary.map((row) => (
                            <Link
                                key={row.type}
                                href={TYPE_HREF[row.type] ?? '/maintenance'}
                                className={`${cardBase} block p-4 transition hover:border-brand-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900`}
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-semibold text-brand-900">{row.label}</p>
                                    <Badge tone={row.pending > 0 ? 'warning' : 'success'}>
                                        {row.pending > 0 ? `${row.pending} pending` : 'clear'}
                                    </Badge>
                                </div>
                                <p className="mt-3 text-2xl font-semibold tabular-nums text-slate-900">
                                    {row.units}
                                    <span className="ml-1 text-xs font-normal text-slate-500">units</span>
                                </p>
                                <p className="mt-1 text-xs text-slate-500">{row.done} checked today</p>
                            </Link>
                        ))}
                    </div>

                    <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                        <section className={`${cardBase} flex min-h-0 flex-col p-4`}>
                            <h2 className="text-sm font-semibold text-brand-900">Today&apos;s queue</h2>
                            <p className="text-xs text-slate-500">Tasks generated for {todayLabel}.</p>

                            {todayTasks.length > 0 ? (
                                <div className="no-scrollbar mt-3 min-h-0 flex-1 overflow-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900 [&>th]:px-2 [&>th]:py-2">
                                                <th scope="col">Unit</th>
                                                <th scope="col">Schedule</th>
                                                <th scope="col">Status</th>
                                                <th scope="col">Checked by</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {todayTasks.map((task) => (
                                                <tr key={task.id} className="hover:bg-slate-50">
                                                    <td className="px-2 py-2">
                                                        <Link
                                                            href={`${TYPE_HREF[task.unitType ?? ''] ?? '/maintenance'}?unit=${task.unitId}`}
                                                            className="font-medium text-brand-900 underline-offset-4 hover:underline"
                                                        >
                                                            {task.unitCode ?? '-'}
                                                        </Link>
                                                        <span className="block text-xs text-slate-500">{task.unitName}</span>
                                                    </td>
                                                    <td className="px-2 py-2 text-slate-600">{task.schedule ?? '-'}</td>
                                                    <td className="px-2 py-2">
                                                        <Badge tone={task.status === 'done' ? 'success' : 'warning'}>
                                                            {task.status === 'done' ? 'Done' : 'Pending'}
                                                        </Badge>
                                                    </td>
                                                    <td className="px-2 py-2 text-xs text-slate-500">
                                                        {task.checkedBy ? `${task.checkedBy} · ${formatDateTime(task.checkedAt)}` : '–'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <p className="mt-4 text-sm text-slate-500">
                                    No tasks today. Use Generate daily.
                                </p>
                            )}
                        </section>

                        <section className={`${cardBase} p-4`}>
                            <h2 className="text-sm font-semibold text-brand-900">Recent changes</h2>
                            <p className="text-xs text-slate-500">Latest audit entries across assets.</p>

                            {recentLogs.length > 0 ? (
                                <ul className="mt-3 divide-y divide-slate-100">
                                    {recentLogs.map((log) => (
                                        <li key={log.id} className="py-2">
                                            <p className="truncate text-sm font-medium text-slate-900">
                                                {log.unit ?? '–'} · {log.component}
                                            </p>
                                            <p className="truncate text-xs text-slate-500">
                                                {log.oldValue ?? '–'} → {log.newValue ?? '–'}
                                                {log.reason ? ` · ${log.reason}` : ''}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                {log.actor} · {formatDateTime(log.createdAt)}
                                            </p>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="mt-4 text-sm text-slate-500">No changes recorded yet.</p>
                            )}
                        </section>
                    </div>
                </div>
            </AppLayout>
        </>
    );
}
