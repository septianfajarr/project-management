import { Head, router, useForm } from '@inertiajs/react';
import { type FormEvent, useMemo, useState } from 'react';
import BackButton from '../../components/BackButton';
import Modal from '../../components/Modal';
import ProjectStatusBadge from '../../components/ProjectStatusBadge';
import RequiredMark from '../../components/RequiredMark';
import SelectField from '../../components/ui/SelectField';
import Button from '../../components/ui/Button';
import AppLayout from '../../layouts/AppLayout';
import { fieldInputClass, textareaClass } from '../../lib/styles';
import { CHART_PALETTE } from '../../lib/chartColors';
import { ChevronDownIcon } from '../../components/ui/icons';

type Project = {
    id: number;
    name: string;
    description: string | null;
    status: string;
    department: string | null;
    creator: string;
    startDate: string | null;
    dueDate: string | null;
    completedAt: string | null;
    createdAt: string | null;
};

type TaskRow = {
    id: number;
    title: string;
    description: string | null;
    status: string;
    assignee: string | null;
    assigneeId: number | null;
    creator: string;
    dueDate: string | null;
    completedAt: string | null;
    can: {
        update: boolean;
        delete: boolean;
        assign: boolean;
        updateStatus: boolean;
    };
};

type Assignee = {
    id: number;
    name: string;
    username: string;
    role: string;
};

type Props = {
    project: Project;
    tasks: TaskRow[];
    taskStatuses: string[];
    projectStatuses: string[];
    assignees: Assignee[];
    can: {
        update: boolean;
        delete: boolean;
        createTask: boolean;
    };
};

const WORKLOAD_COLORS = CHART_PALETTE;

const COLUMN_STYLES: Record<string, { header: string; dot: string; count: string }> = {
    Todo: { header: 'bg-slate-50 text-slate-800', dot: 'bg-slate-400', count: 'ring-slate-200' },
    'In Progress': { header: 'bg-sky-50 text-sky-800', dot: 'bg-sky-500', count: 'ring-sky-200' },
    Review: { header: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500', count: 'ring-amber-200' },
    Done: { header: 'bg-green-50 text-green-800', dot: 'bg-green-500', count: 'ring-green-200' },
};

function isTaskLate(task: TaskRow): boolean {
    if (!task.dueDate) {
        return false;
    }

    return (task.completedAt ? localDate(task.completedAt) : localDate(new Date())) > task.dueDate;
}

function localDate(value: string | Date): string {
    const date = typeof value === 'string' ? new Date(value) : value;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export default function Show({
    project,
    tasks,
    taskStatuses,
    projectStatuses,
    assignees,
    can,
}: Props) {
    const [projectModalOpen, setProjectModalOpen] = useState(false);
    const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
    const [taskModal, setTaskModal] = useState<TaskRow | 'new' | null>(null);
    const [deleteTask, setDeleteTask] = useState<TaskRow | null>(null);
    const [expandedTask, setExpandedTask] = useState<number | null>(null);
    const [draggingId, setDraggingId] = useState<number | null>(null);
    const [dragOverStatus, setDragOverStatus] = useState<string | null>(null);
    const [announcement, setAnnouncement] = useState('');

    const projectForm = useForm({
        name: project.name,
        description: project.description ?? '',
        start_date: project.startDate ?? '',
        due_date: project.dueDate ?? '',
        status: project.status,
    });

    const taskForm = useForm({
        title: '',
        description: '',
        due_date: '',
        assignee_id: '',
        status: 'Todo',
    });

    const deleteProjectForm = useForm({});
    const deleteTaskForm = useForm({});

    const doneTasks = tasks.filter((task) => task.status === 'Done').length;
    const progress = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;

    const workload = useMemo(() => {
        const map = new Map<string, { active: number; done: number }>();

        tasks.forEach((task) => {
            const key = task.assignee ?? 'Unassigned';
            const entry = map.get(key) ?? { active: 0, done: 0 };

            if (task.status === 'Done') {
                entry.done++;
            } else {
                entry.active++;
            }

            map.set(key, entry);
        });

        return [...map.entries()].sort((a, b) => b[1].active + b[1].done - (a[1].active + a[1].done));
    }, [tasks]);

    const workloadMax = Math.max(1, ...workload.map(([, counts]) => counts.active + counts.done));

    const moveTask = (task: TaskRow, status: string) => {
        if (!task.can.updateStatus || task.status === status) {
            return;
        }

        router.patch(
            `/projects/${project.id}/tasks/${task.id}`,
            {
                title: task.title,
                description: task.description ?? '',
                due_date: task.dueDate ?? '',
                status,
            },
            {
                preserveScroll: true,
                onSuccess: () => setAnnouncement(`${task.title} moved to ${status}.`),
            },
        );
    };

    const openProjectEdit = () => {
        projectForm.setData({
            name: project.name,
            description: project.description ?? '',
            start_date: project.startDate ?? '',
            due_date: project.dueDate ?? '',
            status: project.status,
        });
        projectForm.clearErrors();
        setProjectModalOpen(true);
    };

    const submitProject = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        projectForm.patch(`/projects/${project.id}`, {
            preserveScroll: true,
            onSuccess: () => setProjectModalOpen(false),
        });
    };

    const confirmDeleteProject = () => {
        deleteProjectForm.delete(`/projects/${project.id}`);
    };

    const openNewTask = () => {
        taskForm.setData({
            title: '',
            description: '',
            due_date: '',
            assignee_id: '',
            status: 'Todo',
        });
        taskForm.clearErrors();
        setTaskModal('new');
    };

    const openEditTask = (task: TaskRow) => {
        taskForm.setData({
            title: task.title,
            description: task.description ?? '',
            due_date: task.dueDate ?? '',
            assignee_id: task.assigneeId ? String(task.assigneeId) : '',
            status: task.status,
        });
        taskForm.clearErrors();
        setTaskModal(task);
    };

    const submitTask = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => setTaskModal(null),
        };

        if (taskModal === 'new') {
            taskForm.post(`/projects/${project.id}/tasks`, options);
        } else if (taskModal) {
            taskForm.patch(`/projects/${project.id}/tasks/${taskModal.id}`, options);
        }
    };

    const confirmDeleteTask = () => {
        if (!deleteTask) return;

        deleteTaskForm.delete(`/projects/${project.id}/tasks/${deleteTask.id}`, {
            preserveScroll: true,
            onSuccess: () => setDeleteTask(null),
        });
    };

    return (
        <>
            <Head title={project.name} />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-hidden p-4 sm:p-6 2xl:p-8">
                <div className="flex h-full min-h-0 w-full flex-col gap-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                            <BackButton href="/projects" label="Back to projects" />
                            <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="truncate text-xl font-semibold text-brand-900">{project.name}</h1>
                                    <ProjectStatusBadge status={project.status} />
                                </div>
                                <p className="text-sm text-slate-700">
                                    {project.department ?? 'No department'} · Created by {project.creator}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {can.update && (
                                <Button type="button" variant="secondary" onClick={openProjectEdit}>
                                    Edit project
                                </Button>
                            )}
                            {can.delete && (
                                <button
                                    type="button"
                                    onClick={() => setDeleteProjectOpen(true)}
                                    className="rounded-full border border-red-600 px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                                >
                                    Delete project
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
                        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-sm font-semibold text-brand-900">Project overview</h2>
                                    <p className="text-xs text-slate-700">
                                        Start {project.startDate ?? 'not set'} · Due {project.dueDate ?? 'not set'}
                                    </p>
                                </div>
                                <p className="text-sm font-medium text-brand-900">
                                    {doneTasks}/{tasks.length} tasks · {progress}%
                                </p>
                            </div>

                            {project.description && (
                                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-brand-900">
                                    {project.description}
                                </p>
                            )}

                            <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
                                <div className="h-full rounded-full bg-brand-600" style={{ width: `${progress}%` }} />
                            </div>
                        </section>

                        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-brand-900/5">
                            <h2 className="text-sm font-semibold text-brand-900">Workload</h2>
                            {workload.length > 0 ? (
                                <ul className="mt-3 space-y-3">
                                    {workload.map(([name, counts], index) => {
                                        const total = counts.active + counts.done;

                                        return (
                                            <li key={name}>
                                                <div className="flex items-baseline justify-between gap-3 text-xs">
                                                    <span className="truncate font-medium text-brand-900" title={name}>{name}</span>
                                                    <span className="shrink-0 text-slate-700">
                                                        {counts.active} active · {counts.done} done
                                                    </span>
                                                </div>
                                                <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                                                    <div
                                                        className="h-full rounded-full"
                                                        style={{
                                                            width: `${(total / workloadMax) * 100}%`,
                                                            backgroundColor: WORKLOAD_COLORS[index % WORKLOAD_COLORS.length],
                                                        }}
                                                    />
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            ) : (
                                <p className="mt-3 text-sm text-slate-700">No tasks assigned yet.</p>
                            )}
                        </section>
                    </div>

                    <section className="flex min-h-0 flex-1 flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-sm font-semibold text-brand-900">Task board</h2>
                                <p className="text-xs text-slate-700">
                                    Drag a card to another column, or use the status selector on each card.
                                </p>
                            </div>
                            {can.createTask && (
                                <Button type="button" onClick={openNewTask}>
                                    Add task
                                </Button>
                            )}
                        </div>

                        <p aria-live="polite" className="sr-only">{announcement}</p>

                        <div className="grid min-h-0 flex-1 gap-3 overflow-auto pb-1 md:grid-cols-2 xl:grid-cols-4">
                            {taskStatuses.map((status) => {
                                const columnTasks = tasks.filter((task) => task.status === status);

                                return (
                                    <section
                                        key={status}
                                        aria-label={`${status} tasks`}
                                        onDragOver={(event) => {
                                            event.preventDefault();
                                            event.dataTransfer.dropEffect = 'move';
                                            setDragOverStatus(status);
                                        }}
                                        onDragLeave={(event) => {
                                            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                                                setDragOverStatus((current) => (current === status ? null : current));
                                            }
                                        }}
                                        onDrop={(event) => {
                                            event.preventDefault();
                                            const raw =
                                                event.dataTransfer.getData('text/task-id') ||
                                                event.dataTransfer.getData('text/plain');
                                            const id = Number(raw);
                                            const task = tasks.find((item) => item.id === id);

                                            if (task) {
                                                moveTask(task, status);
                                            }

                                            setDragOverStatus(null);
                                            setDraggingId(null);
                                        }}
                                        className={`flex min-h-64 flex-col rounded-2xl border bg-white shadow-sm shadow-brand-900/5 transition ${
                                            dragOverStatus === status ? 'border-brand-600 ring-2 ring-brand-600/30' : 'border-slate-200'
                                        }`}
                                    >
                                        <div className={`flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2.5 ${COLUMN_STYLES[status]?.header ?? 'bg-slate-100 text-brand-900'}`}>
                                            <div className="flex items-center gap-2">
                                                <span aria-hidden="true" className={`size-2 rounded-full ${COLUMN_STYLES[status]?.dot ?? 'bg-brand-600'}`} />
                                                <h3 className="text-sm font-semibold">{status}</h3>
                                            </div>
                                            <span className={`rounded-full bg-white/70 px-2 py-0.5 text-xs font-medium ring-1 ${COLUMN_STYLES[status]?.count ?? 'ring-brand-100'}`}>
                                                {columnTasks.length}
                                            </span>
                                        </div>

                                        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2 [scrollbar-color:var(--color-brand-600)_var(--color-brand-50)]">
                                            {columnTasks.map((task) => (
                                                <article
                                                    key={task.id}
                                                    draggable={task.can.updateStatus}
                                                    onDragStart={(event) => {
                                                        event.dataTransfer.setData('text/task-id', String(task.id));
                                                        event.dataTransfer.setData('text/plain', String(task.id));
                                                        event.dataTransfer.effectAllowed = 'move';
                                                        setDraggingId(task.id);
                                                    }}
                                                    onDragEnd={() => {
                                                        setDraggingId(null);
                                                        setDragOverStatus(null);
                                                    }}
                                                    className={`rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition ${
                                                        draggingId === task.id ? 'opacity-50' : ''
                                                    } ${task.can.updateStatus ? 'cursor-grab active:cursor-grabbing' : ''}`}
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <p className="text-sm font-medium text-brand-900">{task.title}</p>
                                                            {isTaskLate(task) && (
                                                                <span className="mt-1 inline-flex rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-700 ring-1 ring-red-200">
                                                                    Late
                                                                </span>
                                                            )}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => setExpandedTask((current) => (current === task.id ? null : task.id))}
                                                            aria-expanded={expandedTask === task.id}
                                                            aria-controls={`task-details-${task.id}`}
                                                            aria-label={`${expandedTask === task.id ? 'Hide' : 'Show'} details for ${task.title}`}
                                                            title={`${expandedTask === task.id ? 'Hide' : 'Show'} details`}
                                                            className="grid size-11 shrink-0 place-items-center rounded-full text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                                        >
                                                            <ChevronIcon expanded={expandedTask === task.id} />
                                                        </button>
                                                    </div>

                                                    <dl className="mt-1 space-y-0.5 text-xs text-slate-700">
                                                        <div className="flex justify-between gap-2">
                                                            <dt>Assignee</dt>
                                                            <dd className="font-medium text-brand-900">{task.assignee ?? 'Unassigned'}</dd>
                                                        </div>
                                                        <div className="flex justify-between gap-2">
                                                            <dt>Due</dt>
                                                            <dd className="font-medium text-brand-900">{task.dueDate ?? 'None'}</dd>
                                                        </div>
                                                    </dl>

                                                    {expandedTask === task.id && (
                                                        <div id={`task-details-${task.id}`} className="mt-3 space-y-2 border-t border-slate-200 pt-3">
                                                            <p className="whitespace-pre-wrap text-xs leading-relaxed text-brand-900">
                                                                {task.description || 'No description provided.'}
                                                            </p>
                                                            <p className="text-xs text-slate-700">Created by {task.creator}</p>
                                                            <div className="flex flex-wrap gap-1">
                                                                {task.can.update && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => openEditTask(task)}
                                                                        className="min-h-11 rounded-full px-3 text-xs font-medium text-brand-900 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                                                    >
                                                                        Edit
                                                                    </button>
                                                                )}
                                                                {task.can.delete && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setDeleteTask(task)}
                                                                        className="min-h-11 rounded-full px-3 text-xs font-medium text-red-700 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                                                                    >
                                                                        Delete
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </article>
                                            ))}

                                            {columnTasks.length === 0 && (
                                                <p className="px-2 py-6 text-center text-xs text-slate-700">No tasks.</p>
                                            )}
                                        </div>
                                    </section>
                                );
                            })}
                        </div>
                    </section>
                </div>
            </AppLayout>

            {projectModalOpen && (
                <Modal title="Edit project" onClose={() => setProjectModalOpen(false)}>
                    <form onSubmit={submitProject} className="mt-5 space-y-4">
                        <div>
                            <label htmlFor="edit-project-name" className="text-sm font-medium text-brand-900">
                                Name
                                <RequiredMark />
                            </label>
                            <input id="edit-project-name" value={projectForm.data.name} onChange={(event) => projectForm.setData('name', event.target.value)} className={fieldInputClass} required />
                            {projectForm.errors.name && <p role="alert" className="mt-1.5 text-sm text-red-600">{projectForm.errors.name}</p>}
                        </div>

                        <div>
                            <label htmlFor="edit-project-description" className="text-sm font-medium text-brand-900">Description</label>
                            <textarea id="edit-project-description" rows={4} value={projectForm.data.description} onChange={(event) => projectForm.setData('description', event.target.value)} className={`${textareaClass} mt-1.5`} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor="edit-project-start" className="text-sm font-medium text-brand-900">Start date</label>
                                <input id="edit-project-start" type="date" value={projectForm.data.start_date} onChange={(event) => projectForm.setData('start_date', event.target.value)} className={fieldInputClass} />
                            </div>
                            <div>
                                <label htmlFor="edit-project-due" className="text-sm font-medium text-brand-900">Due date</label>
                                <input id="edit-project-due" type="date" value={projectForm.data.due_date} onChange={(event) => projectForm.setData('due_date', event.target.value)} className={fieldInputClass} />
                                {projectForm.errors.due_date && <p role="alert" className="mt-1.5 text-sm text-red-600">{projectForm.errors.due_date}</p>}
                            </div>
                        </div>

                        <div>
                            <label htmlFor="edit-project-status" className="text-sm font-medium text-brand-900">
                                Status
                                <RequiredMark />
                            </label>
                            <SelectField
                                id="edit-project-status"
                                value={projectForm.data.status}
                                onChange={(value) => projectForm.setData('status', value)}
                                options={projectStatuses.map((status) => ({ value: status, label: status }))}
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="secondary" onClick={() => setProjectModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={projectForm.processing}>
                                Save changes
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}

            {taskModal && (
                <Modal title={taskModal === 'new' ? 'Add task' : 'Edit task'} onClose={() => setTaskModal(null)} variant="drawer">
                    <form onSubmit={submitTask} className="mt-5 space-y-4">
                        <div>
                            <label htmlFor="task-title" className="text-sm font-medium text-brand-900">
                                Title
                                <RequiredMark />
                            </label>
                            <input id="task-title" value={taskForm.data.title} onChange={(event) => taskForm.setData('title', event.target.value)} placeholder="e.g. Check the printer cable" className={fieldInputClass} required />
                            {taskForm.errors.title && <p role="alert" className="mt-1.5 text-sm text-red-600">{taskForm.errors.title}</p>}
                        </div>

                        <div>
                            <label htmlFor="task-description" className="text-sm font-medium text-brand-900">Description</label>
                            <textarea id="task-description" rows={4} value={taskForm.data.description} onChange={(event) => taskForm.setData('description', event.target.value)} className={`${textareaClass} mt-1.5`} />
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor="task-due" className="text-sm font-medium text-brand-900">Due date</label>
                                <input id="task-due" type="date" value={taskForm.data.due_date} onChange={(event) => taskForm.setData('due_date', event.target.value)} className={fieldInputClass} />
                            </div>

                            {assignees.length > 0 && (taskModal === 'new' || taskModal.can.assign) && (
                                <div>
                                    <label htmlFor="task-assignee" className="text-sm font-medium text-brand-900">Assignee</label>
                                    <SelectField
                                        id="task-assignee"
                                        value={taskForm.data.assignee_id}
                                        onChange={(value) => taskForm.setData('assignee_id', value)}
                                        placeholder="Unassigned"
                                        options={[
                                            { value: '', label: 'Unassigned' },
                                            ...assignees.map((assignee) => ({
                                                value: String(assignee.id),
                                                label: `${assignee.name} (@${assignee.username})`,
                                            })),
                                        ]}
                                    />
                                    {taskForm.errors.assignee_id && <p role="alert" className="mt-1.5 text-sm text-red-600">{taskForm.errors.assignee_id}</p>}
                                </div>
                            )}
                        </div>

                        {taskModal !== 'new' && taskModal.can.updateStatus && (
                            <div>
                                <label htmlFor="task-status" className="text-sm font-medium text-brand-900">Status</label>
                                <SelectField
                                    id="task-status"
                                    value={taskForm.data.status}
                                    onChange={(value) => taskForm.setData('status', value)}
                                    options={taskStatuses.map((status) => ({ value: status, label: status }))}
                                />
                            </div>
                        )}

                        <div className="flex justify-end gap-2">
                            <Button type="button" variant="secondary" onClick={() => setTaskModal(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={taskForm.processing}>
                                {taskModal === 'new' ? 'Create task' : 'Save changes'}
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}

            {deleteProjectOpen && (
                <Modal title="Delete project" onClose={() => setDeleteProjectOpen(false)}>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                        Delete "{project.name}"? All tasks inside it will also be deleted. This cannot be undone.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setDeleteProjectOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="button" variant="danger" onClick={confirmDeleteProject} disabled={deleteProjectForm.processing}>
                            Delete project
                        </Button>
                    </div>
                </Modal>
            )}

            {deleteTask && (
                <Modal title="Delete task" onClose={() => setDeleteTask(null)}>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700">
                        Delete "{deleteTask.title}"? This cannot be undone.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button type="button" variant="secondary" onClick={() => setDeleteTask(null)}>
                            Cancel
                        </Button>
                        <Button type="button" variant="danger" onClick={confirmDeleteTask} disabled={deleteTaskForm.processing}>
                            Delete task
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}

function ChevronIcon({ expanded }: { expanded: boolean }) {
    return (
        <ChevronDownIcon className={`size-5 transition-transform ${expanded ? 'rotate-180' : ''}`} />
    );
}
