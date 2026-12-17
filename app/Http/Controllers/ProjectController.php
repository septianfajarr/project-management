<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkActivity;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class ProjectController extends Controller
{
    public function index(Request $request): Response
    {
        $this->authorize('viewAny', Project::class);

        $user = $request->user();

        $query = Project::query()
            ->with(['creator:id,name', 'department:id,name'])
            ->withCount([
                'tasks',
                'tasks as done_tasks_count' => fn ($taskQuery) => $taskQuery->where('status', Task::STATUS_DONE),
            ])
            ->latest();

        if (! $user->isSuperuser()) {
            if ($user->department_id) {
                $query->where('department_id', $user->department_id);
            } else {
                $query->where('creator_id', $user->id);
            }
        }

        $projects = $query->get()->map(fn (Project $project) => [
            'id' => $project->id,
            'name' => $project->name,
            'description' => $project->description,
            'status' => $project->status,
            'department' => $project->department?->name,
            'creator' => $project->creator?->name ?? 'Deleted user',
            'startDate' => $project->start_date?->toDateString(),
            'dueDate' => $project->due_date?->toDateString(),
            'completedAt' => $project->completed_at?->toIso8601String(),
            'tasksCount' => $project->tasks_count,
            'doneTasksCount' => $project->done_tasks_count,
            'progress' => $project->tasks_count > 0
                ? (int) round(($project->done_tasks_count / $project->tasks_count) * 100)
                : 0,
            'onTime' => $project->completed_at && $project->due_date
                ? $project->completed_at->toDateString() <= $project->due_date->toDateString()
                : null,
        ]);

        return Inertia::render('Projects/Index', [
            'projects' => $projects,
            'statuses' => Project::STATUSES,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', Project::class);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'start_date' => ['nullable', 'date'],
            'due_date' => [
                'nullable',
                'date',
                Rule::when($request->filled('start_date'), ['after_or_equal:start_date']),
            ],
        ]);

        $project = Project::create([
            ...$data,
            'status' => Project::STATUS_PLANNING,
            'department_id' => $request->user()->department_id,
            'creator_id' => $request->user()->id,
        ]);

        WorkActivity::record('project', 'project_created', $project, $request->user(), null, $project->department_id);

        return redirect()
            ->route('projects.show', $project)
            ->with('status', 'Project created.');
    }

    public function show(Request $request, Project $project): Response
    {
        $this->authorize('view', $project);

        $user = $request->user();

        $project->load([
            'creator:id,name',
            'department:id,name',
            'tasks' => fn ($query) => $query
                ->with(['assignee:id,name,username', 'creator:id,name'])
                ->orderBy('due_date')
                ->orderBy('id'),
        ]);

        $assigneeRoles = match (true) {
            $user->isSuperuser(), $user->role === User::ROLE_MANAGER => [User::ROLE_STAFF, User::ROLE_OPERATOR],
            $user->role === User::ROLE_STAFF => [User::ROLE_OPERATOR],
            default => [],
        };

        $assignees = empty($assigneeRoles)
            ? collect()
            : User::query()
                ->whereIn('role', $assigneeRoles)
                ->where('status', User::STATUS_ACTIVE)
                ->when($project->department_id, fn ($query) => $query->where('department_id', $project->department_id))
                ->orderBy('name')
                ->get(['id', 'name', 'username', 'role']);

        $tasks = $project->tasks->map(fn (Task $task) => [
            'id' => $task->id,
            'title' => $task->title,
            'description' => $task->description,
            'status' => $task->status,
            'assignee' => $task->assignee?->name,
            'assigneeId' => $task->assignee_id,
            'creator' => $task->creator?->name ?? 'Deleted user',
            'dueDate' => $task->due_date?->toDateString(),
            'completedAt' => $task->completed_at?->toIso8601String(),
            'can' => [
                'update' => $user->can('update', $task),
                'delete' => $user->can('delete', $task),
                'assign' => $user->can('assign', $task),
                'updateStatus' => $user->can('updateStatus', $task),
            ],
        ]);

        return Inertia::render('Projects/Show', [
            'project' => [
                'id' => $project->id,
                'name' => $project->name,
                'description' => $project->description,
                'status' => $project->status,
                'department' => $project->department?->name,
                'creator' => $project->creator?->name ?? 'Deleted user',
                'startDate' => $project->start_date?->toDateString(),
                'dueDate' => $project->due_date?->toDateString(),
                'completedAt' => $project->completed_at?->toIso8601String(),
                'createdAt' => $project->created_at?->toIso8601String(),
            ],
            'tasks' => $tasks,
            'taskStatuses' => Task::STATUSES,
            'projectStatuses' => Project::STATUSES,
            'assignees' => $assignees,
            'can' => [
                'update' => $user->can('update', $project),
                'delete' => $user->can('delete', $project),
                'createTask' => $user->can('create', [Task::class, $project]),
            ],
        ]);
    }

    public function update(Request $request, Project $project): RedirectResponse
    {
        $this->authorize('update', $project);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'start_date' => ['nullable', 'date'],
            'due_date' => [
                'nullable',
                'date',
                Rule::when($request->filled('start_date'), ['after_or_equal:start_date']),
            ],
            'status' => ['required', Rule::in(Project::STATUSES)],
        ]);

        $from = $project->status;

        $project->update([
            ...$data,
            'completed_at' => $data['status'] === Project::STATUS_COMPLETED
                ? ($project->completed_at ?? now())
                : null,
        ]);

        WorkActivity::record('project', 'project_updated', $project, $request->user(), null, $project->department_id, [
            'from' => $from,
            'to' => $project->status,
        ]);

        return back()->with('status', 'Project updated.');
    }

    public function destroy(Request $request, Project $project): RedirectResponse
    {
        $this->authorize('delete', $project);

        WorkActivity::record('project', 'project_deleted', $project, $request->user(), null, $project->department_id);

        $project->delete();

        return redirect()->route('projects.index')->with('status', 'Project deleted.');
    }
}
