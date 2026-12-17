<?php

namespace App\Http\Requests\UserManagement;

use App\Models\User;
use App\Support\PasswordPolicy;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UserRequest extends FormRequest
{
    public function authorize(): bool
    {
        $user = $this->user();

        if (! $user) {
            return false;
        }

        // Update user hanya untuk superuser; tambah user juga untuk manager.
        if ($this->route('user') instanceof User) {
            return $user->isSuperuser();
        }

        return $user->isSuperuser() || $user->role === User::ROLE_MANAGER;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $user = $this->route('user');
        $userId = $user instanceof User ? $user->id : null;

        return [
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:50', 'regex:/^(?=.*[a-z0-9])[a-z0-9._-]+$/', Rule::unique('users', 'username')->ignore($userId)],
            'email' => ['nullable', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($userId)],
            'role' => ['required', 'string', Rule::in(User::ROLES)],
            'status' => ['required', 'string', Rule::in([User::STATUS_ACTIVE, User::STATUS_PENDING, User::STATUS_REJECTED])],
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'division_id' => [
                'nullable',
                'integer',
                Rule::exists('divisions', 'id')->where(
                    fn ($query) => $query->where('department_id', $this->input('department_id')),
                ),
            ],
            'password' => [$userId ? 'nullable' : 'required', 'string', PasswordPolicy::rule()],
            'grade' => ['nullable', 'string', Rule::in(User::GRADES)],
            'manage_ticket' => ['boolean'],
            'nik' => ['nullable', 'string', 'max:32', Rule::unique('users', 'nik')->ignore($userId)],
        ];
    }

    protected function prepareForValidation(): void
    {
        $nik = trim((string) $this->input('nik'));

        $this->merge([
            'username' => strtolower((string) $this->input('username')),
            'email' => $this->input('email') ? strtolower((string) $this->input('email')) : null,
            'department_id' => $this->input('department_id') ?: null,
            'division_id' => $this->input('division_id') ?: null,
            'password' => $this->input('password') ?: null,
            'nik' => $nik === '' ? null : $nik,
            'grade' => $this->input('role') === User::ROLE_OPERATOR && $this->input('grade')
                ? $this->input('grade')
                : null,
        ]);
    }
}
