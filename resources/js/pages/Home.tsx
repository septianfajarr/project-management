import { Head, Link, router, usePage } from '@inertiajs/react';
import { Layers } from 'lucide-react';
import { useEcho } from '@laravel/echo-react';
import { type ReactNode, useCallback, useEffect, useRef } from 'react';
import AppLayout from '../layouts/AppLayout';
import TicketStatusBadge from '../components/TicketStatusBadge';
import { type PerformanceSummary } from '../types/performance';
import { CHART } from '../lib/chartColors';

type SharedProps = {
    auth: {
        user: {
            id: number;
            name: string;
            username: string;
            role: string | null;
            canHandleTickets?: boolean;
        } | null;
    };
};

type DashboardSummary = {
    personal: {
        openTasks: number;
        overdueTasks: number;
        openTickets: number;
        createdOpenTickets: number;
        tasksTotal: number;
        tasksDone: number;
        completionRate: number;
        averageTaskHours: number | null;
        ticketsTaken: number;
        ticketsDone: number;
        ticketCompletionRate: number;
        department: string | null;
        grade: string | null;
        assignedTasks: Array<{
            id: number;
            title: string;
            project: string | null;
            projectId: number;
            status: string;
            dueDate: string | null;
        }>;
        assignedTickets: Array<{
            id: number;
            subject: string;
            status: string;
            priority: string;
            owner: string;
            createdAt: string | null;
        }>;
        activity: {
            range: { from: string; to: string };
            taskStatusCounts: Record<string, number>;
            ticketStatusCounts: Record<string, number>;
            weekly: Array<{ label: string; tasks: number; tickets: number }>;
            checkpoints: Array<{ key: string; label: string; value: number | null }>;
            reopened: { tasks: number; tickets: number };
            completedTasks: number;
            doneTickets: number;
            averageResolutionHours: number | null;
            resolutionTargetHours: number;
            throughputTarget: number;
        } | null;
    };
    department: {
        projectsActive: number;
        projectsOverdue: number;
        projectsCompleted: number;
        ticketsOpen: number;
        ticketsHold: number;
        ticketsDone: number;
        securityEvents: number;
        projectStatusCounts: Record<string, number>;
        ticketStatusCounts: Record<string, number>;
        weeklyTickets: Array<{ label: string; created: number; done: number }>;
        ticketsByDepartment: Array<{ label: string; value: number }>;
    } | null;
    admin: {
        users: number;
        pendingRegistrations: number;
        departments: number;
        departmentsOverview: Array<{ id: number; name: string; projects: number; members: number }>;
        pendingRegistrationsList: Array<{
            id: number;
            name: string;
            username: string;
            department: string | null;
            requestedAt: string | null;
        }>;
    } | null;
    dailyTickets: Array<{
        date: string;
        label: string;
        day: number;
        created: number;
        done: number;
    }>;
    dailyScope: string;
};

type HomeProps = {
    performance: PerformanceSummary | null;
    summary: DashboardSummary;
};

const PROJECT_SEGMENTS = [
    { key: 'Planning', label: 'Planning', color: CHART.pink },
    { key: 'Active', label: 'Active', color: CHART.blue },
    { key: 'On Hold', label: 'On Hold', color: CHART.orange },
    { key: 'Completed', label: 'Completed', color: CHART.green },
];

const TASK_SEGMENTS = [
    { key: 'Todo', label: 'Todo', color: CHART.slate },
    { key: 'In Progress', label: 'In Progress', color: CHART.orange },
    { key: 'Review', label: 'Review', color: CHART.pink },
    { key: 'Done', label: 'Done', color: CHART.green },
];

// Palet kualitatif untuk chart (tidak memakai lima biru brand sebagai satu-satunya warna).
const CHART_COLORS = [
    CHART.blue,
    CHART.orange,
    CHART.green,
    CHART.pink,
    CHART.sky,
    CHART.vermillion,
    CHART.purple,
];

function shortDate(value: string | null): string {
    if (!value) {
        return 'No due date';
    }

    const [year, month, day] = value.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
    });
}

function shortTimestamp(value: string | null): string {
    if (!value) {
        return 'Unknown';
    }

    return new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function Home({ performance, summary }: HomeProps) {
    const { auth } = usePage<SharedProps>().props;
    const isPersonalRole = auth.user?.role === 'staff' || auth.user?.role === 'operator';

    // Refresh bertahap: event tiket bisa datang beruntun, cukup satu reload.
    const refreshTimer = useRef<number | null>(null);
    const refresh = useCallback(() => {
        if (document.visibilityState !== 'visible') {
            return;
        }

        if (refreshTimer.current !== null) {
            window.clearTimeout(refreshTimer.current);
        }

        refreshTimer.current = window.setTimeout(() => {
            refreshTimer.current = null;
            router.reload({ only: ['performance', 'summary'] });
        }, 600);
    }, []);

    // Realtime lewat Reverb/Echo.
    useEcho('tickets', '.ticket.changed', refresh);

    // Cadangan: polling jarang saat websocket terputus, plus segarkan saat tab
    // aktif lagi atau halaman dipulihkan dari riwayat (mis. tombol Back).
    useEffect(() => {
        const timer = window.setInterval(refresh, 300000);

        window.addEventListener('focus', refresh);
        window.addEventListener('popstate', refresh);
        document.addEventListener('visibilitychange', refresh);

        return () => {
            window.clearInterval(timer);
            window.removeEventListener('focus', refresh);
            window.removeEventListener('popstate', refresh);
            document.removeEventListener('visibilitychange', refresh);

            if (refreshTimer.current !== null) {
                window.clearTimeout(refreshTimer.current);
            }
        };
    }, [refresh]);

    const personal = summary.personal;
    const department = summary.department;
    const activity = personal.activity;
    const departmentsOverview = summary.admin?.departmentsOverview ?? [];
    const isSuperuser = auth.user?.role === 'superuser';
    const totalProjects = departmentsOverview.reduce((sum, row) => sum + row.projects, 0);
    const totalMembers = departmentsOverview.reduce((sum, row) => sum + row.members, 0);

    const chartSeries =
        isPersonalRole && activity
            ? {
                  title: 'Completed per week',
                  description: 'Tasks and tickets across the last 8 weeks.',
                  labels: activity.weekly.map((week) => week.label),
                  series: [
                      { name: 'Tasks', color: CHART.blue, values: activity.weekly.map((week) => week.tasks) },
                      { name: 'Tickets', color: CHART.vermillion, values: activity.weekly.map((week) => week.tickets) },
                  ],
              }
            : department
              ? {
                    title: 'Ticket volume',
                    description: 'Created and completed tickets in the last 7 days.',
                    labels: department.weeklyTickets.map((week) => week.label),
                    series: [
                        { name: 'Created', color: CHART.blue, values: department.weeklyTickets.map((week) => week.created) },
                        { name: 'Done', color: CHART.green, values: department.weeklyTickets.map((week) => week.done) },
                    ],
                }
              : {
                    title: 'Ticket volume',
                    description: 'Created and completed tickets in the last 7 days.',
                    labels: [],
                    series: [],
                };

    const resolutionSamples = (performance?.users ?? [])
        .map((user) => user.averageResolutionHours)
        .filter((value): value is number => value !== null);
    const averageResolution =
        activity?.averageResolutionHours ??
        (resolutionSamples.length > 0
            ? resolutionSamples.reduce((sum, value) => sum + value, 0) / resolutionSamples.length
            : null);
    const averageResponse = averageResolution !== null ? `${averageResolution.toFixed(1)}h` : 'N/A';

    const taskCounts = isPersonalRole && activity ? activity.taskStatusCounts : null;
    const projectCounts = department?.projectStatusCounts ?? {};
    // Donut mengikuti desain: Projects by status untuk scope departemen, Tasks untuk personal.
    const donutSegments = department ? PROJECT_SEGMENTS : TASK_SEGMENTS;
    const donutCounts = department ? projectCounts : (taskCounts ?? {});
    const donutRows = donutSegments.map((segment) => ({
        ...segment,
        value: Number(donutCounts[segment.key] ?? 0),
    }));
    const donutTotal = donutRows.reduce((sum, row) => sum + row.value, 0);
    const donutTitle = department ? 'Projects by status' : 'Tasks by status';

    // Bar chart: superuser melihat project per departemen, lainnya tiket/status.
    const barRows =
        departmentsOverview.length > 0
            ? departmentsOverview.map((row, index) => ({
                  key: row.name,
                  label: row.name,
                  value: row.projects,
                  color: CHART_COLORS[index % CHART_COLORS.length],
              }))
            : department
              ? department.ticketsByDepartment.map((row, index) => ({
                    key: row.label,
                    label: row.label,
                    value: row.value,
                    color: CHART_COLORS[index % CHART_COLORS.length],
                }))
              : (taskCounts ? TASK_SEGMENTS : PROJECT_SEGMENTS).map((segment) => ({
                    ...segment,
                    value: Number((taskCounts ?? projectCounts)[segment.key] ?? 0),
                }));
    const barTitle =
        departmentsOverview.length > 0 ? 'Projects by department' : department ? 'By department' : 'By status';
    const barDescription =
        departmentsOverview.length > 0
            ? 'Active projects per department.'
            : department
              ? 'Open tickets per department.'
              : 'Current distribution of your work.';

    const canSeeTickets = Boolean(auth.user?.canHandleTickets);
    const table = !canSeeTickets ? (
        departmentsOverview.length > 0 ? (
            <DepartmentOverviewTable rows={departmentsOverview} />
        ) : performance && performance.users.length > 0 ? (
            <TeamTable users={performance.users} />
        ) : (
            <SectionCard title="Team performance" description="Scores for people in your scope.">
                <p className="mt-4 rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                    No team data yet.
                </p>
            </SectionCard>
        )
    ) : personal.assignedTickets.length > 0 ? (
        <TicketTable tickets={personal.assignedTickets} />
    ) : personal.assignedTasks.length > 0 ? (
        <TaskTable tasks={personal.assignedTasks} />
    ) : performance && performance.users.length > 0 ? (
        <TeamTable users={performance.users} />
    ) : (
        <TicketTable tickets={[]} />
    );

    return (
        <>
            <Head title="Dashboard" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-hidden p-4 sm:p-6 2xl:p-8">
                <div className="flex h-full min-h-0 w-full flex-col gap-4">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Projects, tickets and team ·{' '}
                            {new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </p>
                    </div>

                    <div className="no-scrollbar grid min-h-0 flex-1 gap-3 overflow-y-auto pr-1 lg:grid-rows-[auto_auto_auto_minmax(0,1fr)] lg:overflow-hidden">
                        <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
                            {isSuperuser ? (
                                <>
                                    <KpiCard
                                        label="Projects"
                                        value={totalProjects}
                                        note={`${departmentsOverview.length} departments`}
                                        href="/projects"
                                    />
                                    <KpiCard
                                        label="Departments"
                                        value={departmentsOverview.length}
                                        note="in the workspace"
                                        href="/user-management"
                                    />
                                    <KpiCard
                                        label="Active members"
                                        value={totalMembers}
                                        note="across departments"
                                        href="/user-management"
                                    />
                                    <KpiCard
                                        label="Pending registrations"
                                        value={summary.admin?.pendingRegistrations ?? 0}
                                        note="awaiting review"
                                        tone={(summary.admin?.pendingRegistrations ?? 0) > 0 ? 'warning' : 'neutral'}
                                        href="/registrations"
                                    />
                                </>
                            ) : (
                                <>
                                    <KpiCard
                                        label="Tickets"
                                        value={department?.ticketsOpen ?? personal.openTickets}
                                        note={
                                            department
                                                ? `${department.ticketsHold} on hold`
                                                : `${personal.createdOpenTickets} created by you`
                                        }
                                        tone={department && department.ticketsHold > 0 ? 'warning' : 'neutral'}
                                        href="/tickets"
                                    />
                                    <KpiCard
                                        label={department ? 'Projects' : 'Tasks'}
                                        value={department ? department.projectsActive : personal.openTasks}
                                        note={
                                            department
                                                ? `${department.projectsOverdue} overdue`
                                                : `${personal.overdueTasks} overdue`
                                        }
                                        tone={(department ? department.projectsOverdue : personal.overdueTasks) > 0 ? 'danger' : 'neutral'}
                                        href="/projects"
                                    />
                                    <KpiCard label="Avg. resolution" value={averageResponse} note="average time" />
                                    <KpiCard
                                        label={department ? 'On hold' : 'Overdue'}
                                        value={department ? department.ticketsHold : personal.overdueTasks}
                                        note={department ? 'waiting for an update' : 'past their due date'}
                                        tone={
                                            (department ? department.ticketsHold : personal.overdueTasks) > 0
                                                ? department
                                                    ? 'warning'
                                                    : 'danger'
                                                : 'neutral'
                                        }
                                        href={department ? '/tickets' : '/projects'}
                                    />
                                </>
                            )}
                        </div>

                        <DailyTickets days={summary.dailyTickets} scope={summary.dailyScope} />

                        {isSuperuser ? (
                            <>
                                <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
                                    <BarChartCard
                                        title="Projects by department"
                                        description="Projects per department."
                                        bars={barRows}
                                    />
                                    <DonutCard
                                        title={donutTitle}
                                        description="Current distribution in your scope."
                                        rows={donutRows}
                                        total={donutTotal}
                                    />
                                </div>

                                <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
                                    <DepartmentOverviewTable rows={departmentsOverview} />
                                    <PendingRegistrationsTable users={summary.admin?.pendingRegistrationsList ?? []} />
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
                                    <AreaChartCard
                                        title={chartSeries.title}
                                        description={chartSeries.description}
                                        labels={chartSeries.labels}
                                        series={chartSeries.series}
                                    />
                                    <DonutCard
                                        title={donutTitle}
                                        description="Current distribution in your scope."
                                        rows={donutRows}
                                        total={donutTotal}
                                    />
                                </div>

                                <div className="grid min-h-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
                                    <BarChartCard title={barTitle} description={barDescription} bars={barRows} />
                                    {table}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </AppLayout>
        </>
    );
}

function KpiCard({
    label,
    value,
    note,
    href,
    tone = 'neutral',
}: {
    label: string;
    value: ReactNode;
    note: string;
    href?: string;
    tone?: 'neutral' | 'warning' | 'danger';
}) {
    const chipTone = {
        neutral: 'bg-slate-100 text-slate-600 ring-slate-200',
        warning: 'bg-amber-50 text-amber-800 ring-amber-200',
        danger: 'bg-red-50 text-red-700 ring-red-200',
    }[tone];
    const dotTone = {
        neutral: 'bg-brand-600',
        warning: 'bg-amber-500',
        danger: 'bg-red-600',
    }[tone];

    const content = (
        <>
            <div className="flex items-start justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                <span aria-hidden="true" className={`mt-0.5 size-1.5 shrink-0 rounded-full ${dotTone}`} />
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <p className="text-xl font-semibold tabular-nums text-slate-900">{value}</p>
                <span className={`inline-flex rounded-full px-1.5 py-0.5 text-[10px] font-medium ring-1 ${chipTone}`}>
                    {note}
                </span>
            </div>
        </>
    );

    const kpiCardClass =
        'rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm shadow-brand-900/5';

    return href ? (
        <Link
            href={href}
            className={`${kpiCardClass} block transition hover:border-brand-300 hover:bg-slate-50 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900`}
        >
            {content}
        </Link>
    ) : (
        <div className={kpiCardClass}>{content}</div>
    );
}

/** Kurva halus (Catmull-Rom ke bezier) untuk grafik harian. */
function curvePath(points: Array<[number, number]>): string {
    if (points.length === 0) {
        return '';
    }

    if (points.length === 1) {
        return `M${points[0][0]} ${points[0][1]}`;
    }

    let path = `M${points[0][0]} ${points[0][1]}`;

    for (let index = 0; index < points.length - 1; index++) {
        const p0 = points[index - 1] ?? points[index];
        const p1 = points[index];
        const p2 = points[index + 1];
        const p3 = points[index + 2] ?? p2;
        const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
        const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
        const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
        const cp2y = p2[1] - (p3[1] - p1[1]) / 6;

        path += ` C${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }

    return path;
}

function DailyTickets({
    days,
    scope,
}: {
    days: DashboardSummary['dailyTickets'];
    scope: string;
}) {
    const width = 640;
    const height = 120;
    const padX = 6;
    const padY = 14;
    const baseline = height - padY;
    const max = Math.max(1, ...days.map((day) => Math.max(day.done, day.created)));
    const stepX = (width - padX * 2) / Math.max(1, days.length - 1);
    const point = (value: number, index: number): [number, number] => [
        padX + index * stepX,
        baseline - (value / max) * (height - padY * 2),
    ];
    const donePoints = days.map((day, index) => point(day.done, index));
    const createdPoints = days.map((day, index) => point(day.created, index));
    const doneLine = curvePath(donePoints);
    const createdLine = curvePath(createdPoints);
    const doneArea = `${doneLine} L ${donePoints[donePoints.length - 1][0]} ${baseline} L ${donePoints[0][0]} ${baseline} Z`;
    const summaryText = days
        .map((day) => `${day.label} ${day.day}: ${day.done} done, ${day.created} new`)
        .join('; ');
    const totalDone = days.reduce((sum, day) => sum + day.done, 0);
    const totalCreated = days.reduce((sum, day) => sum + day.created, 0);

    return (
        <SectionCard title="Daily ticket performance" description={`${scope} · last 7 days`} icon={<LayersIcon />}>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2 rounded-full bg-brand-600" />
                    Done <span className="font-semibold tabular-nums text-slate-900">{totalDone}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="size-2 rounded-full bg-slate-300" />
                    New <span className="font-semibold tabular-nums text-slate-900">{totalCreated}</span>
                </span>
            </div>

            <svg
                viewBox={`0 0 ${width} ${height}`}
                preserveAspectRatio="none"
                role="img"
                aria-label={`Daily ticket performance. ${summaryText}`}
                className="mt-2 h-20 w-full overflow-visible"
            >
                {[0.5, 1].map((ratio) => (
                    <line
                        key={ratio}
                        x1={padX}
                        x2={width - padX}
                        y1={baseline - ratio * (height - padY * 2)}
                        y2={baseline - ratio * (height - padY * 2)}
                        stroke="currentColor"
                        className="text-slate-200"
                        strokeDasharray="4 6"
                        vectorEffect="non-scaling-stroke"
                    />
                ))}

                <path d={doneArea} fill="var(--color-brand-600)" opacity="0.12" />
                <path
                    d={createdLine}
                    fill="none"
                    stroke="currentColor"
                    className="text-slate-300 dark:text-slate-500"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                />
                <path
                    d={doneLine}
                    fill="none"
                    stroke="var(--color-brand-600)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                />
                <line
                    x1={padX}
                    x2={width - padX}
                    y1={baseline}
                    y2={baseline}
                    stroke="currentColor"
                    className="text-slate-200"
                    vectorEffect="non-scaling-stroke"
                />

                {days.map((day, index) => (
                    <rect
                        key={day.date}
                        x={padX + index * stepX - stepX / 2}
                        y={0}
                        width={stepX}
                        height={height}
                        fill="transparent"
                    >
                        <title>{`${day.label} ${day.day}: ${day.done} done, ${day.created} new`}</title>
                    </rect>
                ))}
            </svg>

            <div className="mt-1 grid grid-cols-7 gap-1.5 text-center text-[10px] uppercase tracking-wide text-slate-500">
                {days.map((day) => (
                    <span key={day.date} className="min-w-0 truncate">{day.label}</span>
                ))}
            </div>
        </SectionCard>
    );
}

function LayersIcon() {
    return <Layers aria-hidden="true" className="size-5" />;
}

function SectionCard({
    title,
    description,
    action,
    icon,
    children,
}: {
    title: string;
    description: string;
    action?: ReactNode;
    icon?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 bg-slate-100 px-4 py-2">
                <div className="flex min-w-0 items-center gap-3">
                    {icon && (
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-900 text-white">
                            {icon}
                        </span>
                    )}
                    <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
                        <p className="text-xs text-slate-500">{description}</p>
                    </div>
                </div>
                {action}
            </div>
            <div className="flex min-h-0 flex-1 flex-col p-4">{children}</div>
        </section>
    );
}

function AreaChartCard({
    title,
    description,
    labels,
    series,
}: {
    title: string;
    description: string;
    labels: string[];
    series: Array<{ name: string; color: string; values: number[] }>;
}) {
    const width = 640;
    const height = 200;
    const padX = 10;
    const padY = 18;
    const peak = Math.max(0, ...series.flatMap((item) => item.values));
    const max = Math.max(1, peak);
    const hasData = peak > 0 && labels.length > 0;
    const stepX = (width - padX * 2) / Math.max(1, labels.length - 1);
    const point = (value: number, index: number): [number, number] => [
        padX + index * stepX,
        height - padY - (value / max) * (height - padY * 2),
    ];
    const line = (values: number[]) => curvePath(values.map((value, index) => point(value, index)));
    const area = (values: number[]) =>
        `${line(values)} L ${(padX + (values.length - 1) * stepX).toFixed(1)} ${height - padY} L ${padX} ${height - padY} Z`;
    const summary = series.map((item) => `${item.name}: ${item.values.join(', ')}`).join('; ');
    const totals = series
        .map((item) => `${item.name} ${item.values.reduce((sum, value) => sum + value, 0)}`)
        .join(', ');

    return (
        <SectionCard title={title} description={description} icon={<LayersIcon />}>
            {hasData ? (
                <div className="mt-4">
                    <div className="relative pl-9">
                        <div className="pointer-events-none absolute inset-y-2 left-0 flex w-8 flex-col justify-between text-right text-[10px] tabular-nums text-slate-500">
                            <span>{peak}</span>
                            <span>{Math.round(peak / 2)}</span>
                            <span>0</span>
                        </div>

                        <svg
                            viewBox={`0 0 ${width} ${height}`}
                            preserveAspectRatio="none"
                            className="h-40 w-full"
                            role="img"
                            aria-label={`${title}. ${summary}. Totals: ${totals}`}
                        >
                            {[0.25, 0.5, 0.75, 1].map((ratio) => (
                                <line
                                    key={ratio}
                                    x1={padX}
                                    x2={width - padX}
                                    y1={height - padY - ratio * (height - padY * 2)}
                                    y2={height - padY - ratio * (height - padY * 2)}
                                    stroke="#E2E8F0"
                                    strokeDasharray="4 6"
                                    vectorEffect="non-scaling-stroke"
                                />
                            ))}
                            {series[0] && <path d={area(series[0].values)} fill={series[0].color} opacity="0.14" />}
                            {series.map((item) => (
                                <path
                                    key={item.name}
                                    d={line(item.values)}
                                    fill="none"
                                    stroke={item.color}
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    vectorEffect="non-scaling-stroke"
                                />
                            ))}
                        </svg>
                    </div>

                    <div className="mt-2 flex justify-between gap-1 pl-9">
                        {labels.map((label, index) => (
                            <span
                                key={label}
                                className={`min-w-0 flex-1 truncate text-center text-[11px] text-slate-500 ${
                                    index % 2 === 1 ? 'invisible sm:visible' : ''
                                }`}
                            >
                                {label}
                            </span>
                        ))}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                        {series.map((item) => (
                            <span key={item.name} className="flex items-center gap-1.5">
                                <span
                                    aria-hidden="true"
                                    className="size-2 rounded-full"
                                    style={{ backgroundColor: item.color }}
                                />
                                {item.name}
                                <span className="font-medium text-slate-900">
                                    {item.values.reduce((sum, value) => sum + value, 0)}
                                </span>
                            </span>
                        ))}
                    </div>
                </div>
            ) : (
                <p className="mt-4 rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                    No activity in this period yet.
                </p>
            )}
        </SectionCard>
    );
}

function DonutCard({
    title,
    description,
    rows,
    total,
}: {
    title: string;
    description: string;
    rows: Array<{ key: string; label: string; color: string; value: number }>;
    total: number;
}) {
    const radius = 38;
    const circumference = 2 * Math.PI * radius;
    let consumed = 0;

    return (
        <SectionCard title={title} description={description} icon={<LayersIcon />}>
            {total > 0 ? (
                <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
                    <div className="relative size-36 shrink-0">
                        <svg
                            viewBox="0 0 100 100"
                            className="size-36 -rotate-90"
                            role="img"
                            aria-label={`${title}: ${rows.map((row) => `${row.label} ${row.value}`).join(', ')}`}
                        >
                            <circle cx="50" cy="50" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="12" />
                            {rows
                                .filter((row) => row.value > 0)
                                .map((row) => {
                                    const length = (row.value / total) * circumference;
                                    const visible = Math.max(0, length - 2);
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
                                            strokeDasharray={`${visible} ${circumference - visible}`}
                                            strokeDashoffset={-offset}
                                        />
                                    );
                                })}
                        </svg>
                        <span className="absolute inset-0 grid place-items-center text-xl font-semibold text-slate-900">
                            {total}
                        </span>
                    </div>

                    <ul className="w-full min-w-0 space-y-1.5 text-xs">
                        {rows.map((row) => (
                            <li key={row.key} className="flex items-center justify-between gap-2">
                                <span className="flex min-w-0 items-center gap-1.5">
                                    <span
                                        aria-hidden="true"
                                        className="size-2 shrink-0 rounded-full"
                                        style={{ backgroundColor: row.color }}
                                    />
                                    <span className="truncate text-slate-500">{row.label}</span>
                                </span>
                                <span className="shrink-0 font-medium text-slate-900">
                                    {row.value}
                                    <span className="ml-1 font-normal text-slate-500">
                                        {Math.round((row.value / total) * 100)}%
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : (
                <p className="mt-4 rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                    Nothing to show yet.
                </p>
            )}
        </SectionCard>
    );
}

function BarChartCard({
    title,
    description,
    bars,
}: {
    title: string;
    description: string;
    bars: Array<{ key: string; label: string; color: string; value: number }>;
}) {
    const max = Math.max(1, ...bars.map((bar) => bar.value));
    const hasData = bars.some((bar) => bar.value > 0);

    return (
        <SectionCard title={title} description={description} icon={<LayersIcon />}>
            {hasData ? (
                <>
                    <div className="relative mt-4 h-36">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 flex flex-col justify-between"
                        >
                            {[0, 1, 2, 3].map((gridLine) => (
                                <span key={gridLine} className="border-t border-dashed border-slate-200" />
                            ))}
                        </div>

                        <div
                            className="relative flex h-full items-end gap-2"
                            role="img"
                            aria-label={`${title}: ${bars.map((bar) => `${bar.label} ${bar.value}`).join(', ')}`}
                        >
                            {bars.map((bar) => (
                                <div key={bar.key} className="flex h-full min-w-0 flex-1 items-end justify-center">
                                    <span
                                        title={`${bar.label}: ${bar.value}`}
                                        className="w-2/5 rounded-t-[2px] transition-[height] duration-500 ease-out"
                                        style={{
                                            height: `${Math.max(2, (bar.value / max) * 100)}%`,
                                            backgroundColor: bar.color,
                                        }}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="mt-2 flex gap-2">
                        {bars.map((bar) => (
                            <span key={bar.key} className="min-w-0 flex-1 truncate text-center text-[11px] text-slate-500">
                                {bar.label}
                            </span>
                        ))}
                    </div>
                </>
            ) : (
                <p className="mt-4 rounded-xl bg-slate-50 px-4 py-10 text-center text-sm text-slate-500">
                    No data for this period yet.
                </p>
            )}
        </SectionCard>
    );
}

function TicketTable({ tickets }: { tickets: DashboardSummary['personal']['assignedTickets'] }) {
    return (
        <SectionCard
            title="Latest tickets"
            description="Open tickets assigned to you."
            action={
                <Link href="/tickets" className="inline-flex min-h-11 -mr-2 items-center rounded-full px-2 text-xs font-medium text-brand-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900">
                    See all
                </Link>
            }
        >
            {tickets.length > 0 ? (
                <div className="no-scrollbar mt-4 overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                    <table className="w-full min-w-[32rem] text-left text-sm">
                        <thead>
                            <tr className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900 [&>th]:px-2 [&>th]:py-2">
                                <th scope="col" className="pb-2 font-medium">Ticket</th>
                                <th scope="col" className="pb-2 font-medium">Owner</th>
                                <th scope="col" className="pb-2 font-medium">Date</th>
                                <th scope="col" className="pb-2 font-medium">Status</th>
                                <th scope="col" className="pb-2 font-medium">Priority</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {tickets.slice(0, 4).map((ticket) => (
                                <tr key={ticket.id} className="transition hover:bg-slate-50">
                                    <td className="py-2.5 pr-3">
                                        <Link
                                            href={`/tickets/${ticket.id}`}
                                            className="font-medium text-slate-900 underline-offset-4 hover:underline"
                                        >
                                            {ticket.subject}
                                        </Link>
                                    </td>
                                    <td className="py-2.5 pr-3 text-slate-500">{ticket.owner}</td>
                                    <td className="py-2.5 pr-3 text-xs text-slate-500">{shortTimestamp(ticket.createdAt)}</td>
                                    <td className="py-2.5 pr-3">
                                        <TicketStatusBadge status={ticket.status} />
                                    </td>
                                    <td className="py-2.5 text-slate-500">{ticket.priority}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            ) : (
                <p className="mt-4 text-sm text-slate-500">No open tickets assigned.</p>
            )}
        </SectionCard>
    );
}

function TaskTable({ tasks }: { tasks: DashboardSummary['personal']['assignedTasks'] }) {
    return (
        <SectionCard
            title="Your tasks"
            description="Open tasks assigned to you."
            action={
                <Link href="/projects" className="inline-flex min-h-11 -mr-2 items-center rounded-full px-2 text-xs font-medium text-brand-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900">
                    See all
                </Link>
            }
        >
            <div className="no-scrollbar mt-4 overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                <table className="w-full min-w-[32rem] text-left text-sm">
                    <thead>
                        <tr className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900 [&>th]:px-2 [&>th]:py-2">
                            <th scope="col" className="pb-2 font-medium">Task</th>
                            <th scope="col" className="pb-2 font-medium">Project</th>
                            <th scope="col" className="pb-2 font-medium">Status</th>
                            <th scope="col" className="pb-2 text-right font-medium">Due</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {tasks.slice(0, 4).map((task) => (
                            <tr key={task.id} className="transition hover:bg-slate-50">
                                <td className="py-2.5 pr-3 font-medium text-slate-900">{task.title}</td>
                                <td className="py-2.5 pr-3 text-slate-500">{task.project ?? 'No project'}</td>
                                <td className="py-2.5 pr-3 text-slate-500">{task.status}</td>
                                <td className="py-2.5 text-right text-xs text-slate-500">{shortDate(task.dueDate)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </SectionCard>
    );
}

function TeamTable({ users }: { users: PerformanceSummary['users'] }) {
    return (
        <SectionCard
            title="Team performance"
            description="Scores for people in your scope."
            action={
                <Link href="/performance" className="inline-flex min-h-11 -mr-2 items-center rounded-full px-2 text-xs font-medium text-brand-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900">
                    See all
                </Link>
            }
        >
            <div className="no-scrollbar mt-4 overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                <table className="w-full min-w-[30rem] text-left text-sm">
                    <thead>
                        <tr className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900 [&>th]:px-2 [&>th]:py-2">
                            <th scope="col" className="pb-2 font-medium">Member</th>
                            <th scope="col" className="pb-2 font-medium">Department</th>
                            <th scope="col" className="pb-2 font-medium">Done tickets</th>
                            <th scope="col" className="pb-2 text-right font-medium">Score</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {users.slice(0, 4).map((user) => (
                            <tr key={user.id} className="transition hover:bg-slate-50">
                                <td className="py-2.5 pr-3 font-medium text-slate-900">{user.name}</td>
                                <td className="py-2.5 pr-3 text-slate-500">{user.department ?? 'No department'}</td>
                                <td className="py-2.5 pr-3 text-slate-500">{user.doneTickets}</td>
                                <td className="py-2.5 text-right font-medium tabular-nums text-slate-900">
                                    {user.score ?? 'N/A'}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </SectionCard>
    );
}

function PendingRegistrationsTable({
    users,
}: {
    users: NonNullable<DashboardSummary['admin']>['pendingRegistrationsList'];
}) {
    return (
        <SectionCard
            title="Pending registrations"
            description="Accounts waiting for approval."
            action={
                <Link href="/registrations" className="inline-flex min-h-11 -mr-2 items-center rounded-full px-2 text-xs font-medium text-brand-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900">
                    Review
                </Link>
            }
        >
            {users.length > 0 ? (
                <ul className="mt-4 divide-y divide-slate-100">
                    {users.map((user) => (
                        <li key={user.id} className="flex items-center justify-between gap-3 py-2">
                            <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
                                <p className="truncate text-xs text-slate-500">
                                    @{user.username}
                                    {user.department ? ` · ${user.department}` : ''}
                                </p>
                            </div>
                            <span className="shrink-0 text-xs text-slate-500">
                                {shortTimestamp(user.requestedAt)}
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="mt-4 text-sm text-slate-500">No registrations waiting.</p>
            )}
        </SectionCard>
    );
}

function DepartmentOverviewTable({
    rows,
}: {
    rows: Array<{ id: number; name: string; projects: number; members: number }>;
}) {
    return (
        <SectionCard
            title="Departments"
            description="Projects and active members per department."
            action={
                <Link
                    href="/user-management"
                    className="inline-flex min-h-11 -mr-2 items-center rounded-full px-2 text-xs font-medium text-brand-900 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                >
                    Manage
                </Link>
            }
        >
            <div className="no-scrollbar mt-4 overflow-x-auto lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                <table className="w-full min-w-[28rem] text-left text-sm">
                    <thead>
                        <tr className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900 [&>th]:px-2 [&>th]:py-2">
                            <th scope="col" className="pb-2 font-medium">Department</th>
                            <th scope="col" className="pb-2 text-right font-medium">Projects</th>
                            <th scope="col" className="pb-2 text-right font-medium">Active members</th>
                            <th scope="col" className="pb-2 text-right font-medium">Manage</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {rows.slice(0, 4).map((row) => (
                            <tr key={row.id} className="transition hover:bg-slate-50">
                                <td className="py-2.5 pr-3 font-medium text-slate-900">{row.name}</td>
                                <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">{row.projects}</td>
                                <td className="py-2.5 pr-3 text-right tabular-nums text-slate-600">{row.members}</td>
                                <td className="py-2.5 text-right">
                                    <Link
                                        href="/user-management"
                                        className="text-xs font-medium text-brand-900 underline-offset-4 hover:underline"
                                    >
                                        Manage
                                    </Link>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {rows.length > 4 && (
                <p className="mt-2 text-xs text-slate-500">Showing 4 of {rows.length} departments.</p>
            )}
        </SectionCard>
    );
}
