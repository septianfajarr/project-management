import { Head, router, useForm } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import PageHeader from '../../components/ui/PageHeader';
import Modal from '../../components/Modal';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import SelectField from '../../components/ui/SelectField';
import { CheckIcon, EditIcon, TrashIcon } from '../../components/ui/icons';
import { fieldInputClass } from '../../lib/styles';

type TypeMeta = { key: string; label: string; items: Array<{ key: string; label: string }> };

type ScheduleRow = {
    id: number;
    type: string;
    name: string;
    frequency: string;
    checklist: string[];
    active: boolean;
    tasksCount: number;
};

type Props = {
    types: TypeMeta[];
    schedules: ScheduleRow[];
    canDelete: boolean;
};

type FormData = {
    type: string;
    name: string;
    frequency: string;
    checklist: string[];
    active: boolean;
};

const FREQUENCIES = [
    { value: 'daily', label: 'Daily' },
    { value: 'weekly', label: 'Weekly' },
    { value: 'monthly', label: 'Monthly' },
];

export default function Schedules({ types, schedules, canDelete }: Props) {
    const [editing, setEditing] = useState<ScheduleRow | null>(null);
    const [deleting, setDeleting] = useState<ScheduleRow | null>(null);

    const form = useForm<FormData>({
        type: types[0]?.key ?? 'doorlock',
        name: '',
        frequency: 'daily',
        checklist: [],
        active: true,
    });

    const selectedType = types.find((item) => item.key === form.data.type);
    const items = selectedType?.items ?? [];
    const labelFor = (type: string, key: string) =>
        types.find((item) => item.key === type)?.items.find((entry) => entry.key === key)?.label ?? key;
    const typeLabel = (type: string) => types.find((item) => item.key === type)?.label ?? type;

    const startEdit = (schedule: ScheduleRow) => {
        setEditing(schedule);
        form.setData({
            type: schedule.type,
            name: schedule.name,
            frequency: schedule.frequency,
            checklist: schedule.checklist,
            active: schedule.active,
        });
        form.clearErrors();
    };

    const cancelEdit = () => {
        setEditing(null);
        form.reset();
        form.clearErrors();
    };

    const changeType = (type: string) => {
        form.setData({ ...form.data, type, checklist: [] });
    };

    const toggleItem = (key: string) => {
        form.setData('checklist', form.data.checklist.includes(key)
            ? form.data.checklist.filter((item) => item !== key)
            : [...form.data.checklist, key]);
    };

    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = { preserveScroll: true, onSuccess: () => cancelEdit() };

        if (editing) {
            form.patch(`/maintenance/schedules/${editing.id}`, options);
        } else {
            form.post('/maintenance/schedules', options);
        }
    };

    return (
        <>
            <Head title="Checklist templates" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8">
                <section className="flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                    <div className="p-4 pb-3">
                    <PageHeader
                        title="Checklist templates"
                        description="Master schedule and checklist items per asset category."
                        backHref="/maintenance"
                    />
                    </div>

                    <div className="border-t border-slate-200 p-4">
                        <h2 className="text-sm font-semibold text-brand-900">
                            {editing ? `Edit ${editing.name}` : 'New schedule'}
                        </h2>

                        <form onSubmit={submit} className="mt-3 space-y-3">
                            <div className="flex w-full flex-col items-start gap-3">
                                <div className="w-full max-w-[18rem]">
                                    <label htmlFor="schedule-type" className="text-sm font-medium text-slate-700">
                                        Category
                                    </label>
                                    <SelectField
                                        id="schedule-type"
                                        value={form.data.type}
                                        onChange={changeType}
                                        options={types.map((type) => ({ value: type.key, label: type.label }))}
                                        invalid={Boolean(form.errors.type)}
                                    />
                                    {form.errors.type && <p role="alert" className="mt-1.5 text-sm text-red-600">{form.errors.type}</p>}
                                </div>

                                <div className="w-full max-w-[18rem]">
                                    <label htmlFor="schedule-name" className="text-sm font-medium text-slate-700">
                                        Schedule name
                                    </label>
                                    <input
                                        id="schedule-name"
                                        value={form.data.name}
                                        onChange={(event) => form.setData('name', event.target.value)}
                                        className={fieldInputClass}
                                        placeholder="e.g. Daily doorlock check"
                                        required
                                    />
                                    {form.errors.name && <p role="alert" className="mt-1.5 text-sm text-red-600">{form.errors.name}</p>}
                                </div>

                                <div className="w-full max-w-[18rem]">
                                    <label htmlFor="schedule-frequency" className="text-sm font-medium text-slate-700">
                                        Frequency
                                    </label>
                                    <SelectField
                                        id="schedule-frequency"
                                        value={form.data.frequency}
                                        onChange={(value) => form.setData('frequency', value)}
                                        options={FREQUENCIES}
                                        invalid={Boolean(form.errors.frequency)}
                                    />
                                </div>
                            </div>

                            <div>
                                <p className="text-sm font-medium text-slate-700">Checklist items</p>
                                <div className="mt-2 flex max-w-sm w-full flex-col gap-1">
                                    {items.map((item) => (
                                        <label
                                            key={item.key}
                                            className="flex w-full cursor-pointer items-center rounded-lg px-3 py-2 transition-all hover:bg-slate-100 focus-within:bg-slate-100"
                                        >
                                            <span className="inline-flex items-center">
                                                <span className="relative flex items-center">
                                                    <input
                                                        type="checkbox"
                                                        checked={form.data.checklist.includes(item.key)}
                                                        onChange={() => toggleItem(item.key)}
                                                        className="peer size-5 cursor-pointer appearance-none rounded border border-slate-300 shadow transition-all hover:shadow-md checked:border-slate-800 checked:bg-slate-800 dark:checked:border-brand-900 dark:checked:bg-brand-900"
                                                    />
                                                    <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white opacity-0 peer-checked:opacity-100">
                                                        <CheckIcon className="size-3.5" />
                                                    </span>
                                                </span>
                                                <span className="ml-2 text-sm text-slate-600">{item.label}</span>
                                            </span>
                                        </label>
                                    ))}
                                </div>
                                {form.errors.checklist && <p role="alert" className="mt-1.5 text-sm text-red-600">{form.errors.checklist}</p>}
                            </div>

                            <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={form.data.active}
                                    onChange={(event) => form.setData('active', event.target.checked)}
                                    className="size-4 rounded border-brand-600 accent-brand-900"
                                />
                                Active
                            </label>

                            <div className="flex justify-start gap-2">
                                {editing && (
                                    <Button variant="secondary" onClick={cancelEdit}>
                                        Cancel
                                    </Button>
                                )}
                                <Button type="submit" disabled={form.processing}>
                                    {editing ? 'Save changes' : 'Add schedule'}
                                </Button>
                            </div>
                        </form>
                    </div>

                    <div className="border-t border-slate-200">
                        <div className="flex items-center justify-between gap-2 px-4 py-3">
                            <h2 className="text-sm font-semibold text-brand-900">Schedules</h2>
                            <p className="text-xs text-slate-500">{schedules.length} template(s)</p>
                        </div>

                        <div className="no-scrollbar overflow-x-auto border-t border-slate-200">
                            <table className="w-full min-w-[48rem] text-left text-sm">
                                <thead>
                                    <tr className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900">
                                        <th scope="col" className="px-3 py-2">Category</th>
                                        <th scope="col" className="px-3 py-2">Name</th>
                                        <th scope="col" className="px-3 py-2">Frequency</th>
                                        <th scope="col" className="px-3 py-2">Items</th>
                                        <th scope="col" className="px-3 py-2">Active</th>
                                        <th scope="col" className="px-3 py-2 text-right">Tasks</th>
                                        <th scope="col" className="px-3 py-2 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {schedules.map((schedule) => (
                                        <tr key={schedule.id} className="hover:bg-slate-50/60">
                                            <td className="px-3 py-2 font-medium text-brand-900">{typeLabel(schedule.type)}</td>
                                            <td className="px-3 py-2 text-slate-900">{schedule.name}</td>
                                            <td className="px-3 py-2 capitalize text-slate-600">{schedule.frequency}</td>
                                            <td className="max-w-[16rem] px-3 py-2 text-xs text-slate-600">
                                                <span className="block truncate" title={schedule.checklist.map((key) => labelFor(schedule.type, key)).join(', ')}>
                                                    {schedule.checklist.map((key) => labelFor(schedule.type, key)).join(', ')}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2">
                                                <Badge tone={schedule.active ? 'success' : 'neutral'}>
                                                    {schedule.active ? 'Active' : 'Inactive'}
                                                </Badge>
                                            </td>
                                            <td className="px-3 py-2 text-right tabular-nums text-slate-600">{schedule.tasksCount}</td>
                                            <td className="px-3 py-2">
                                                <div className="flex justify-end gap-1">
                                                    <IconButton
                                                        label={`Edit ${schedule.name}`}
                                                        tone="ghost"
                                                        className="relative size-9 after:absolute after:-inset-1 after:content-['']"
                                                        onClick={() => startEdit(schedule)}
                                                    >
                                                        <EditIcon className="size-3.5" />
                                                    </IconButton>
                                                    {canDelete && (
                                                        <IconButton
                                                            label={`Delete ${schedule.name}`}
                                                            tone="ghost"
                                                            className="relative size-9 text-red-600 after:absolute after:-inset-1 after:content-[''] hover:bg-red-50 hover:text-red-700"
                                                            onClick={() => setDeleting(schedule)}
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

                        {schedules.length === 0 && (
                            <p className="border-t border-slate-200 px-4 py-12 text-center text-sm text-slate-500">
                                No schedule templates yet.
                            </p>
                        )}
                    </div>
                </section>
            </AppLayout>

            {deleting && (
                <Modal title="Delete schedule" onClose={() => setDeleting(null)}>
                    <p className="mt-2 text-sm text-slate-600">
                        Delete <strong className="text-brand-900">{deleting.name}</strong>? Tasks generated from it will
                        also be removed.
                    </p>
                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setDeleting(null)}>Cancel</Button>
                        <Button
                            variant="danger"
                            onClick={() =>
                                router.delete(`/maintenance/schedules/${deleting.id}`, {
                                    preserveScroll: true,
                                    onFinish: () => setDeleting(null),
                                })
                            }
                        >
                            Delete schedule
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}
