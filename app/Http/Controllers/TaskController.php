<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkActivity;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class TaskController extends Controller
{
    public function store(Request $request, Project $project): RedirectResponse
    {
        $this->authorize('create', [Task::class, $project]);

        return DB::transaction(function () use ($request, $project): RedirectResponse {
            $data = $request->validate([
                'title' => ['required', 'string', 'max:255'],
                'description' => ['nullable', 'string', 'max:5000'],
                'due_date' => ['nullable', 'date'],
                'assignee_id' => ['nullable', 'integer', 'exists:users,id'],
            ]);

            $task = $project->tasks()->create([
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'due_date' => $data['due_date'] ?? null,
                'status' => Task::STATUS_TODO,
                'creator_id' => $request->user()->id,
            ]);

            WorkActivity::record('project', 'task_created', $task, $request->user(), null, $project->department_id);

            if (! empty($data['assignee_id'])) {
                $this->assignTask($request, $task, (int) $data['assignee_id']);
            }

            return back()->with('status', 'Task created.');
        });
    }

    public function update(Request $request, Project $project, Task $task): RedirectResponse
    {
        $this->ensureTaskBelongsToProject($project, $task);
        $this->authorize('update', $task);

        return DB::transaction(function () use ($request, $project, $task): RedirectResponse {
            $data = $request->validate([
                'title' => ['required', 'string', 'max:255'],
                'description' => ['nullable', 'string', 'max:5000'],
                'due_date' => ['nullable', 'date'],
                'assignee_id' => ['nullable', 'integer', 'exists:users,id'],
                'status' => ['nullable', Rule::in(Task::STATUSES)],
            ]);

            $task->update([
                'title' => $data['title'],
                'description' => $data['description'] ?? null,
                'due_date' => $data['due_date'] ?? null,
            ]);

            if (array_key_exists('assignee_id', $data) && (int) $data['assignee_id'] !== $task->assignee_id) {
                $this->assignTask($request, $task, $data['assignee_id'] ? (int) $data['assignee_id'] : null);
            }

            if (! empty($data['status']) && $data['status'] !== $task->status) {
                $this->changeStatus($request, $task, $data['status']);
            }

            WorkActivity::record('project', 'task_updated', $task, $request->user(), $task->assignee, $project->department_id);

            return back()->with('status', 'Task updated.');
        });
    }

    public function destroy(Request $request, Project $project, Task $task): RedirectResponse
    {
        $this->ensureTaskBelongsToProject($project, $task);
        $this->authorize('delete', $task);

        WorkActivity::record('project', 'task_deleted', $task, $request->user(), $task->assignee, $project->department_id);

        $task->delete();

        return back()->with('status', 'Task deleted.');
    }

    private function assignTask(Request $request, Task $task, ?int $assigneeId): void
    {
        $this->authorize('assign', $task);

        if ($assigneeId === null) {
            $task->update(['assignee_id' => null, 'assigned_by' => null]);

            return;
        }

        $assignee = User::findOrFail($assigneeId);

        if (! in_array($assignee->role, [User::ROLE_STAFF, User::ROLE_OPERATOR], true)) {
            throw ValidationException::withMessages([
                'assignee_id' => 'Tasks can only be assigned to staff or operators.',
            ]);
        }

        if ($request->user()->role === User::ROLE_STAFF && $assignee->role !== User::ROLE_OPERATOR) {
            throw ValidationException::withMessages([
                'assignee_id' => 'Staff can only assign tasks to operators.',
            ]);
        }

        $project = $task->project;

        if ($project->department_id && $assignee->department_id !== $project->department_id) {
            throw ValidationException::withMessages([
                'assignee_id' => 'The assignee must be in the project department.',
            ]);
        }

        $task->update([
            'assignee_id' => $assignee->id,
            'assigned_by' => $request->user()->id,
        ]);

        WorkActivity::record('project', 'task_assigned', $task, $request->user(), $assignee, $project->department_id);
    }

    private function changeStatus(Request $request, Task $task, string $status): void
    {
        $this->authorize('updateStatus', $task);

        $from = $task->status;

        $task->update([
            'status' => $status,
            'completed_at' => $status === Task::STATUS_DONE ? now() : null,
        ]);

        WorkActivity::record('project', 'task_status_changed', $task, $request->user(), $task->assignee, $task->project->department_id, [
            'from' => $from,
            'to' => $status,
        ]);
    }

    private function ensureTaskBelongsToProject(Project $project, Task $task): void
    {
        abort_unless($task->project_id === $project->id, 404);
    }
}
