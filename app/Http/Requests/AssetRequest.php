<?php

namespace App\Http\Requests;

use App\Models\Asset;
use App\Models\AssetCategory;
use App\Models\AssetSubCategory;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AssetRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        return $user !== null
            && ($user->isSuperuser() || $user->hasFeature(\App\Support\Features::ASSETS));
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $asset = $this->route('asset');
        $assetId = $asset instanceof Asset ? $asset->id : null;

        return [
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'category' => ['required', 'string', 'max:100', Rule::exists('asset_categories', 'name')],
            'sub_category' => ['nullable', 'string', 'max:100', Rule::exists('asset_sub_categories', 'name')],
            'plant' => ['nullable', 'string', 'max:100'],
            'asset_id' => [
                'required',
                'string',
                'max:100',
                Rule::unique('assets', 'asset_id')->ignore($assetId),
            ],
            'asset_no' => ['nullable', 'string', 'max:100'],
            'rev_date' => ['nullable', 'date'],
            'location' => ['nullable', 'string', 'max:255'],
            'pic' => ['nullable', 'string', 'max:150'],
            'pic_name' => ['nullable', 'string', 'max:150'],
            'mac_address' => ['nullable', 'string', 'max:64'],
            'ip_address' => ['nullable', 'string', 'max:64'],
            'status' => ['required', 'string', Rule::in(Asset::STATUSES)],
            'printed_at' => ['nullable', 'date'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'department_id' => $this->input('department_id') ?: null,
            'rev_date' => $this->input('rev_date') ?: null,
            'printed_at' => $this->input('printed_at') ?: null,
        ]);
    }

    /**
     * Sub category harus milik category yang dipilih.
     *
     * @return array<int, callable>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $category = AssetCategory::query()->where('name', $this->input('category'))->first();
                $subName = $this->input('sub_category');

                if (! $category || ! $subName) {
                    return;
                }

                $exists = AssetSubCategory::query()->where('name', $subName)->exists();
                $belongs = AssetSubCategory::query()
                    ->where('name', $subName)
                    ->where('asset_category_id', $category->id)
                    ->exists();

                if ($exists && ! $belongs) {
                    $validator->errors()->add(
                        'sub_category',
                        'The sub category does not belong to the selected category.',
                    );
                }
            },
        ];
    }
}
