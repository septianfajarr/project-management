<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\User;

class ProjectPolicy
{
    public function viewAny(User $user): bool
    {
        return true;
    }

    public function view(User $user, Project $project): bool
    {
        if ($user->isSuperuser()) {
            return true;
        }

        if ($project->department_id === null) {
            return $project->creator_id === $user->id;
        }

        return $user->department_id === $project->department_id;
    }

    public function create(User $user): bool
    {
        return true;
    }

    public function update(User $user, Project $project): bool
    {
        if ($user->isSuperuser()) {
            return true;
        }

        if ($project->department_id === null) {
            return $project->creator_id === $user->id;
        }

        if ($project->department_id !== $user->department_id) {
            return false;
        }

        if (in_array($user->role, [User::ROLE_MANAGER, User::ROLE_STAFF], true)) {
            return true;
        }

        return $user->role === User::ROLE_OPERATOR && $project->creator_id === $user->id;
    }

    public function delete(User $user, Project $project): bool
    {
        if ($user->isSuperuser()) {
            return true;
        }

        return $project->department_id !== null
            && $user->role === User::ROLE_MANAGER
            && $project->department_id === $user->department_id;
    }
}
