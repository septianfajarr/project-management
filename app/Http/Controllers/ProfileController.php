<?php

namespace App\Http\Controllers;

use App\Http\Requests\ProfileUpdateRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    public function edit(Request $request): Response
    {
        $user = $request->user()->load(['department:id,name', 'division:id,name']);

        return Inertia::render('Profile/Edit', [
            'canManageUsers' => $request->user()->isSuperuser(),
            'profile' => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
                'phone' => $user->phone,
                'site' => $user->site,
                'nik' => $user->nik,
                'avatar' => $user->avatarUrl(),
                'role' => $user->role,
                'status' => $user->status,
                'department' => $user->department?->name,
                'division' => $user->division?->name,
                'grade' => $user->grade,
                'position' => $user->position,
                'employeeStatus' => $user->employee_status,
                'joinedAt' => $user->joined_at?->toDateString(),
                'leaderNik' => $user->leader_nik,
                'createdAt' => $user->created_at?->toIso8601String(),
            ],
        ]);
    }

    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        abort_unless($request->user()->isSuperuser(), 403);

        $request->user()->update($request->validated());

        return back()->with('status', 'Profile updated.');
    }

    public function updateAvatar(Request $request): RedirectResponse
    {
        abort_unless($request->user()->isSuperuser(), 403);

        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $path = $request->file('avatar')->store('avatars', 'public');

        $user->update(['avatar_path' => $path]);

        return back()->with('status', 'Profile photo updated.');
    }

    public function destroyAvatar(Request $request): RedirectResponse
    {
        abort_unless($request->user()->isSuperuser(), 403);

        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
            $user->update(['avatar_path' => null]);
        }

        return back()->with('status', 'Profile photo removed.');
    }
}
