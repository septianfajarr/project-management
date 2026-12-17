<?php

namespace App\Http\Controllers\UserManagement;

use App\Http\Controllers\Controller;
use App\Http\Requests\UserManagement\ApproveRegistrationRequest;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class RegistrationApprovalController extends Controller
{
    public function index(): Response
    {
        $pendingUsers = User::query()
            ->where('status', User::STATUS_PENDING)
            ->orderBy('created_at')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
                'requestedAt' => $user->created_at?->toIso8601String(),
            ]);

        return Inertia::render('UserManagement/Registrations', [
            'pendingUsers' => $pendingUsers,
            'roles' => User::ROLES,
        ]);
    }

    public function approve(ApproveRegistrationRequest $request, User $user): RedirectResponse
    {
        $this->ensurePending($user);

        $user->forceFill([
            'role' => $request->validated('role'),
            'status' => User::STATUS_ACTIVE,
            'reviewed_at' => now(),
            'reviewed_by' => $request->user()->id,
        ])->save();

        ActivityLog::record('registration.approved', "Approved registration for {$user->username} as {$user->role}.", $user, [
            'role' => $user->role,
        ]);

        return back()->with('status', "{$user->name}'s account has been approved.");
    }

    public function reject(Request $request, User $user): RedirectResponse
    {
        $this->ensurePending($user);

        $user->forceFill([
            'status' => User::STATUS_REJECTED,
            'reviewed_at' => now(),
            'reviewed_by' => $request->user()->id,
        ])->save();

        ActivityLog::record('registration.rejected', "Rejected registration for {$user->username}.", $user);

        return back()->with('status', "{$user->name}'s registration request has been rejected.");
    }

    private function ensurePending(User $user): void
    {
        abort_unless($user->status === User::STATUS_PENDING, 409, 'This registration request has already been reviewed.');
    }
}
