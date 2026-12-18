import { Head, router, useForm, usePage } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import AppLayout from '../../layouts/AppLayout';
import Modal from '../../components/Modal';
import Button from '../../components/ui/Button';
import IconButton from '../../components/ui/IconButton';
import SelectField from '../../components/ui/SelectField';
import PageHeader from '../../components/ui/PageHeader';
import { EditIcon, TrashIcon } from '../../components/ui/icons';
import { fieldInputClass } from '../../lib/styles';

type CategoryRow = {
    id: number;
    name: string;
    subCategoriesCount: number;
};

type SubCategoryRow = {
    id: number;
    categoryId: number;
    category: string | null;
    code: string;
    name: string;
};

type Props = {
    categories: CategoryRow[];
    subCategories: SubCategoryRow[];
};

type DeleteTarget = {
    type: 'category' | 'sub';
    id: number;
    label: string;
};

type PageErrors = {
    errors?: Record<string, string>;
};

export default function Master({ categories, subCategories }: Props) {
    const pageErrors = usePage<PageErrors>().props.errors ?? {};

    const [categoryFormOpen, setCategoryFormOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<CategoryRow | null>(null);
    const [editingSub, setEditingSub] = useState<SubCategoryRow | null>(null);
    const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

    const categoryForm = useForm({ name: '' });
    const subForm = useForm({
        asset_category_id: '',
        code: '',
        name: '',
    });

    const openCategoryCreate = () => {
        setEditingCategory(null);
        categoryForm.setData('name', '');
        categoryForm.clearErrors();
        setCategoryFormOpen(true);
    };

    const openCategoryEdit = (category: CategoryRow) => {
        setEditingCategory(category);
        categoryForm.setData('name', category.name);
        categoryForm.clearErrors();
        setCategoryFormOpen(true);
    };

    const submitCategory = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setCategoryFormOpen(false);
                setEditingCategory(null);
                categoryForm.reset();
            },
        };

        if (editingCategory) {
            categoryForm.patch(`/settings/master-assets/categories/${editingCategory.id}`, options);
        } else {
            categoryForm.post('/settings/master-assets/categories', options);
        }
    };

    const openSubEdit = (subCategory: SubCategoryRow) => {
        setEditingSub(subCategory);
        subForm.setData({
            asset_category_id: String(subCategory.categoryId),
            code: subCategory.code,
            name: subCategory.name,
        });
        subForm.clearErrors();
    };

    const cancelSubEdit = () => {
        setEditingSub(null);
        subForm.reset();
        subForm.clearErrors();
    };

    const submitSub = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setEditingSub(null);
                subForm.reset();
            },
        };

        if (editingSub) {
            subForm.patch(`/settings/master-assets/sub-categories/${editingSub.id}`, options);
        } else {
            subForm.post('/settings/master-assets/sub-categories', options);
        }
    };

    const confirmDelete = () => {
        if (!deleting) {
            return;
        }

        const url =
            deleting.type === 'category'
                ? `/settings/master-assets/categories/${deleting.id}`
                : `/settings/master-assets/sub-categories/${deleting.id}`;

        router.delete(url, {
            preserveScroll: true,
            onFinish: () => setDeleting(null),
        });
    };

    return (
        <>
            <Head title="Master asset" />

            <AppLayout contentClassName="no-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-6 2xl:p-8">
                <section className="flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5">
                    <div className="p-4 pb-3">
                    <PageHeader
                        title="Master asset"
                        description="Category and sub category reference data for the asset inventory."
                    />
                    </div>

                    <div className="border-t border-slate-200">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                            <div>
                                <h2 className="text-sm font-semibold text-brand-900">Data category</h2>
                                <p className="text-xs text-slate-500">
                                    {categories.length} categor{categories.length === 1 ? 'y' : 'ies'}
                                </p>
                            </div>
                            <Button size="sm" onClick={openCategoryCreate}>
                                Add category
                            </Button>
                        </div>

                        {categoryFormOpen && (
                            <form onSubmit={submitCategory} className="border-t border-slate-200 px-4 py-3">
                                <div className="flex flex-wrap items-end gap-2">
                                    <div className="min-w-0 flex-1">
                                        <label htmlFor="category-name" className="text-sm font-medium text-brand-900">
                                            Category name
                                        </label>
                                        <input
                                            id="category-name"
                                            value={categoryForm.data.name}
                                            onChange={(event) => categoryForm.setData('name', event.target.value)}
                                            className={fieldInputClass}
                                            placeholder="e.g. Computer"
                                            required
                                        />
                                    </div>
                                    <Button type="submit" disabled={categoryForm.processing}>
                                        {editingCategory ? 'Save' : 'Add'}
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        onClick={() => {
                                            setCategoryFormOpen(false);
                                            setEditingCategory(null);
                                            categoryForm.reset();
                                        }}
                                    >
                                        Cancel
                                    </Button>
                                </div>
                                {categoryForm.errors.name && (
                                    <p role="alert" className="mt-1.5 text-sm text-red-600">
                                        {categoryForm.errors.name}
                                    </p>
                                )}
                            </form>
                        )}

                        {pageErrors.category && (
                            <p role="alert" className="border-t border-slate-200 px-4 py-3 text-sm text-red-600">
                                {pageErrors.category}
                            </p>
                        )}

                        <div className="overflow-x-auto border-t border-slate-200">
                            <table className="w-full border-collapse text-left text-sm">
                                <thead className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900">
                                    <tr>
                                        <th scope="col" className="px-4 py-2 font-semibold">Category</th>
                                        <th scope="col" className="px-4 py-2 font-semibold">Sub categories</th>
                                        <th scope="col" className="px-4 py-2 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {categories.map((category) => (
                                        <tr key={category.id} className="hover:bg-slate-50/60">
                                            <td className="px-4 py-2 font-medium text-brand-900">{category.name}</td>
                                            <td className="px-4 py-2 text-slate-600">{category.subCategoriesCount}</td>
                                            <td className="px-4 py-2">
                                                <div className="flex justify-end gap-1">
                                                    <IconButton
                                                        label={`Edit category ${category.name}`}
                                                        tone="ghost"
                                                        className="relative size-9 after:absolute after:-inset-1 after:content-['']"
                                                        onClick={() => openCategoryEdit(category)}
                                                    >
                                                        <EditIcon className="size-3.5" />
                                                    </IconButton>
                                                    <IconButton
                                                        label={`Delete category ${category.name}`}
                                                        tone="ghost"
                                                        className="relative size-9 text-red-600 after:absolute after:-inset-1 after:content-[''] hover:bg-red-50 hover:text-red-700"
                                                        onClick={() =>
                                                            setDeleting({
                                                                type: 'category',
                                                                id: category.id,
                                                                label: category.name,
                                                            })
                                                        }
                                                    >
                                                        <TrashIcon className="size-3.5" />
                                                    </IconButton>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}

                                    {categories.length === 0 && (
                                        <tr>
                                            <td colSpan={3} className="px-4 py-10 text-center text-slate-500">
                                                No categories yet.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <div className="border-t border-slate-200">
                        <div className="px-4 py-3">
                            <h2 className="text-sm font-semibold text-brand-900">Data sub category</h2>
                            <p className="text-xs text-slate-500">
                                {subCategories.length} sub categor{subCategories.length === 1 ? 'y' : 'ies'}
                            </p>
                        </div>

                        <form onSubmit={submitSub} className="border-t border-slate-200 px-4 py-3">
                            <div className="grid gap-3 md:grid-cols-3">
                                <div>
                                    <label htmlFor="sub-category-category" className="text-sm font-medium text-brand-900">
                                        Category name
                                    </label>
                                    <SelectField
                                        id="sub-category-category"
                                        value={subForm.data.asset_category_id}
                                        onChange={(value) => subForm.setData('asset_category_id', value)}
                                        options={[
                                            { value: '', label: 'Select category' },
                                            ...categories.map((category) => ({
                                                value: String(category.id),
                                                label: category.name,
                                            })),
                                        ]}
                                        invalid={Boolean(subForm.errors.asset_category_id)}
                                        buttonClassName="rounded-xl"
                                        className="mt-1.5"
                                    />
                                    {subForm.errors.asset_category_id && (
                                        <p role="alert" className="mt-1.5 text-sm text-red-600">
                                            {subForm.errors.asset_category_id}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="sub-category-code" className="text-sm font-medium text-brand-900">
                                        Sub category ID
                                    </label>
                                    <input
                                        id="sub-category-code"
                                        value={subForm.data.code}
                                        onChange={(event) => subForm.setData('code', event.target.value)}
                                        className={fieldInputClass}
                                        placeholder="e.g. ADD"
                                        required
                                    />
                                    {subForm.errors.code && (
                                        <p role="alert" className="mt-1.5 text-sm text-red-600">
                                            {subForm.errors.code}
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="sub-category-name" className="text-sm font-medium text-brand-900">
                                        Sub category name
                                    </label>
                                    <input
                                        id="sub-category-name"
                                        value={subForm.data.name}
                                        onChange={(event) => subForm.setData('name', event.target.value)}
                                        className={fieldInputClass}
                                        placeholder="e.g. Adaptor"
                                        required
                                    />
                                    {subForm.errors.name && (
                                        <p role="alert" className="mt-1.5 text-sm text-red-600">
                                            {subForm.errors.name}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="mt-3 flex justify-end gap-2">
                                {editingSub && (
                                    <Button variant="secondary" onClick={cancelSubEdit}>
                                        Cancel
                                    </Button>
                                )}
                                <Button type="submit" disabled={subForm.processing}>
                                    {editingSub ? 'Save changes' : 'Add sub category'}
                                </Button>
                            </div>
                        </form>

                        <div className="overflow-x-auto border-t border-slate-200">
                            <table className="w-full border-collapse text-left text-sm">
                                <thead className="bg-brand-100 text-xs uppercase tracking-wide text-brand-900">
                                    <tr>
                                        <th scope="col" className="px-4 py-2 font-semibold">Sub category ID</th>
                                        <th scope="col" className="px-4 py-2 font-semibold">Name</th>
                                        <th scope="col" className="px-4 py-2 font-semibold">Category</th>
                                        <th scope="col" className="px-4 py-2 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {subCategories.map((subCategory) => (
                                        <tr key={subCategory.id} className="hover:bg-slate-50/60">
                                            <td className="px-4 py-2 font-mono text-xs font-semibold text-brand-900">
                                                {subCategory.code}
                                            </td>
                                            <td className="px-4 py-2 text-slate-600">{subCategory.name}</td>
                                            <td className="px-4 py-2 text-slate-600">{subCategory.category ?? '–'}</td>
                                            <td className="px-4 py-2">
                                                <div className="flex justify-end gap-1">
                                                    <IconButton
                                                        label={`Edit sub category ${subCategory.code}`}
                                                        tone="ghost"
                                                        className="relative size-9 after:absolute after:-inset-1 after:content-['']"
                                                        onClick={() => openSubEdit(subCategory)}
                                                    >
                                                        <EditIcon className="size-3.5" />
                                                    </IconButton>
                                                    <IconButton
                                                        label={`Delete sub category ${subCategory.code}`}
                                                        tone="ghost"
                                                        className="relative size-9 text-red-600 after:absolute after:-inset-1 after:content-[''] hover:bg-red-50 hover:text-red-700"
                                                        onClick={() =>
                                                            setDeleting({
                                                                type: 'sub',
                                                                id: subCategory.id,
                                                                label: subCategory.code,
                                                            })
                                                        }
                                                    >
                                                        <TrashIcon className="size-3.5" />
                                                    </IconButton>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}

                                    {subCategories.length === 0 && (
                                        <tr>
                                            <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                                                No sub categories yet.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </section>
            </AppLayout>

            {deleting && (
                <Modal
                    title={`Delete ${deleting.type === 'category' ? 'category' : 'sub category'}`}
                    onClose={() => setDeleting(null)}
                >
                    <p className="mt-2 text-sm text-slate-600">
                        Delete <strong className="text-brand-900">{deleting.label}</strong>? This cannot be
                        undone.
                    </p>

                    <div className="mt-5 flex justify-end gap-2">
                        <Button variant="secondary" onClick={() => setDeleting(null)}>
                            Cancel
                        </Button>
                        <Button variant="danger" onClick={confirmDelete}>
                            Delete
                        </Button>
                    </div>
                </Modal>
            )}
        </>
    );
}
