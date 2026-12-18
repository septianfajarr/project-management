import { Head } from '@inertiajs/react';
import { useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import PageHeader from '../../components/ui/PageHeader';
import SelectField from '../../components/ui/SelectField';
import { formatDateTime } from '../../lib/dates';
import { inputBase } from '../../lib/styles';

type TypeMeta = { key: string; label: string };

type LogRow = {
    id: number;
    unit: string | null;
    unitName: string | null;
    unitType: string | null;
    actor: string;
    component: string;
    oldValue: string | null;
    newValue: string | null;
    reason: string | null;
    createdAt: string | null;
};

type Props = {
    types: TypeMeta[];
    logs: LogRow[];
    filters: { type: string; search: string };
};

export default function ChangeLogs({ types, logs, filters }: Props) {
    const [type, setType] = useState(filters.type);
    const [search, setSearch] = useState(filters.search);

    const term = search.trim().toLowerCase();
    const filtered = logs.filter((log) => {
        if (type !== '' && log.unitType !== type) {
            return false;
        }

        if (term === '') {
            return true;
        }

        return [
            log.unit,
            log.unitName,
            log.component,
            log.oldValue,
            log.newValue,
            log.reason,
            log.actor,
        ].some((value) => (value ?? '').toLowerCase().includes(term));
    });

    return (
        <>
            <Head title="Maintenance change log" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8">
                <section className="flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                    <div className="p-4 pb-3">
                    <PageHeader
                        title="Change log & audit"
                        description="Every component change across maintenance assets."
                        backHref="/maintenance"
                    />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
                        <label htmlFor="log-search" className="sr-only">Search logs</label>
                        <input
                            id="log-search"
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                            placeholder="Search unit, component, value, actor"
                            className={`${inputBase} w-full sm:max-w-sm`}
                        />
                        <SelectField
                            variant="filter"
                            label="Category"
                            value={type}
                            onChange={setType}
                            options={[
                                { value: '', label: 'All categories' },
                                ...types.map((item) => ({ value: item.key, label: item.label })),
                            ]}
                        />
                        <span className="text-xs text-slate-500">{filtered.length} entries</span>
                    </div>

                        <div className="no-scrollbar min-h-0 flex-1 overflow-auto border-t border-slate-200">
                            <table className="w-full min-w-[60rem] text-left text-sm">
                                <thead>
                                    <tr className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900">
                                        <th scope="col" className="px-3 py-2">Time</th>
                                        <th scope="col" className="px-3 py-2">Unit</th>
                                        <th scope="col" className="px-3 py-2">Component</th>
                                        <th scope="col" className="px-3 py-2">Old value</th>
                                        <th scope="col" className="px-3 py-2">New value</th>
                                        <th scope="col" className="px-3 py-2">Reason</th>
                                        <th scope="col" className="px-3 py-2">Actor</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filtered.map((log) => (
                                        <tr key={log.id} className="align-top hover:bg-slate-50/60">
                                            <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                                                {formatDateTime(log.createdAt)}
                                            </td>
                                            <td className="px-3 py-2">
                                                <span className="font-mono text-xs font-semibold text-brand-900">
                                                    {log.unit ?? '–'}
                                                </span>
                                                <span className="block text-xs text-slate-500">{log.unitName}</span>
                                            </td>
                                            <td className="px-3 py-2 font-medium text-slate-900">{log.component}</td>
                                            <td className="px-3 py-2 text-slate-600">{log.oldValue ?? '–'}</td>
                                            <td className="px-3 py-2 text-slate-600">{log.newValue ?? '–'}</td>
                                            <td className="px-3 py-2 text-slate-600">{log.reason ?? '–'}</td>
                                            <td className="px-3 py-2 text-slate-600">{log.actor}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {filtered.length === 0 && (
                            <p className="px-4 py-12 text-center text-sm text-slate-500">
                                No change log entries match these filters.
                            </p>
                        )}
                </section>
            </AppLayout>
        </>
    );
}
