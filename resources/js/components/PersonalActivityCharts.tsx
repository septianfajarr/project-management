import { type DashboardActivity } from '../types/dashboard';
import { CHART } from '../lib/chartColors';
import { cardBase } from '../lib/styles';

const cardClass = `${cardBase} p-5`;

const TASK_SEGMENTS = [
    { key: 'Todo', label: 'Todo', color: CHART.slate },
    { key: 'In Progress', label: 'In Progress', color: CHART.orange },
    { key: 'Review', label: 'Review', color: CHART.pink },
    { key: 'Done', label: 'Done', color: CHART.green },
];

const TICKET_SEGMENTS = [
    { key: 'Request', label: 'Request', color: CHART.blue },
    { key: 'Progress', label: 'Progress', color: CHART.orange },
    { key: 'Hold', label: 'Hold', color: CHART.vermillion },
    { key: 'Done', label: 'Done', color: CHART.green },
];

const CHECKPOINT_COLORS: Record<string, string> = {
    on_time: CHART.blue,
    completion: CHART.green,
    resolution: CHART.orange,
    throughput: CHART.pink,
};

const TASK_COLOR = CHART.blue;
const TICKET_COLOR = CHART.vermillion;

export function WorkMixCard({ activity }: { activity: DashboardActivity }) {
    return (
        <section className={cardClass}>
            <h2 className="text-sm font-semibold text-slate-900">Work mix</h2>
            <p className="text-xs text-slate-500">Assigned items by current status.</p>

            <div className="mt-4 space-y-5">
                <StatusDonut title="Tasks" counts={activity.taskStatusCounts} segments={TASK_SEGMENTS} />
                <StatusDonut title="Tickets" counts={activity.ticketStatusCounts} segments={TICKET_SEGMENTS} />
            </div>
        </section>
    );
}

export function ActivityCard({ activity, className = '' }: { activity: DashboardActivity; className?: string }) {
    return (
        <section className={`${cardClass} ${className}`}>
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                    <h2 className="text-sm font-semibold text-slate-900">Your activity</h2>
                    <p className="text-xs text-slate-500">
                        Completed work per week and quality checkpoints from {formatDay(activity.range.from)} to{' '}
                        {formatDay(activity.range.to)}.
                    </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                    {activity.completedTasks} tasks · {activity.doneTickets} tickets this month
                </span>
            </div>

            <div className="mt-4 grid gap-5 lg:grid-cols-2">
                <WeeklyBars weeks={activity.weekly} />
                <CheckpointList activity={activity} />
            </div>
        </section>
    );
}

function StatusDonut({
    title,
    counts,
    segments,
}: {
    title: string;
    counts: Record<string, number>;
    segments: Array<{ key: string; label: string; color: string }>;
}) {
    const rows = segments
        .map((segment) => ({ ...segment, value: Number(counts[segment.key] ?? 0) }))
        .filter((segment) => segment.value > 0);
    const total = rows.reduce((sum, row) => sum + row.value, 0);
    const radius = 38;
    const circumference = 2 * Math.PI * radius;

    let consumed = 0;

    return (
        <div className="flex items-center gap-4">
            <div className="relative size-24 shrink-0">
                <svg
                    viewBox="0 0 100 100"
                    role="img"
                    aria-label={`${title} by status: ${
                        rows.length > 0 ? rows.map((row) => `${row.label} ${row.value}`).join(', ') : 'no items'
                    }`}
                    className="size-24 -rotate-90"
                >
                    <circle cx="50" cy="50" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="12" />
                    {rows.map((row) => {
                        const length = (row.value / total) * circumference;
                        const offset = consumed;
                        consumed += length;

                        return (
                            <circle
                                key={row.key}
                                cx="50"
                                cy="50"
                                r={radius}
                                fill="none"
                                stroke={row.color}
                                strokeWidth="12"
                                strokeDasharray={`${length} ${circumference - length}`}
                                strokeDashoffset={-offset}
                            />
                        );
                    })}
                </svg>
                <span
                    aria-hidden="true"
                    className="absolute inset-0 grid place-items-center text-lg font-semibold text-slate-900"
                >
                    {total}
                </span>
            </div>

            <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-900">{title}</p>
                {rows.length > 0 ? (
                    <ul className="mt-1.5 space-y-1">
                        {rows.map((row) => (
                            <li key={row.key} className="flex items-center justify-between gap-2 text-xs">
                                <span className="flex min-w-0 items-center gap-1.5">
                                    <span
                                        aria-hidden="true"
                                        className="size-2 shrink-0 rounded-full"
                                        style={{ backgroundColor: row.color }}
                                    />
                                    <span className="truncate text-slate-500">{row.label}</span>
                                </span>
                                <span className="font-medium text-slate-900">{row.value}</span>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="mt-1.5 text-xs text-slate-500">Nothing assigned yet.</p>
                )}
            </div>
        </div>
    );
}

function WeeklyBars({ weeks }: { weeks: DashboardActivity['weekly'] }) {
    const max = Math.max(1, ...weeks.map((week) => week.tasks + week.tickets));
    const totalTasks = weeks.reduce((sum, week) => sum + week.tasks, 0);
    const totalTickets = weeks.reduce((sum, week) => sum + week.tickets, 0);
    const summary = weeks
        .map((week) => `${week.label}: ${week.tasks} task(s), ${week.tickets} ticket(s)`)
        .join('; ');

    return (
        <figure className="min-w-0">
            <figcaption className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-slate-900">Completed per week</span>
                <span className="text-[11px] text-slate-500">Last 8 weeks</span>
            </figcaption>

            <div
                role="img"
                aria-label={`Weekly completed work. ${summary}`}
                className="mt-2 flex h-28 items-end gap-1.5"
            >
                {weeks.map((week) => {
                    const total = week.tasks + week.tickets;

                    return (
                        <div
                            key={week.label}
                            title={`${week.label}: ${week.tasks} task(s), ${week.tickets} ticket(s)`}
                            className="flex h-full min-w-0 flex-1 flex-col justify-end overflow-hidden rounded-t-sm"
                        >
                            {week.tickets > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="w-full"
                                    style={{ height: `${(week.tickets / max) * 100}%`, backgroundColor: TICKET_COLOR }}
                                />
                            )}
                            {week.tasks > 0 && (
                                <span
                                    aria-hidden="true"
                                    className="w-full"
                                    style={{ height: `${(week.tasks / max) * 100}%`, backgroundColor: TASK_COLOR }}
                                />
                            )}
                            {total === 0 && <span aria-hidden="true" className="h-px w-full bg-slate-200" />}
                        </div>
                    );
                })}
            </div>

            <div className="mt-1 flex gap-1.5">
                {weeks.map((week) => (
                    <span key={week.label} className="min-w-0 flex-1 truncate text-center text-[9px] text-slate-500">
                        {week.label}
                    </span>
                ))}
            </div>

            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500">
                <li className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: TASK_COLOR }} />
                    Tasks <span className="font-medium text-slate-900">{totalTasks}</span>
                </li>
                <li className="flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: TICKET_COLOR }} />
                    Tickets <span className="font-medium text-slate-900">{totalTickets}</span>
                </li>
            </ul>
        </figure>
    );
}

function CheckpointList({ activity }: { activity: DashboardActivity }) {
    return (
        <div className="min-w-0">
            <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-medium text-slate-900">Quality checkpoints</h3>
                <span className="text-[11px] text-slate-500">0 to 100</span>
            </div>

            <ul className="mt-2 space-y-2.5">
                {activity.checkpoints.map((checkpoint) => (
                    <li key={checkpoint.key}>
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                            <span className="font-medium text-slate-600">{checkpoint.label}</span>
                            <span className="text-slate-500">
                                {checkpoint.value === null ? 'No data' : `${checkpoint.value}%`}
                            </span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                            {checkpoint.value !== null && (
                                <div
                                    className="h-full rounded-full"
                                    style={{
                                        width: `${checkpoint.value}%`,
                                        backgroundColor: CHECKPOINT_COLORS[checkpoint.key] ?? CHART.blue,
                                    }}
                                />
                            )}
                        </div>
                    </li>
                ))}
            </ul>

            <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
                Reopened: {activity.reopened.tasks} task(s), {activity.reopened.tickets} ticket(s).{' '}
                {activity.averageResolutionHours !== null
                    ? `Average resolution ${activity.averageResolutionHours}h against a ${activity.resolutionTargetHours}h target.`
                    : `Resolution target ${activity.resolutionTargetHours}h. No resolved tickets yet.`}
            </p>
        </div>
    );
}

function formatDay(value: string): string {
    const [year, month, day] = value.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
