import { Head, router, useForm } from '@inertiajs/react';
import { type FormEvent, useEffect, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import PageHeader from '../../components/ui/PageHeader';
import Modal from '../../components/Modal';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import { EditIcon, TrashIcon } from '../../components/ui/icons';
import { formatDateTime } from '../../lib/dates';
import { fieldInputClass } from '../../lib/styles';

type Item = { key: string; label: string };

type TaskRow = {
    id: number;
    schedule: string | null;
    checklist: string[];
    status: string;
    notes: string | null;
    results: Record<string, string> | null;
    checkedBy: string | null;
    checkedAt: string | null;
};

type UnitRow = {
    id: number;
    code: string;
    name: string;
    location: string | null;
    active: boolean;
    tasks: TaskRow[];
};

type ScheduleRow = { id: number; name: string; frequency: string; checklist: string[] };

type Props = {
    type: string;
    label: string;
    items: Item[];
    units: UnitRow[];
    schedules: ScheduleRow[];
    todayLabel: string;
    canDelete: boolean;
    focusUnit: number | null;
};

type UnitFormData = { type: string; code: string; name: string; location: string; active: boolean };
type CheckFormData = { results: Record<string, string>; notes: string };

export default function Checklist({ type, label, items, units, schedules, todayLabel, canDelete, focusUnit }: Props) {
    const [unitOpen, setUnitOpen] = useState(false);
    const [editingUnit, setEditingUnit] = useState<UnitRow | null>(null);
    const [checkTarget, setCheckTarget] = useState<{ unit: UnitRow; task: TaskRow } | null>(null);
    const [deleting, setDeleting] = useState<UnitRow | null>(null);

    const unitForm = useForm<UnitFormData>({ type, code: '', name: '', location: '', active: true });
    const checkForm = useForm<CheckFormData>({ results: {}, notes: '' });

    const itemLabel = (key: string) => items.find((item) => item.key === key)?.label ?? key;

    const openUnitCreate = () => {
        setEditingUnit(null);
        unitForm.setData({ type, code: '', name: '', location: '', active: true });
        unitForm.clearErrors();
        setUnitOpen(true);
    };

    const openUnitEdit = (unit: UnitRow) => {
        setEditingUnit(unit);
        unitForm.setData({ type, code: unit.code, name: unit.name, location: unit.location ?? '', active: unit.active });
        unitForm.clearErrors();
        setUnitOpen(true);
    };

    const submitUnit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = { preserveScroll: true, onSuccess: () => setUnitOpen(false) };

        if (editingUnit) {
            unitForm.patch(`/maintenance/units/${editingUnit.id}`, options);
        } else {
            unitForm.post('/maintenance/units', options);
        }
    };

    const openCheck = (unit: UnitRow, task: TaskRow) => {
        const results: Record<string, string> = {};
        task.checklist.forEach((key) => {
            results[key] = task.results?.[key] ?? 'ok';
        });

        checkForm.setData({ results, notes: task.notes ?? '' });
        checkForm.clearErrors();
        setCheckTarget({ unit, task });
    };

    useEffect(() => {
        if (!focusUnit) {
            return;
        }

        const unit = units.find((row) => row.id === focusUnit);
        const task = unit?.tasks.find((row) => row.status !== 'done') ?? unit?.tasks[0];

        if (unit && task) {
            openCheck(unit, task);
        }
        // Hanya dipicu saat parameter unit dari URL berubah.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focusUnit]);

    const submitCheck = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!checkTarget) {
            return;
        }

        checkForm.patch(`/maintenance/tasks/${checkTarget.task.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setCheckTarget(null);
                checkForm.reset();
            },
        });
    };

    return (
        <>
            <Head title={`${label} maintenance`} />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8">
                <section className="flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                    <div className="p-4 pb-3">
                    <PageHeader
                        title={`${label} checklist`}
                        description={`Daily inspection · ${todayLabel} · ${schedules.length} active schedule${schedules.length === 1 ? '' : 's'}`}
                        backHref="/maintenance"
                    />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
                        <Button variant="secondary" onClick={() => router.visit('/maintenance/schedules')}>
                                Checklist templates
                            </Button>
                            <Button onClick={openUnitCreate}>Add unit</Button>
                        </div>

                    <div className="border-t border-slate-200">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                            <h2 className="text-sm font-semibold text-brand-900">Units</h2>
                            <p className="text-xs text-slate-500">{units.length} unit(s)</p>
                        </div>

                        <div className="no-scrollbar overflow-x-auto border-t border-slate-200">
                            <table className="w-full min-w-[52rem] text-left text-sm">
                                <thead>
                                    <tr className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900">
                                        <th scope="col" className="px-3 py-2">Code</th>
                                        <th scope="col" className="px-3 py-2">Name</th>
                                        <th scope="col" className="px-3 py-2">Location</th>
                                        <th scope="col" className="px-3 py-2">Today</th>
                                        <th scope="col" className="px-3 py-2 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {units.map((unit) => (
                                        <tr key={unit.id} className="align-top hover:bg-slate-50/60">
                                            <td className="whitespace-nowrap px-3 py-2 font-mono text-xs font-semibold text-brand-900">
                                                {unit.code}
                                            </td>
                                            <td className="px-3 py-2">
                                                <span className="font-medium text-slate-900">{unit.name}</span>
                                                {!unit.active && (
                                                    <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                                                        inactive
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-slate-600">{unit.location ?? '–'}</td>
                                            <td className="px-3 py-2">
                                                {unit.tasks.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {unit.tasks.map((task) => (
                                                            <span key={task.id} className="inline-flex items-center gap-1.5">
                                                                <Badge tone={task.status === 'done' ? 'success' : 'warning'}>
                                                                    {task.status === 'done' ? 'Done' : 'Pending'}
                                                                </Badge>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openCheck(unit, task)}
                                                                    className="rounded-lg px-2 py-1 text-xs font-medium text-brand-900 underline-offset-4 hover:bg-brand-50 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                                                >
                                                                    Check
                                                                </button>
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-500">No task today</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2">
                                                <div className="flex justify-end gap-1">
                                                    <IconButton
                                                        label={`Edit ${unit.code}`}
                                                        tone="ghost"
                                                        className="relative size-9 after:absolute after:-inset-1 after:content-['']"
                                                        onClick={() => openUnitEdit(unit)}
                                                    >
                                                        <EditIcon className="size-3.5" />
                                                    </IconButton>
                                                    {canDelete && (
                                                        <IconButton
                                                            label={`Delete ${unit.code}`}
                                                            tone="ghost"
                                                            className="relative size-9 text-red-600 after:absolute after:-inset-1 after:content-[''] hover:bg-red-50 hover:text-red-700"
                                                            onClick={() => setDeleting(unit)}
                                                        >
                                                            <TrashIcon className="size-3.5" />
                                                        </IconButton>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {units.length === 0 && (
                            <p className="border-t border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
                                No units yet. Add the first {label} unit.
                            </p>
                        )}
                    </div>
                </section>
            </AppLayout>

            {unitOpen && (
                <Modal
                    title={editingUnit ? `Edit ${editingUnit.code}` : `Add ${label} unit`}
                    onClose={() => setUnitOpen(false)}
                >
                    <form onSubmit={submitUnit} className="mt-5 space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                                <label htmlFor="unit-code" className="text-sm font-medium text-brand-900">Code</label>
                                <input
                                    id="unit-code"
                                    value={unitForm.data.code}
                                    onChange={(event) => unitForm.setData('code', event.target.value)}
                                    className={fieldInputClass}
                                    placeholder="e.g. DL-01"
                                    required
                                />
                                {unitForm.errors.code && <p role="alert" className="mt-1.5 text-sm text-red-600">{unitForm.errors.code}</p>}
                            </div>
                            <div>
                                <label htmlFor="unit-name" className="text-sm font-medium text-brand-900">Name</label>
                                <input
                                    id="unit-name"
                                    value={unitForm.data.name}
                                    onChange={(event) => unitForm.setData('name', event.target.value)}
                                    className={fieldInputClass}
                                    required
                                />
                                {unitForm.errors.name && <p role="alert" className="mt-1.5 text-sm text-red-600">{unitForm.errors.name}</p>}
                            </div>
                            <div className="sm:col-span-2">
                                <label htmlFor="unit-location" className="text-sm font-medium text-brand-900">Location</label>
                                <input
                                    id="unit-location"
                                    value={unitForm.data.location}
                                    onChange={(event) => unitForm.setData('location', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </div>
                        </div>

                        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm text-brand-900">
                            <input
                                type="checkbox"
                                checked={unitForm.data.active}
                                onChange={(event) => unitForm.setData('active', event.target.checked)}
                                className="size-4 rounded border-brand-600 accent-brand-900"
                            />
                            Active
                        </label>

                        <div className="flex justify-end gap-2">
                            <Button variant="secondary" onClick={() => setUnitOpen(false)}>Cancel</Button>
                            <Button type="submit" disabled={unitForm.processing}>
                                {editingUnit ? 'Save changes' : 'Add unit'}
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}

            {checkTarget && (
                <Modal
                    title={`Checklist ${checkTarget.unit.code}`}
                    onClose={() => setCheckTarget(null)}
                >
                    <p className="mt-1 text-sm text-slate-600">
                        {checkTarget.unit.name} · {checkTarget.task.schedule ?? 'Daily check'}
                        {checkTarget.task.checkedBy
                            ? ` · last by ${checkTarget.task.checkedBy} ${formatDateTime(checkTarget.task.checkedAt)}`
                            : ''}
                    </p>

                    <form onSubmit={submitCheck} className="mt-5 space-y-4">
                        <div className="space-y-2">
                            {checkTarget.task.checklist.map((key) => (
                                <div
                                    key={key}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2"
                                >
                                    <span className="text-sm font-medium text-brand-900">{itemLabel(key)}</span>
                                    <div role="radiogroup" aria-label={itemLabel(key)} className="flex gap-1">
                                        {(['ok', 'ng'] as const).map((value) => {
                                            const active = checkForm.data.results[key] === value;

                                            return (
                                                <button
                                                    key={value}
                                                    type="button"
                                                    role="radio"
                                                    aria-checked={active}
                                                    onClick={() =>
                                                        checkForm.setData('results', {
                                                            ...checkForm.data.results,
                                                            [key]: value,
                                                        })
                                                    }
                                                    className={`min-h-9 rounded-lg px-3 text-xs font-semibold uppercase transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900 ${
                                                        active
                                                            ? value === 'ok'
                                                                ? 'bg-emerald-700 text-white'
                                                                : 'bg-red-700 text-white'
                                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    {value === 'ok' ? 'OK' : 'NG'}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))}
                        </div>

                        {checkForm.errors.results && (
                            <p role="alert" className="text-sm text-red-600">{checkForm.errors.results}</p>
                        )}

                        <div>
                            <label htmlFor="check-notes" className="text-sm font-medium text-brand-900">Notes</label>
                            <textarea
                                id="check-notes"
                                rows={3}
                                value={checkForm.data.notes}
                                onChange={(event) => checkForm.setData('notes', event.target.value)}
                                className="mt-1.5 w-full rounded-xl border border-brand-600 bg-white px-4 py-2 text-sm text-brand-900 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600"
                                placeholder="Reason or follow-up for NG items"
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <Button variant="secondary" onClick={() => setCheckTarget(null)}>Cancel</Button>
                            <Button type="submit" disabled={checkForm.processing}>Save checklist</Button>
                        </div>
                    </form>
                </Modal>
            )}

            {deleting && (
                <Modal title="Delete unit" onClose={() => setDeleting(null)}>
                    <p className="mt-2 text-sm text-slate-600">
                        Delete <strong className="text-brand-900">{deleting.code}</strong>? Tasks and logs for this unit
                        will also be removed.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
                        <Button
                            variant="danger"
                            onClick={() =>
                                router.delete(`/maintenance/units/${deleting.id}`, {
                                    preserveScroll: true,
                                    onFinish: () => setDeleting(null),
                                })
                            }
                        >
                            Delete unit
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}
