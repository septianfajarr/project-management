<?php

namespace App\Http\Controllers;

use App\Models\AssetCategory;
use App\Models\AssetSubCategory;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AssetMasterController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Assets/Master', [
            'categories' => AssetCategory::query()
                ->withCount('subCategories')
                ->orderBy('name')
                ->get()
                ->map(fn (AssetCategory $category) => [
                    'id' => $category->id,
                    'name' => $category->name,
                    'subCategoriesCount' => $category->sub_categories_count,
                ]),
            'subCategories' => AssetSubCategory::query()
                ->with('category:id,name')
                ->orderBy('code')
                ->get()
                ->map(fn (AssetSubCategory $subCategory) => [
                    'id' => $subCategory->id,
                    'categoryId' => $subCategory->asset_category_id,
                    'category' => $subCategory->category?->name,
                    'code' => $subCategory->code,
                    'name' => $subCategory->name,
                ]),
        ]);
    }

    public function storeCategory(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:100', Rule::unique('asset_categories', 'name')],
        ]);

        AssetCategory::create($data);

        return back()->with('status', "Category {$data['name']} created.");
    }

    public function updateCategory(Request $request, AssetCategory $category): RedirectResponse
    {
        $data = $request->validate([
            'name' => [
                'required',
                'string',
                'max:100',
                Rule::unique('asset_categories', 'name')->ignore($category->id),
            ],
        ]);

        $category->update($data);

        return back()->with('status', "Category {$data['name']} updated.");
    }

    public function destroyCategory(Request $request, AssetCategory $category): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user && ($user->isSuperuser() || $user->role === User::ROLE_MANAGER), 403);

        if ($category->subCategories()->exists()) {
            return back()->withErrors([
                'category' => 'Delete the sub categories in this category first.',
            ]);
        }

        $name = $category->name;
        $category->delete();

        return back()->with('status', "Category {$name} deleted.");
    }

    public function storeSubCategory(Request $request): RedirectResponse
    {
        $data = $request->validate($this->subCategoryRules());

        AssetSubCategory::create($data);

        return back()->with('status', "Sub category {$data['code']} created.");
    }

    public function updateSubCategory(Request $request, AssetSubCategory $subCategory): RedirectResponse
    {
        $data = $request->validate($this->subCategoryRules($subCategory));

        $subCategory->update($data);

        return back()->with('status', "Sub category {$data['code']} updated.");
    }

    public function destroySubCategory(Request $request, AssetSubCategory $subCategory): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user && ($user->isSuperuser() || $user->role === User::ROLE_MANAGER), 403);

        $code = $subCategory->code;
        $subCategory->delete();

        return back()->with('status', "Sub category {$code} deleted.");
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    private function subCategoryRules(?AssetSubCategory $subCategory = null): array
    {
        return [
            'asset_category_id' => ['required', 'integer', 'exists:asset_categories,id'],
            'code' => [
                'required',
                'string',
                'max:50',
                Rule::unique('asset_sub_categories', 'code')->ignore($subCategory?->id),
            ],
            'name' => ['required', 'string', 'max:100'],
        ];
    }
}
