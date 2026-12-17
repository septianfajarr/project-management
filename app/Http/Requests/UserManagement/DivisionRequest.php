<?php

namespace App\Http\Requests\UserManagement;

use App\Models\Division;
use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DivisionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Manager selalu memakai department-nya sendiri, apa pun input dari form.
     */
    protected function prepareForValidation(): void
    {
        $user = $this->user();

        if ($user && ! $user->isSuperuser() && $user->role === User::ROLE_MANAGER) {
            $this->merge(['department_id' => $user->department_id]);
        }
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $division = $this->route('division');
        $divisionId = $division instanceof Division ? $division->id : null;

        return [
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'name' => [
                'required',
                'string',
                'max:255',
                Rule::unique('divisions', 'name')
                    ->where(fn ($query) => $query->where('department_id', $this->input('department_id')))
                    ->ignore($divisionId),
            ],
        ];
    }
}
