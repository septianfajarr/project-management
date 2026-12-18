import { Head, Link } from '@inertiajs/react';
import AppLayout from '../../layouts/AppLayout';
import PageHeader from '../../components/ui/PageHeader';
import Badge from '../../components/ui/Badge';
import { formatDateTime } from '../../lib/dates';
import { cardBase } from '../../lib/styles';

type AssetRow = {
    id: number;
    assetId: string;
    category: string;
    department: string | null;
    pic: string | null;
    picName: string | null;
    status: string;
    updatedAt: string | null;
};

type CountRow = { label: string; value: number };

type Props = {
    total: number;
    printed: number;
    unprinted: number;
    statusCounts: Array<{ status: string; count: number }>;
    categoryCounts: CountRow[];
    departmentCounts: CountRow[];
    recent: AssetRow[];
};

const STATUS_TONE: Record<string, 'success' | 'neutral' | 'warning' | 'danger'> = {
    Active: 'success',
    'Non Active': 'neutral',
    Maintenance: 'warning',
    Retired: 'danger',
};

export default function Overview({
    total,
    printed,
    unprinted,
    statusCounts,
    categoryCounts,
    departmentCounts,
    recent,
}: Props) {
    const active = statusCounts.find((row) => row.status === 'Active')?.count ?? 0;

    return (
        <>
            <Head title="Data asset overview" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8">
                <div className="flex w-full flex-col gap-4">
                    <PageHeader
                        title="Data asset overview"
                        description="Inventory summary from the asset records."
                        backHref="/settings/assets"
                    />

                    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
                        {[
                            { label: 'Total assets', value: total, note: 'all records' },
                            { label: 'Active', value: active, note: 'in use' },
                            { label: 'Printed', value: printed, note: 'label printed' },
                            { label: 'Not printed', value: unprinted, note: 'waiting' },
                        ].map((item) => (
                            <div key={item.label} className="bg-white px-4 py-3">
                                <p className="text-xs font-medium text-slate-500">{item.label}</p>
                                <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
                                    {item.value}
                                </p>
                                <p className="text-[11px] text-slate-500">{item.note}</p>
                            </div>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {statusCounts.map((row) => (
                            <Badge key={row.status} tone={STATUS_TONE[row.status] ?? 'neutral'}>
                                {row.status} {row.count}
                            </Badge>
                        ))}
                    </div>

                    <div className="grid gap-4 xl:grid-cols-2">
                        <Breakdown
                            title="By category"
                            description="Assets per category (master asset)."
                            rows={categoryCounts}
                            hrefFor={(label) => `/settings/assets?category=${encodeURIComponent(label)}`}
                        />
                        <Breakdown
                            title="By department"
                            description="Assets per owning department."
                            rows={departmentCounts}
                            hrefFor={() => '/settings/assets'}
                        />
                    </div>

                    <section className={cardBase}>
                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                            <h2 className="text-sm font-semibold text-brand-900">Recently updated</h2>
                            <Link
                                href="/settings/assets"
                                className="text-xs font-medium text-brand-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                            >
                                Open data asset
                            </Link>
                        </div>

                        <div className="no-scrollbar overflow-x-auto border-t border-slate-200">
                            <table className="w-full min-w-[48rem] text-left text-sm">
                                <thead>
                                    <tr className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900">
                                        <th scope="col" className="px-3 py-2">Asset ID</th>
                                        <th scope="col" className="px-3 py-2">Category</th>
                                        <th scope="col" className="px-3 py-2">Department</th>
                                        <th scope="col" className="px-3 py-2">PIC</th>
                                        <th scope="col" className="px-3 py-2">Status</th>
                                        <th scope="col" className="px-3 py-2">Updated</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {recent.map((asset) => (
                                        <tr key={asset.id} className="hover:bg-slate-50/60">
                                            <td className="px-3 py-2 font-medium text-brand-900">{asset.assetId}</td>
                                            <td className="px-3 py-2 text-slate-600">{asset.category}</td>
                                            <td className="px-3 py-2 text-slate-600">{asset.department ?? '–'}</td>
                                            <td className="px-3 py-2 text-slate-600">{asset.picName ?? asset.pic ?? '–'}</td>
                                            <td className="px-3 py-2">
                                                <Badge tone={STATUS_TONE[asset.status] ?? 'neutral'}>{asset.status}</Badge>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-2 text-xs text-slate-500">
                                                {formatDateTime(asset.updatedAt)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {recent.length === 0 && (
                            <p className="border-t border-slate-200 px-4 py-12 text-center text-sm text-slate-500">
                                No asset records yet.
                            </p>
                        )}
                    </section>
                </div>
            </AppLayout>
        </>
    );
}

function Breakdown({
    title,
    description,
    rows,
    hrefFor,
}: {
    title: string;
    description: string;
    rows: CountRow[];
    hrefFor: (label: string) => string;
}) {
    const max = Math.max(1, ...rows.map((row) => row.value));

    return (
        <section className={`${cardBase} p-4`}>
            <h2 className="text-sm font-semibold text-brand-900">{title}</h2>
            <p className="text-xs text-slate-500">{description}</p>

            {rows.length > 0 ? (
                <ul className="mt-3 space-y-2">
                    {rows.map((row) => (
                        <li key={row.label}>
                            <Link
                                href={hrefFor(row.label)}
                                className="group block rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                            >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="truncate text-slate-600 group-hover:text-brand-900">{row.label}</span>
                                    <span className="shrink-0 font-semibold tabular-nums text-slate-900">{row.value}</span>
                                </div>
                                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                        className="h-full rounded-full bg-brand-600"
                                        style={{ width: `${Math.max(3, (row.value / max) * 100)}%` }}
                                    />
                                </div>
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="mt-4 text-sm text-slate-500">No asset records yet.</p>
            )}
        </section>
    );
}
