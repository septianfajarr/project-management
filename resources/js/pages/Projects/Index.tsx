import { Head, Link, useForm } from '@inertiajs/react';
import { type FormEvent, useMemo, useState } from 'react';
import Modal from '../../components/Modal';
import ProjectStatusBadge from '../../components/ProjectStatusBadge';
import RequiredMark from '../../components/RequiredMark';
import SelectField from '../../components/ui/SelectField';
import Button from '../../components/ui/Button';
import AppLayout from '../../layouts/AppLayout';
import { fieldInputClass, inputBase, textareaClass } from '../../lib/styles';

type ProjectRow = {
    id: number;
    name: string;
    description: string | null;
    status: string;
    department: string | null;
    creator: string;
    startDate: string | null;
    dueDate: string | null;
    completedAt: string | null;
    tasksCount: number;
    doneTasksCount: number;
    progress: number;
    onTime: boolean | null;
};

type Props = {
    projects: ProjectRow[];
    statuses: string[];
};

const CARD_ACCENTS: Record<string, string> = {
    Planning: 'border-t-slate-300',
    Active: 'border-t-sky-400',
    'On Hold': 'border-t-amber-400',
    Completed: 'border-t-green-400',
};

export default function Index({ projects, statuses }: Props) {
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState('all');
    const [createOpen, setCreateOpen] = useState(false);
    const hasFilters = query.trim() !== '' || status !== 'all';
    const form = useForm({
        name: '',
        description: '',
        start_date: '',
        due_date: '',
    });

    const filtered = useMemo(() => {
        const term = query.trim().toLowerCase();

        return projects.filter((project) => {
            const matchesTerm =
                !term ||
                [project.name, project.description ?? '', project.department ?? '', project.creator].some((value) =>
                    value.toLowerCase().includes(term),
                );

            return matchesTerm && (status === 'all' || project.status === status);
        });
    }, [projects, query, status]);

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        form.post('/projects', {
            onSuccess: () => {
                setCreateOpen(false);
                form.reset();
            },
        });
    };

    return (
        <>
            <Head title="Projects" />

            <AppLayout>
                <div className="flex h-full w-full flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h1 className="text-xl font-semibold text-brand-900">Projects</h1>
                            <p className="text-sm text-slate-700">Track project progress and the tasks inside them.</p>
                        </div>
                        <Button type="button" onClick={() => setCreateOpen(true)}>
                            New project
                        </Button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="project-search" className="sr-only">
                            Search projects
                        </label>
                        <input
                            id="project-search"
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search name, department, creator"
                            className={`${inputBase} w-full sm:w-80`}
                        />

                        <SelectField
                            variant="filter"
                            label="Filter projects by status"
                            value={status}
                            onChange={setStatus}
                            options={[
                                { value: 'all', label: 'All statuses' },
                                ...statuses.map((item) => ({ value: item, label: item })),
                            ]}
                        />

                        <p className="text-xs text-slate-700">{filtered.length} project(s)</p>
                    </div>

                    {filtered.length > 0 ? (
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            {filtered.map((project) => (
                                <Link
                                    key={project.id}
                                    href={`/projects/${project.id}`}
                                    className={`flex flex-col rounded-2xl border border-t-4 border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5 transition hover:border-brand-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${CARD_ACCENTS[project.status] ?? 'border-t-brand-300'}`}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <h2 className="font-semibold text-brand-900">{project.name}</h2>
                                        <ProjectStatusBadge status={project.status} />
                                    </div>

                                    {project.description && (
                                        <p className="mt-2 line-clamp-2 text-sm text-slate-700">{project.description}</p>
                                    )}

                                    <dl className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-700">
                                        <div>
                                            <dt>Department</dt>
                                            <dd className="font-medium text-brand-900">{project.department ?? 'Not assigned'}</dd>
                                        </div>
                                        <div>
                                            <dt>Creator</dt>
                                            <dd className="font-medium text-brand-900">{project.creator}</dd>
                                        </div>
                                        <div>
                                            <dt>Due date</dt>
                                            <dd className="font-medium text-brand-900">{project.dueDate ?? 'No due date'}</dd>
                                        </div>
                                        <div>
                                            <dt>Tasks</dt>
                                            <dd className="font-medium text-brand-900">
                                                {project.doneTasksCount}/{project.tasksCount}
                                            </dd>
                                        </div>
                                    </dl>

                                    <div className="mt-4">
                                        <div className="flex items-center justify-between text-xs text-slate-700">
                                            <span>Progress</span>
                                            <span>{project.progress}%</span>
                                        </div>
                                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className="h-full rounded-full bg-brand-600"
                                                style={{ width: `${project.progress}%` }}
                                            />
                                        </div>
                                    </div>

                                    {project.onTime !== null && (
                                        <p className={`mt-3 text-xs font-medium ${project.onTime ? 'text-green-700' : 'text-red-700'}`}>
                                            {project.onTime ? 'Completed on time' : 'Completed late'}
                                        </p>
                                    )}
                                </Link>
                            ))}
                        </div>
                    ) : (
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                            <div className="grid items-center gap-6 px-6 py-8 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-10 sm:py-10">
                                <div className="min-w-0">
                                    <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-brand-900 ring-1 ring-brand-100">
                                        <span aria-hidden="true" className="size-1.5 rounded-full bg-brand-600" />
                                        {hasFilters ? 'No matches' : 'Empty workspace'}
                                    </span>

                                    <h2 className="mt-3 text-lg font-semibold text-brand-900">
                                        {hasFilters ? 'No projects match these filters.' : 'No projects yet.'}
                                    </h2>
                                    <p className="mt-1 max-w-md text-sm text-slate-700">
                                        {hasFilters
                                            ? 'Try another keyword or status, or clear the filters to see all projects.'
                                            : 'Start with one project, add the tasks inside it, and progress will show up here automatically.'}
                                    </p>

                                    <div className="mt-4 flex flex-wrap gap-2">
                                        {hasFilters && (
                                            <Button
                                                type="button"
                                                onClick={() => {
                                                    setQuery('');
                                                    setStatus('all');
                                                }}
                                            >
                                                Clear filters
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            variant={hasFilters ? 'secondary' : 'primary'}
                                            onClick={() => setCreateOpen(true)}
                                        >
                                            {hasFilters ? 'New project' : 'Create project'}
                                        </Button>
                                    </div>
                                </div>

                                <EmptyBoardArt />
                            </div>
                        </div>
                    )}
                </div>
            </AppLayout>

            {createOpen && (
                <Modal title="New project" onClose={() => setCreateOpen(false)}>
                    <form onSubmit={submit} className="mt-5 space-y-4">
                        <div>
                            <label htmlFor="project-name" className="text-sm font-medium text-brand-900">
                                Name
                                <RequiredMark />
                            </label>
                            <input
                                id="project-name"
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                placeholder="e.g. Line 3 maintenance"
                                className={fieldInputClass}
                                required
                            />
                            {form.errors.name && (
                                <p role="alert" className="mt-1.5 text-sm text-red-600">
                                    {form.errors.name}
                                </p>
                            )}
                        </div>

                        <div>
                            <label htmlFor="project-description" className="text-sm font-medium text-brand-900">
                                Description
                            </label>
                            <textarea
                                id="project-description"
                                rows={4}
                                value={form.data.description}
                                onChange={(event) => form.setData('description', event.target.value)}
                                placeholder="What is this project for?"
                                className={`${textareaClass} mt-1.5`}
                            />
                            {form.errors.description && (
                                <p role="alert" className="mt-1.5 text-sm text-red-600">
                                    {form.errors.description}
                                </p>
                            )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor="project-start" className="text-sm font-medium text-brand-900">
                                    Start date
                                </label>
                                <input
                                    id="project-start"
                                    type="date"
                                    value={form.data.start_date}
                                    onChange={(event) => form.setData('start_date', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </div>
                            <div>
                                <label htmlFor="project-due" className="text-sm font-medium text-brand-900">
                                    Due date
                                </label>
                                <input
                                    id="project-due"
                                    type="date"
                                    value={form.data.due_date}
                                    onChange={(event) => form.setData('due_date', event.target.value)}
                                    className={fieldInputClass}
                                />
                                {form.errors.due_date && (
                                    <p role="alert" className="mt-1.5 text-sm text-red-600">
                                        {form.errors.due_date}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Create project
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}
        </>
    );
}

/**
 * Sketsa papan kanban kecil untuk empty state Projects.
 */
function EmptyBoardArt() {
    const columns = [
        { dot: 'bg-brand-300', cards: 2 },
        { dot: 'bg-brand-600', cards: 1 },
        { dot: 'bg-brand-900', cards: 2 },
    ];

    return (
        <div aria-hidden="true" className="hidden justify-self-end sm:block">
            <div className="flex gap-2">
                {columns.map((column, index) => (
                    <div
                        key={index}
                        className="flex w-20 flex-col gap-1.5 rounded-xl bg-slate-50 p-2 ring-1 ring-slate-200"
                    >
                        <span className={`h-1.5 w-8 rounded-full ${column.dot}`} />
                        {Array.from({ length: column.cards }).map((_, card) => (
                            <span
                                key={card}
                                className="h-7 rounded-lg bg-white ring-1 ring-slate-200"
                            />
                        ))}
                        <span className="h-7 rounded-lg border border-dashed border-slate-300" />
                    </div>
                ))}
            </div>
        </div>
    );
}
