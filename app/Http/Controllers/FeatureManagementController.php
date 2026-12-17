<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Department;
use App\Models\User;
use App\Support\Features;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class FeatureManagementController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()->isSuperuser(), 403);

        $users = User::query()
            ->with('department:id,name')
            ->orderBy('name')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'role' => $user->role,
                'department' => $user->department?->name,
                'status' => $user->status,
                'nik' => $user->nik,
                'email' => $user->email,
                'phone' => $user->phone,
                'grade' => $user->grade,
                'features' => $user->featureKeys(),
                'isSuperuser' => $user->isSuperuser(),
            ]);

        return Inertia::render('Settings/Features', [
            'users' => $users,
            'features' => collect(Features::all())
                ->map(fn (string $label, string $key) => ['key' => $key, 'label' => $label])
                ->values(),
            'groups' => Features::grouped(),
            'departments' => Department::query()->orderBy('name')->get(['id', 'name']),
            'roles' => User::query()
                ->whereNotNull('role')
                ->distinct()
                ->orderBy('role')
                ->pluck('role'),
        ]);
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        abort_unless($request->user()->isSuperuser(), 403);
        abort_if($user->isSuperuser(), 422, 'The superuser always has every feature.');

        $data = $request->validate([
            'features' => ['present', 'array'],
            'features.*' => ['string', Rule::in(array_keys(Features::all()))],
        ]);

        $features = array_values(array_unique($data['features']));
        $user->update(['features' => $features]);

        ActivityLog::record('user.features_updated', "Updated features for {$user->username}.", $user, [
            'features' => $features,
        ]);

        return back()->with('status', "Features for {$user->username} updated.");
    }
}
