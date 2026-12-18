import { Head, router, useForm } from '@inertiajs/react';
import { Download, Eye, Plus } from 'lucide-react';
import { type ComponentProps, type FormEvent, type ReactNode, useMemo, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import PageHeader from '../../components/ui/PageHeader';
import Modal from '../../components/Modal';
import RequiredMark from '../../components/RequiredMark';
import Badge from '../../components/ui/Badge';
import Button, { buttonVariants } from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import InfoItem from '../../components/ui/InfoItem';
import SelectField from '../../components/ui/SelectField';
import TableFilter from '../../components/ui/TableFilter';
import { EditIcon, TrashIcon } from '../../components/ui/icons';
import { formatDate, formatDateTime } from '../../lib/dates';
import { fieldInputClass, inputBase, textareaClass } from '../../lib/styles';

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
    categories: Array<{
        id: number;
        name: string;
        subCategories: Array<{ id: number; code: string; name: string }>;
    }>;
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

            <AppLayout contentClassName="no-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8 xl:overflow-hidden">
                <section className="flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5 xl:h-full">
                    <div className="p-4 pb-3">
                    <PageHeader
                        title="Data asset"
                        description="IT asset inventory"
                        backHref="/settings"
                        toolbar={
                            <>
                                <label htmlFor="asset-search" className="sr-only">
                                    Search assets
                                </label>
                                <input
                                    id="asset-search"
                                    type="search"
                                    value={query}
                                    onChange={(event) => setQuery(event.target.value)}
                                    placeholder="Search asset ID, PIC, IP, MAC, location"
                                    className={`${inputBase} w-full sm:w-72`}
                                />

                                <p className="text-xs text-slate-500">
                                    {filteredAssets.length} asset{filteredAssets.length === 1 ? '' : 's'}
                                </p>

                                <div className="ml-auto flex flex-wrap items-center gap-2">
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
                            </>
                        }
                    />
                    </div>

                        <div
                            role="region"
                            aria-label="Asset inventory"
                            tabIndex={0}
                            className="no-scrollbar min-h-0 flex-1 overflow-auto border-t border-slate-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                        >
                            <table className="w-full min-w-[64rem] border-collapse text-left text-sm">
                                <thead className="sticky top-0 z-20 bg-slate-100 text-xs uppercase tracking-wide text-slate-700">
                                    <tr className="border-b border-slate-200">
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">No</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">
                                            <span className="inline-flex items-center">
                                                Category
                                                <TableFilter
                                                    label="Category"
                                                    value={filters.category}
                                                    onChange={(value) => setFilter('category', value)}
                                                    options={[
                                                        { value: '', label: 'All categories' },
                                                        ...categories.map((category) => ({
                                                            value: category.name,
                                                            label: category.name,
                                                        })),
                                                    ]}
                                                />
                                            </span>
                                        </th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">Asset ID</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">Location</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">PIC</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">PIC name</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">MAC address</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">IP address</th>
                                        <th scope="col" className="whitespace-nowrap px-3 py-1.5 font-semibold">
                                            <span className="inline-flex items-center">
                                                Status
                                                <TableFilter
                                                    label="Status"
                                                    value={filters.status}
                                                    onChange={(value) => setFilter('status', value)}
                                                    options={[
                                                        { value: '', label: 'All statuses' },
                                                        ...statuses.map((status) => ({
                                                            value: status,
                                                            label: status,
                                                        })),
                                                    ]}
                                                />
                                            </span>
                                        </th>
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
                                <BoxedSelect
                                    id="asset-category"
                                    value={form.data.category}
                                    onChange={(value) => form.setData({ ...form.data, category: value, sub_category: '' })}
                                    options={[
                                        { value: '', label: 'Select category' },
                                        ...categories.map((category) => ({
                                            value: category.name,
                                            label: category.name,
                                        })),
                                    ]}
                                    invalid={Boolean(form.errors.category)}
                                    className="mt-1.5"
                                />
                                {categories.length === 0 && (
                                    <p className="mt-1.5 text-xs text-slate-500">
                                        Add categories in Master asset first.
                                    </p>
                                )}
                            </FormField>

                            <FormField id="asset-sub-category" label="Sub category" error={form.errors.sub_category}>
                                <BoxedSelect
                                    id="asset-sub-category"
                                    value={form.data.sub_category}
                                    onChange={(value) => form.setData('sub_category', value)}
                                    options={[
                                        { value: '', label: 'No sub category' },
                                        ...(categories.find((category) => category.name === form.data.category)?.subCategories ?? []).map(
                                            (subCategory) => ({
                                                value: subCategory.name,
                                                label: `${subCategory.code} · ${subCategory.name}`,
                                            }),
                                        ),
                                    ]}
                                    invalid={Boolean(form.errors.sub_category)}
                                    className="mt-1.5"
                                    disabled={form.data.category === ''}
                                />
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
                                    className="mt-1.5"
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
                                    className="mt-1.5"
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
    return <Plus aria-hidden="true" className="size-4" />;
}

function DownloadIcon() {
    return <Download aria-hidden="true" className="size-4" />;
}

function EyeIcon() {
    return <Eye aria-hidden="true" className="size-3.5" />;
}
