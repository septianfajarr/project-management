import { Head, router, useForm } from '@inertiajs/react';
import { type ComponentProps, type FormEvent, type ReactNode, useMemo, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import BackButton from '../../components/BackButton';
import Modal from '../../components/Modal';
import RequiredMark from '../../components/RequiredMark';
import Badge from '../../components/ui/Badge';
import Button, { buttonVariants } from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import InfoItem from '../../components/ui/InfoItem';
import SelectField from '../../components/ui/SelectField';
import { EditIcon, TrashIcon } from '../../components/ui/icons';
import { formatDate, formatDateTime } from '../../lib/dates';
import { cardBase, fieldInputClass, inputBase, textareaClass } from '../../lib/styles';

type AssetRow = {
    id: number;
    departmentId: number | null;
    department: string | null;
    category: string;
    subCategory: string | null;
    plant: string | null;
    assetId: string;
    assetNo: string | null;
    revDate: string | null;
    location: string | null;
    pic: string | null;
    picName: string | null;
    macAddress: string | null;
    ipAddress: string | null;
    status: string;
    printedAt: string | null;
    notes: string | null;
    updatedAt: string | null;
};

type Filters = {
    department_id: string;
    status: string;
    printed: string;
    category: string;
    sub_category: string;
    search_by: string;
    search: string;
};

type Props = {
    assets: AssetRow[];
    filters: Filters;
    departments: Array<{ id: number; name: string }>;
    categories: string[];
    subCategories: string[];
    statuses: string[];
};

type AssetFormData = {
    department_id: string;
    category: string;
    sub_category: string;
    plant: string;
    asset_id: string;
    asset_no: string;
    rev_date: string;
    location: string;
    pic: string;
    pic_name: string;
    mac_address: string;
    ip_address: string;
    status: string;
    printed_at: string;
    notes: string;
};

const EMPTY_FILTERS: Filters = {
    department_id: '',
    status: '',
    printed: '',
    category: '',
    sub_category: '',
    search_by: 'asset_id',
    search: '',
};

const STATUS_TONE: Record<string, 'success' | 'neutral' | 'warning' | 'danger'> = {
    Active: 'success',
    'Non Active': 'neutral',
    Maintenance: 'warning',
    Retired: 'danger',
};

const dash = (value: string | null | undefined): string =>
    value && value.trim() !== '' ? value : '–';

const toDateTimeInput = (value: string | null): string => {
    if (!value) {
        return '';
    }

    const date = new Date(value);
    const pad = (part: number) => String(part).padStart(2, '0');

    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export default function Index({
    assets,
    filters: serverFilters,
    departments,
    categories,
    subCategories,
    statuses,
}: Props) {
    const [filters, setFilters] = useState<Filters>(serverFilters);
    const [query, setQuery] = useState(serverFilters.search ?? '');
    const [formOpen, setFormOpen] = useState(false);
    const [editing, setEditing] = useState<AssetRow | null>(null);
    const [detail, setDetail] = useState<AssetRow | null>(null);
    const [deleting, setDeleting] = useState<AssetRow | null>(null);

    const blankForm: AssetFormData = {
        department_id: '',
        category: '',
        sub_category: '',
        plant: '',
        asset_id: '',
        asset_no: '',
        rev_date: '',
        location: '',
        pic: '',
        pic_name: '',
        mac_address: '',
        ip_address: '',
        status: statuses[0] ?? 'Active',
        printed_at: '',
        notes: '',
    };

    const form = useForm<AssetFormData>(blankForm);

    const setFilter = (key: keyof Filters, value: string) => {
        setFilters((current) => ({ ...current, [key]: value }));
    };

    // Sama seperti User control: pencarian dan filter dikerjakan di data
    // yang sudah dimuat, tanpa request ulang ke server.
    const filteredAssets = useMemo(() => {
        const term = query.trim().toLowerCase();

        return assets.filter((asset) => {
            if (filters.department_id !== '' && String(asset.departmentId ?? '') !== filters.department_id) {
                return false;
            }
            if (filters.status !== '' && asset.status !== filters.status) {
                return false;
            }
            if (filters.printed === 'printed' && !asset.printedAt) {
                return false;
            }
            if (filters.printed === 'unprinted' && asset.printedAt) {
                return false;
            }
            if (filters.category !== '' && asset.category !== filters.category) {
                return false;
            }
            if (filters.sub_category !== '' && asset.subCategory !== filters.sub_category) {
                return false;
            }
            if (term === '') {
                return true;
            }

            return [
                asset.assetId,
                asset.assetNo,
                asset.category,
                asset.subCategory,
                asset.plant,
                asset.department,
                asset.location,
                asset.pic,
                asset.picName,
                asset.macAddress,
                asset.ipAddress,
                asset.status,
            ].some((value) => (value ?? '').toLowerCase().includes(term));
        });
    }, [assets, filters, query]);

    const exportParams = Object.fromEntries(
        Object.entries({
            ...filters,
            search: query.trim(),
            search_by: query.trim() ? 'all' : '',
        }).filter(([, value]) => value !== ''),
    );
    const exportQuery = new URLSearchParams(exportParams).toString();
    const exportUrl = `/settings/assets/export${exportQuery ? `?${exportQuery}` : ''}`;

    const resetFilters = () => {
        setFilters(EMPTY_FILTERS);
        setQuery('');
    };

    const openCreate = () => {
        setEditing(null);
        form.setData(blankForm);
        form.clearErrors();
        setFormOpen(true);
    };

    const openEdit = (asset: AssetRow) => {
        setEditing(asset);
        form.setData({
            department_id: asset.departmentId ? String(asset.departmentId) : '',
            category: asset.category,
            sub_category: asset.subCategory ?? '',
            plant: asset.plant ?? '',
            asset_id: asset.assetId,
            asset_no: asset.assetNo ?? '',
            rev_date: asset.revDate ?? '',
            location: asset.location ?? '',
            pic: asset.pic ?? '',
            pic_name: asset.picName ?? '',
            mac_address: asset.macAddress ?? '',
            ip_address: asset.ipAddress ?? '',
            status: asset.status,
            printed_at: toDateTimeInput(asset.printedAt),
            notes: asset.notes ?? '',
        });
        form.clearErrors();
        setFormOpen(true);
    };

    const submitForm = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => setFormOpen(false),
        };

        if (editing) {
            form.patch(`/settings/assets/${editing.id}`, options);
        } else {
            form.post('/settings/assets', options);
        }
    };

    const departmentOptions = [
        { value: '', label: 'No department' },
        ...departments.map((department) => ({ value: String(department.id), label: department.name })),
    ];

    return (
        <>
            <Head title="Data asset" />

            <AppLayout contentClassName="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8 xl:overflow-hidden">
                <div className="flex w-full flex-col gap-2.5 xl:h-full xl:min-h-0">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <BackButton href="/settings" label="Back to settings" />
                            <div className="min-w-0">
                                <h1 className="text-xl font-semibold text-brand-900">Data asset</h1>
                                <p className="text-sm text-slate-700">
                                    IT asset inventory
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <a
                                href={exportUrl}
                                className={buttonVariants({ variant: 'secondary', size: 'md' })}
                            >
                                <DownloadIcon />
                                Export Excel
                            </a>
                            <Button onClick={openCreate}>
                                <PlusIcon />
                                Create new asset
                            </Button>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <label htmlFor="asset-search" className="sr-only">
                            Search assets
                        </label>
                        <input
                            id="asset-search"
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search asset ID, PIC, IP, MAC, location"
                            className={`${inputBase} w-full sm:max-w-xs`}
                        />

                        <BoxedSelect
                            variant="filter"
                            label="Department"
                            value={filters.department_id}
                            onChange={(value) => setFilter('department_id', value)}
                            options={[
                                { value: '', label: 'All departments' },
                                ...departments.map((department) => ({
                                    value: String(department.id),
                                    label: department.name,
                                })),
                            ]}
                        />

                        <BoxedSelect
                            variant="filter"
                            label="Status"
                            value={filters.status}
                            onChange={(value) => setFilter('status', value)}
                            options={[
                                { value: '', label: 'All statuses' },
                                ...statuses.map((status) => ({ value: status, label: status })),
                            ]}
                        />

                        <BoxedSelect
                            variant="filter"
                            label="Printed"
                            value={filters.printed}
                            onChange={(value) => setFilter('printed', value)}
                            options={[
                                { value: '', label: 'All printed' },
                                { value: 'printed', label: 'Printed' },
                                { value: 'unprinted', label: 'Not printed' },
                            ]}
                        />

                        <BoxedSelect
                            variant="filter"
                            label="Category"
                            value={filters.category}
                            onChange={(value) => setFilter('category', value)}
                            options={[
                                { value: '', label: 'All categories' },
                                ...categories.map((category) => ({
                                    value: category,
                                    label: category,
                                })),
                            ]}
                        />

                        <BoxedSelect
                            variant="filter"
                            label="Sub category"
                            value={filters.sub_category}
                            onChange={(value) => setFilter('sub_category', value)}
                            options={[
                                { value: '', label: 'All sub categories' },
                                ...subCategories.map((subCategory) => ({
                                    value: subCategory,
                                    label: subCategory,
                                })),
                            ]}
                        />

                        <Button variant="secondary" onClick={resetFilters}>
                            Reset
                        </Button>

                        <p className="text-xs text-slate-500">
                            {filteredAssets.length} asset{filteredAssets.length === 1 ? '' : 's'}
                        </p>
                    </div>

                    <section className={`${cardBase} xl:flex xl:min-h-0 xl:flex-1 xl:flex-col xl:overflow-hidden`}>
                        <div
                            role="region"
                            aria-label="Asset inventory"
                            tabIndex={0}
                            className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 xl:min-h-0 xl:flex-1 xl:overflow-auto"
                        >
                            <table className="w-full min-w-[64rem] border-collapse text-left text-sm">
                                <thead className="sticky top-0 z-20 bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
                                    <tr className="border-b border-slate-200">
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">No</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">Category</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">Asset ID</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">Location</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">PIC</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">PIC name</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">MAC address</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">IP address</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">Status</th>
                                        <th
                                            scope="col"
                                            className="sticky right-0 z-30 bg-slate-100 px-3 py-1.5 text-right font-semibold"
                                        >
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredAssets.map((asset, index) => (
                                        <tr key={asset.id} className="align-middle hover:bg-slate-50/60">
                                            <td className="whitespace-nowrap px-3 py-1.5 tabular-nums text-slate-500">{index + 1}</td>
                                            <td className="whitespace-nowrap px-3 py-1.5 font-medium text-brand-900">{dash(asset.category)}</td>
                                            <td className="whitespace-nowrap px-3 py-1.5">
                                                <button
                                                    type="button"
                                                    title={`Open details for ${asset.assetId}`}
                                                    onClick={() => setDetail(asset)}
                                                    className="rounded-md text-left font-medium text-brand-900 underline-offset-4 transition hover:text-brand-600 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-900"
                                                >
                                                    {asset.assetId}
                                                </button>
                                            </td>
                                            <td className="whitespace-nowrap px-3 py-1.5 text-slate-600">{dash(asset.location)}</td>
                                            <td className="whitespace-nowrap px-3 py-1.5 text-slate-600">{dash(asset.pic)}</td>
                                            <td className="whitespace-nowrap px-3 py-1.5 text-slate-600">{dash(asset.picName)}</td>
                                            <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs text-slate-600">{dash(asset.macAddress)}</td>
                                            <td className="whitespace-nowrap px-3 py-1.5 font-mono text-xs text-slate-600">{dash(asset.ipAddress)}</td>
                                            <td className="whitespace-nowrap px-3 py-1.5">
                                                <Badge tone={STATUS_TONE[asset.status] ?? 'neutral'}>{asset.status}</Badge>
                                            </td>
                                            <td className="sticky right-0 z-10 bg-white px-3 py-1.5">
                                                <div className="flex justify-end gap-1">
                                                    <IconButton
                                                        label={`Details for ${asset.assetId}`}
                                                        tone="ghost"
                                                        className="relative size-9 after:absolute after:-inset-1 after:content-['']"
                                                        onClick={() => setDetail(asset)}
                                                    >
                                                        <EyeIcon />
                                                    </IconButton>
                                                    <IconButton
                                                        label={`Edit ${asset.assetId}`}
                                                        tone="ghost"
                                                        className="relative size-9 after:absolute after:-inset-1 after:content-['']"
                                                        onClick={() => openEdit(asset)}
                                                    >
                                                        <EditIcon className="size-3.5" />
                                                    </IconButton>
                                                    <IconButton
                                                        label={`Delete ${asset.assetId}`}
                                                        tone="ghost"
                                                        className="relative size-9 text-red-600 after:absolute after:-inset-1 after:content-[''] hover:bg-red-50 hover:text-red-700"
                                                        onClick={() => setDeleting(asset)}
                                                    >
                                                        <TrashIcon className="size-3.5" />
                                                    </IconButton>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>

                            {filteredAssets.length === 0 && (
                                <div className="px-4 py-12 text-center">
                                    <p className="text-sm font-medium text-slate-700">
                                        No assets match your filters.
                                    </p>
                                    <Button variant="secondary" className="mt-3" onClick={resetFilters}>
                                        Clear filters
                                    </Button>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </AppLayout>

            {formOpen && (
                <Modal
                    title={editing ? `Edit asset ${editing.assetId}` : 'Create new asset'}
                    onClose={() => setFormOpen(false)}
                    width="lg"
                >
                    <form
                        onSubmit={submitForm}
                        className="mt-4 space-y-3 [&_button]:text-[13px] [&_input]:text-[13px] [&_label]:text-xs [&_textarea]:text-[13px]"
                    >
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            <FormField id="asset-category" label="Category" error={form.errors.category} required>
                                <input
                                    id="asset-category"
                                    list="asset-categories"
                                    value={form.data.category}
                                    onChange={(event) => form.setData('category', event.target.value)}
                                    className={fieldInputClass}
                                    required
                                />
                                <datalist id="asset-categories">
                                    {categories.map((category) => (
                                        <option key={category} value={category} />
                                    ))}
                                </datalist>
                            </FormField>

                            <FormField id="asset-sub-category" label="Sub category" error={form.errors.sub_category}>
                                <input
                                    id="asset-sub-category"
                                    list="asset-sub-categories"
                                    value={form.data.sub_category}
                                    onChange={(event) => form.setData('sub_category', event.target.value)}
                                    className={fieldInputClass}
                                />
                                <datalist id="asset-sub-categories">
                                    {subCategories.map((subCategory) => (
                                        <option key={subCategory} value={subCategory} />
                                    ))}
                                </datalist>
                            </FormField>

                            <FormField id="asset-plant" label="Plant" error={form.errors.plant}>
                                <input
                                    id="asset-plant"
                                    value={form.data.plant}
                                    onChange={(event) => form.setData('plant', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </FormField>

                            <FormField id="asset-department" label="Department" error={form.errors.department_id}>
                                <BoxedSelect
                                    id="asset-department"
                                    value={form.data.department_id}
                                    onChange={(value) => form.setData('department_id', value)}
                                    options={departmentOptions}
                                    invalid={Boolean(form.errors.department_id)}
                                />
                            </FormField>

                            <FormField id="asset-id" label="Asset ID" error={form.errors.asset_id} required>
                                <input
                                    id="asset-id"
                                    value={form.data.asset_id}
                                    onChange={(event) => form.setData('asset_id', event.target.value)}
                                    className={fieldInputClass}
                                    required
                                />
                            </FormField>

                            <FormField id="asset-no" label="Asset No" error={form.errors.asset_no}>
                                <input
                                    id="asset-no"
                                    value={form.data.asset_no}
                                    onChange={(event) => form.setData('asset_no', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </FormField>

                            <FormField id="asset-rev-date" label="Rev date" error={form.errors.rev_date}>
                                <input
                                    id="asset-rev-date"
                                    type="date"
                                    value={form.data.rev_date}
                                    onChange={(event) => form.setData('rev_date', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </FormField>

                            <FormField id="asset-location" label="Location" error={form.errors.location}>
                                <input
                                    id="asset-location"
                                    value={form.data.location}
                                    onChange={(event) => form.setData('location', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </FormField>

                            <FormField id="asset-pic" label="PIC" error={form.errors.pic}>
                                <input
                                    id="asset-pic"
                                    value={form.data.pic}
                                    onChange={(event) => form.setData('pic', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </FormField>

                            <FormField id="asset-pic-name" label="PIC name" error={form.errors.pic_name}>
                                <input
                                    id="asset-pic-name"
                                    value={form.data.pic_name}
                                    onChange={(event) => form.setData('pic_name', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </FormField>

                            <FormField id="asset-mac" label="MAC address" error={form.errors.mac_address}>
                                <input
                                    id="asset-mac"
                                    value={form.data.mac_address}
                                    onChange={(event) => form.setData('mac_address', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </FormField>

                            <FormField id="asset-ip" label="IP address" error={form.errors.ip_address}>
                                <input
                                    id="asset-ip"
                                    value={form.data.ip_address}
                                    onChange={(event) => form.setData('ip_address', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </FormField>

                            <FormField id="asset-status" label="Status" error={form.errors.status} required>
                                <BoxedSelect
                                    id="asset-status"
                                    value={form.data.status}
                                    onChange={(value) => form.setData('status', value)}
                                    options={statuses.map((status) => ({ value: status, label: status }))}
                                    invalid={Boolean(form.errors.status)}
                                />
                            </FormField>

                            <FormField id="asset-printed" label="Printed at" error={form.errors.printed_at}>
                                <input
                                    id="asset-printed"
                                    type="datetime-local"
                                    value={form.data.printed_at}
                                    onChange={(event) => form.setData('printed_at', event.target.value)}
                                    className={fieldInputClass}
                                />
                            </FormField>

                            <FormField id="asset-notes" label="Notes" error={form.errors.notes} className="sm:col-span-2 lg:col-span-3">
                                <textarea
                                    id="asset-notes"
                                    rows={2}
                                    value={form.data.notes}
                                    onChange={(event) => form.setData('notes', event.target.value)}
                                    className={textareaClass}
                                />
                            </FormField>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button type="button" variant="secondary" onClick={() => setFormOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {editing ? 'Save changes' : 'Create asset'}
                            </Button>
                        </div>
                    </form>
                </Modal>
            )}

            {detail && (
                <Modal title={`Asset ${detail.assetId}`} onClose={() => setDetail(null)} width="lg">
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <InfoItem label="Category" value={detail.category} />
                        <InfoItem label="Sub category" value={detail.subCategory} />
                        <InfoItem label="Plant" value={detail.plant} />
                        <InfoItem label="Department" value={detail.department} />
                        <InfoItem label="Asset ID" value={detail.assetId} />
                        <InfoItem label="Asset No" value={detail.assetNo} />
                        <InfoItem label="Rev date" value={detail.revDate ? formatDate(detail.revDate) : null} />
                        <InfoItem label="Location" value={detail.location} />
                        <InfoItem label="PIC" value={detail.pic} />
                        <InfoItem label="PIC name" value={detail.picName} />
                        <InfoItem label="MAC address" value={detail.macAddress} />
                        <InfoItem label="IP address" value={detail.ipAddress} />
                        <InfoItem label="Status" value={detail.status} />
                        <InfoItem label="Printed at" value={detail.printedAt ? formatDateTime(detail.printedAt) : null} />
                        <InfoItem label="Updated" value={detail.updatedAt ? formatDateTime(detail.updatedAt) : null} />
                        <InfoItem label="Notes" value={detail.notes} />
                    </div>

                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setDetail(null)}>
                            Close
                        </Button>
                        <Button
                            onClick={() => {
                                setDetail(null);
                                openEdit(detail);
                            }}
                        >
                            Edit asset
                        </Button>
                    </div>
                </Modal>
            )}

            {deleting && (
                <Modal title="Delete asset" onClose={() => setDeleting(null)}>
                    <p className="mt-2 text-sm text-slate-600">
                        Delete <strong className="text-brand-900">{deleting.assetId}</strong>? This cannot be
                        undone.
                    </p>

                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setDeleting(null)}>
                            Cancel
                        </Button>
                        <Button
                            variant="danger"
                            onClick={() =>
                                router.delete(`/settings/assets/${deleting.id}`, {
                                    preserveScroll: true,
                                    preserveState: true,
                                    onSuccess: () => setDeleting(null),
                                })
                            }
                        >
                            Delete asset
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}

function BoxedSelect(props: ComponentProps<typeof SelectField>) {
    // Halaman ini memakai select kotak (rounded-xl), bukan pill bawaan.
    return <SelectField {...props} buttonClassName="rounded-xl" />;
}

function FormField({
    id,
    label,
    error,
    required = false,
    className,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    required?: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={className}>
            <label htmlFor={id} className="text-sm font-medium text-brand-900">
                {label}
                {required && <RequiredMark />}
            </label>
            {children}
            {error && (
                <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}

function PlusIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-4">
            <path d="M12 5v14M5 12h14" />
        </svg>
    );
}

function DownloadIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-4">
            <path d="M12 3v12m0 0 4-4m-4 4-4-4" />
            <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
        </svg>
    );
}

function EyeIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
            <path d="M2.25 12S5.75 5.25 12 5.25 21.75 12 21.75 12 18.25 18.75 12 18.75 2.25 12 2.25 12Z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    );
}
