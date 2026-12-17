<?php

namespace App\Http\Requests;

use App\Models\Asset;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AssetRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isSuperuser() === true;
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
            'category' => ['required', 'string', 'max:100'],
            'sub_category' => ['nullable', 'string', 'max:100'],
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
}
