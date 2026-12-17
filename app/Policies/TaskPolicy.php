<?php

namespace App\Policies;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;

class TaskPolicy
{
    public function create(User $user, Project $project): bool
    {
        if ($user->isSuperuser()) {
            return true;
        }

        if (! $this->sameDepartment($user, $project)) {
            return false;
        }

        return match ($user->role) {
            User::ROLE_MANAGER, User::ROLE_STAFF => true,
            User::ROLE_OPERATOR => $project->creator_id === $user->id,
            default => false,
        };
    }

    public function update(User $user, Task $task): bool
    {
        if ($user->isSuperuser()) {
            return true;
        }

        if (! $this->sameDepartment($user, $task->project)) {
            return false;
        }

        return match ($user->role) {
            User::ROLE_MANAGER => true,
            User::ROLE_STAFF => $task->assignee_id === null || $task->assignee_id === $user->id,
            User::ROLE_OPERATOR => $task->assignee_id === $user->id
                || ($task->assignee_id === null && $task->creator_id === $user->id),
            default => false,
        };
    }

    public function delete(User $user, Task $task): bool
    {
        return $user->isSuperuser()
            || ($user->role === User::ROLE_MANAGER && $this->sameDepartment($user, $task->project));
    }

    public function assign(User $user, Task $task): bool
    {
        if ($user->isSuperuser()) {
            return true;
        }

        if (! $this->sameDepartment($user, $task->project)) {
            return false;
        }

        return in_array($user->role, [User::ROLE_MANAGER, User::ROLE_STAFF], true);
    }

    public function updateStatus(User $user, Task $task): bool
    {
        return $this->update($user, $task);
    }

    private function sameDepartment(User $user, Project $project): bool
    {
        if ($user->isSuperuser()) {
            return true;
        }

        if ($project->department_id === null) {
            return $project->creator_id === $user->id;
        }

        return $user->department_id === $project->department_id;
    }
}
