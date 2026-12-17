<?php

namespace App\Http\Controllers\UserManagement;

use App\Http\Controllers\Controller;
use App\Http\Requests\UserManagement\DepartmentRequest;
use App\Http\Requests\UserManagement\DivisionRequest;
use App\Http\Requests\UserManagement\UserRequest;
use App\Models\ActivityLog;
use App\Models\Department;
use App\Models\Division;
use App\Models\User;
use App\Support\PasswordPolicy;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class UserManagementController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = $request->user();
        $isSuperuser = $actor->isSuperuser();
        $isManager = $actor->role === User::ROLE_MANAGER;

        abort_unless($isSuperuser || $isManager, 403);

        // Manager hanya melihat data department-nya sendiri.
        $scopeDepartment = ! $isSuperuser;
        $departmentId = $actor->department_id;

        $scope = function ($query) use ($scopeDepartment, $departmentId): void {
            if (! $scopeDepartment) {
                return;
            }

            if ($departmentId === null) {
                $query->whereRaw('1 = 0');

                return;
            }

            $query->where('department_id', $departmentId);
        };

        $usersQuery = User::query();
        $scope($usersQuery);

        $users = $usersQuery
            ->with(['department:id,name', 'division:id,department_id,name'])
            ->orderBy('name')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
                'role' => $user->role,
                'status' => $user->status,
                'departmentId' => $user->department_id,
                'department' => $user->department?->name,
                'divisionId' => $user->division_id,
                'division' => $user->division?->name,
                'grade' => $user->grade,
                'nik' => $user->nik,
                'manageTicket' => (bool) $user->manage_ticket,
                'createdAt' => $user->created_at?->toIso8601String(),
            ]);

        $departments = Department::query()
            ->when($scopeDepartment, fn ($query) => $departmentId === null
                ? $query->whereRaw('1 = 0')
                : $query->whereKey($departmentId))
            ->with('divisions:id,department_id,name')
            ->withCount(['users', 'divisions'])
            ->orderBy('name')
            ->get()
            ->map(fn (Department $department) => [
                'id' => $department->id,
                'name' => $department->name,
                'usersCount' => $department->users_count,
                'divisionsCount' => $department->divisions_count,
                'divisions' => $department->divisions
                    ->map(fn (Division $division) => ['id' => $division->id, 'name' => $division->name])
                    ->values(),
            ]);

        $divisionsQuery = Division::query();
        $scope($divisionsQuery);

        $divisions = $divisionsQuery
            ->with('department:id,name')
            ->withCount('users')
            ->orderBy('name')
            ->get()
            ->map(fn (Division $division) => [
                'id' => $division->id,
                'name' => $division->name,
                'departmentId' => $division->department_id,
                'department' => $division->department?->name,
                'usersCount' => $division->users_count,
            ]);

        $activityLogs = $isSuperuser
            ? ActivityLog::query()
                ->with('actor:id,name')
                ->whereNull('archived_at')
                ->latest()
                ->limit(100)
                ->get()
                ->map(fn (ActivityLog $log) => [
                    'id' => $log->id,
                    'actor' => $log->actor?->name ?? 'System',
                    'action' => $log->action,
                    'description' => $log->description,
                    'createdAt' => $log->created_at?->toIso8601String(),
                ])
            : collect();

        return Inertia::render('UserManagement/Index', [
            'pageTitle' => $isSuperuser ? 'User control' : 'Department',
            'backHref' => $isSuperuser ? '/settings' : null,
            'users' => $users,
            'departments' => $departments,
            'divisions' => $divisions,
            'activityLogs' => $activityLogs,
            'roles' => User::ROLES,
            'creatableRoles' => $isSuperuser
                ? User::ROLES
                : array_values(array_intersect(User::ROLES, [User::ROLE_STAFF, User::ROLE_OPERATOR])),
            'statuses' => [User::STATUS_ACTIVE, User::STATUS_PENDING, User::STATUS_REJECTED],
            'grades' => User::GRADES,
            'can' => [
                'manageUsers' => $isSuperuser,
                'createUsers' => $isSuperuser || $isManager,
                'manageDepartments' => $isSuperuser,
                'manageDivisions' => $isSuperuser || $isManager,
                'viewActivity' => $isSuperuser,
                'approveRegistrations' => $isSuperuser,
            ],
        ]);
    }

    public function storeUser(UserRequest $request): RedirectResponse
    {
        $actor = $request->user();

        abort_unless($actor->isSuperuser() || $actor->role === User::ROLE_MANAGER, 403);

        $data = $request->validated();

        if (! $actor->isSuperuser()) {
            // Manager hanya membuat user di department-nya sendiri.
            abort_unless($actor->department_id !== null, 403, 'Manager has no department.');

            $data['department_id'] = $actor->department_id;
            $data['role'] = in_array($data['role'], [User::ROLE_STAFF, User::ROLE_OPERATOR], true)
                ? $data['role']
                : User::ROLE_STAFF;
            $data['manage_ticket'] = false;

            if (! empty($data['division_id'])) {
                abort_unless(
                    Division::query()
                        ->whereKey($data['division_id'])
                        ->where('department_id', $actor->department_id)
                        ->exists(),
                    422,
                    'Division must belong to your department.',
                );
            }
        }

        $user = User::create($data);

        ActivityLog::record('user.created', "Created user {$user->username}.", $user, [
            'role' => $user->role,
            'department_id' => $user->department_id,
            'division_id' => $user->division_id,
        ]);

        return back()->with('status', "User {$user->name} was created.");
    }

    public function updateUser(UserRequest $request, User $user): RedirectResponse
    {
        $data = $request->validated();

        if (empty($data['password'])) {
            unset($data['password']);
        }

        $before = $user->only(['role', 'status', 'department_id', 'division_id', 'grade']);
        $user->update($data);

        ActivityLog::record('user.updated', "Updated user {$user->username}.", $user, [
            'before' => $before,
            'after' => $user->only(['role', 'status', 'department_id', 'division_id', 'grade']),
        ]);

        return back()->with('status', "User {$user->name} was updated.");
    }

    public function resetUserPassword(Request $request, User $user): RedirectResponse
    {
        $data = $request->validate([
            'password' => ['required', 'string', PasswordPolicy::rule()],
        ]);

        $user->forceFill([
            'password' => $data['password'],
            'must_change_password' => true,
            'remember_token' => null,
        ])->save();

        ActivityLog::record('user.password_reset', "Reset password for {$user->username}.", $user);

        return back()->with('status', "Password for {$user->name} was reset.");
    }

    public function destroyUser(Request $request, User $user): RedirectResponse
    {
        abort_if($user->is($request->user()), 422, 'You cannot delete your own account.');

        $username = $user->username;
        $user->delete();

        ActivityLog::record('user.deleted', "Deleted user {$username}.", $user);

        return back()->with('status', "User {$username} was deleted.");
    }

    public function bulkDestroyUsers(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'exists:users,id'],
        ]);

        $ids = collect($data['ids'])->reject(fn (int $id) => $id === $request->user()->id);

        $deleted = User::whereKey($ids)->delete();

        ActivityLog::record('users.bulk_deleted', "Deleted {$deleted} user(s).", null, [
            'ids' => $ids->values()->all(),
        ]);

        return back()->with('status', "{$deleted} user(s) were deleted.");
    }

    public function storeDepartment(DepartmentRequest $request): RedirectResponse
    {
        $department = Department::create($request->validated());

        ActivityLog::record('department.created', "Created department {$department->name}.", $department);

        return back()->with('status', "Department {$department->name} was created.");
    }

    public function updateDepartment(DepartmentRequest $request, Department $department): RedirectResponse
    {
        $previousName = $department->name;
        $department->update($request->validated());

        ActivityLog::record('department.updated', "Updated department {$department->name}.", $department, [
            'before' => $previousName,
        ]);

        return back()->with('status', "Department {$department->name} was updated.");
    }

    public function destroyDepartment(Department $department): RedirectResponse
    {
        $name = $department->name;
        $department->delete();

        ActivityLog::record('department.deleted', "Deleted department {$name}.", $department);

        return back()->with('status', "Department {$name} was deleted.");
    }

    public function storeDivision(DivisionRequest $request): RedirectResponse
    {
        $this->authorizeDivisionManagement($request->user());

        $division = Division::create($request->validated());

        ActivityLog::record('division.created', "Created division {$division->name}.", $division, [
            'department_id' => $division->department_id,
        ]);

        return back()->with('status', "Division {$division->name} was created.");
    }

    public function updateDivision(DivisionRequest $request, Division $division): RedirectResponse
    {
        $this->authorizeDivisionManagement($request->user());
        $this->ensureDivisionInScope($request->user(), $division);

        $previousName = $division->name;
        $division->update($request->validated());

        ActivityLog::record('division.updated', "Updated division {$division->name}.", $division, [
            'before' => $previousName,
        ]);

        return back()->with('status', "Division {$division->name} was updated.");
    }

    public function destroyDivision(Request $request, Division $division): RedirectResponse
    {
        $this->authorizeDivisionManagement($request->user());
        $this->ensureDivisionInScope($request->user(), $division);

        $name = $division->name;
        $division->delete();

        ActivityLog::record('division.deleted', "Deleted division {$name}.", $division);

        return back()->with('status', "Division {$name} was deleted.");
    }

    /**
     * Superuser dan manager boleh mengelola divisi.
     */
    private function authorizeDivisionManagement(User $user): void
    {
        abort_unless($user->isSuperuser() || $user->role === User::ROLE_MANAGER, 403);
    }

    /**
     * Manager hanya boleh mengubah divisi di department-nya sendiri.
     */
    private function ensureDivisionInScope(User $user, Division $division): void
    {
        if (! $user->isSuperuser()) {
            abort_unless(
                $division->department_id === $user->department_id,
                403,
                'You can only manage divisions in your own department.',
            );
        }
    }
}
