<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\Department;
use App\Models\Project;
use App\Models\Task;
use App\Models\Ticket;
use App\Models\User;
use App\Services\PerformanceService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request, PerformanceService $performance): Response
    {
        $user = $request->user();
        $isSuperuser = $user->isSuperuser();
        $canViewDepartment = $isSuperuser || $user->role === User::ROLE_MANAGER;
        $isPersonalRole = in_array($user->role, [User::ROLE_STAFF, User::ROLE_OPERATOR], true);
        $departmentId = $isSuperuser ? null : $user->department_id;

        $tasksTotal = Task::query()->where('assignee_id', $user->id)->count();
        $tasksDone = Task::query()
            ->where('assignee_id', $user->id)
            ->where('status', Task::STATUS_DONE)
            ->count();
        $ticketsTaken = Ticket::query()->where('assignee_id', $user->id)->count();
        $ticketsDone = Ticket::query()
            ->where('assignee_id', $user->id)
            ->where('status', Ticket::STATUS_DONE)
            ->count();

        $completedTaskDurations = Task::query()
            ->where('assignee_id', $user->id)
            ->where('status', Task::STATUS_DONE)
            ->whereNotNull('completed_at')
            ->get(['created_at', 'completed_at'])
            ->map(fn (Task $task) => $task->created_at->diffInMinutes($task->completed_at) / 60);

        $averageTaskHours = $completedTaskDurations->isNotEmpty()
            ? round($completedTaskDurations->avg(), 1)
            : null;

        $personal = [
            'openTasks' => Task::query()
                ->where('assignee_id', $user->id)
                ->where('status', '!=', Task::STATUS_DONE)
                ->count(),
            'overdueTasks' => Task::query()
                ->where('assignee_id', $user->id)
                ->where('status', '!=', Task::STATUS_DONE)
                ->whereNotNull('due_date')
                ->whereDate('due_date', '<', today())
                ->count(),
            'openTickets' => Ticket::query()
                ->where('assignee_id', $user->id)
                ->where('status', '!=', Ticket::STATUS_DONE)
                ->count(),
            'createdOpenTickets' => Ticket::query()
                ->where('requester_id', $user->id)
                ->where('status', '!=', Ticket::STATUS_DONE)
                ->count(),
            'tasksTotal' => $tasksTotal,
            'tasksDone' => $tasksDone,
            'completionRate' => $tasksTotal > 0 ? (int) round(($tasksDone / $tasksTotal) * 100) : 0,
            'averageTaskHours' => $averageTaskHours,
            'ticketsTaken' => $ticketsTaken,
            'ticketsDone' => $ticketsDone,
            'ticketCompletionRate' => $ticketsTaken > 0 ? (int) round(($ticketsDone / $ticketsTaken) * 100) : 0,
            'department' => $user->department?->name,
            'grade' => $user->role === User::ROLE_OPERATOR ? $user->grade : null,
            'assignedTasks' => Task::query()
                ->where('assignee_id', $user->id)
                ->where('status', '!=', Task::STATUS_DONE)
                ->with('project:id,name')
                ->orderByRaw('due_date IS NULL')
                ->orderBy('due_date')
                ->limit(5)
                ->get()
                ->map(fn (Task $task) => [
                    'id' => $task->id,
                    'title' => $task->title,
                    'project' => $task->project?->name,
                    'projectId' => $task->project_id,
                    'status' => $task->status,
                    'dueDate' => $task->due_date?->toDateString(),
                ]),
            'assignedTickets' => Ticket::query()
                ->where('assignee_id', $user->id)
                ->where('status', '!=', Ticket::STATUS_DONE)
                ->orderByDesc('created_at')
                ->limit(5)
                ->get()
                ->map(fn (Ticket $ticket) => [
                    'id' => $ticket->id,
                    'subject' => $ticket->subject,
                    'status' => $ticket->status,
                    'priority' => $ticket->priority,
                    'owner' => $ticket->assignee?->name ?? 'Unassigned',
                    'createdAt' => $ticket->created_at?->toIso8601String(),
                ]),
            'activity' => $isPersonalRole ? $performance->personalActivity($user) : null,
        ];

        $department = null;

        if ($canViewDepartment) {
            $projectQuery = Project::query()
                ->when($departmentId, fn ($query) => $query->where('department_id', $departmentId));
            $ticketQuery = Ticket::query()
                ->when($departmentId, fn ($query) => $query->where('department_id', $departmentId));
            $securityQuery = ActivityLog::query()
                ->where('created_at', '>=', now()->subDays(7))
                ->when($departmentId, fn ($query) => $query->where('department_id', $departmentId));

            // Seri 7 hari terakhir untuk grafik dashboard (scoped seperti query tiket).
            $weekStart = today()->subDays(6)->startOfDay();
            $recentTickets = (clone $ticketQuery)
                ->where(fn ($query) => $query
                    ->where('created_at', '>=', $weekStart)
                    ->orWhere('done_at', '>=', $weekStart))
                ->get(['created_at', 'done_at']);
            $weeklyTickets = collect(range(6, 0))
                ->map(function (int $daysAgo) use ($recentTickets) {
                    $date = today()->subDays($daysAgo);
                    $key = $date->toDateString();

                    return [
                        'label' => $date->format('D j'),
                        'created' => $recentTickets->filter(fn (Ticket $ticket) => $ticket->created_at?->toDateString() === $key)->count(),
                        'done' => $recentTickets->filter(fn (Ticket $ticket) => $ticket->done_at?->toDateString() === $key)->count(),
                    ];
                })
                ->all();

            // Distribusi tiket per departemen pemohon untuk bar chart dashboard.
            $ticketsByDepartment = (clone $ticketQuery)
                ->select('requester_department', DB::raw('count(*) as total'))
                ->groupBy('requester_department')
                ->orderByDesc('total')
                ->limit(7)
                ->get()
                ->map(fn ($row) => [
                    'label' => $row->requester_department ?: 'Unassigned',
                    'value' => (int) $row->total,
                ])
                ->all();

            $department = [
                'projectsActive' => (clone $projectQuery)->where('status', Project::STATUS_ACTIVE)->count(),
                'projectsOverdue' => (clone $projectQuery)
                    ->whereNotNull('due_date')
                    ->whereDate('due_date', '<', today())
                    ->where('status', '!=', Project::STATUS_COMPLETED)
                    ->count(),
                'projectsCompleted' => (clone $projectQuery)->where('status', Project::STATUS_COMPLETED)->count(),
                'ticketsOpen' => (clone $ticketQuery)->where('status', '!=', Ticket::STATUS_DONE)->count(),
                'ticketsHold' => (clone $ticketQuery)->where('status', Ticket::STATUS_HOLD)->count(),
                'ticketsDone' => (clone $ticketQuery)->where('status', Ticket::STATUS_DONE)->count(),
                'securityEvents' => $securityQuery->count(),
                'projectStatusCounts' => (clone $projectQuery)
                    ->select('status', DB::raw('count(*) as total'))
                    ->groupBy('status')
                    ->pluck('total', 'status')
                    ->map(fn ($total) => (int) $total)
                    ->all(),
                'ticketStatusCounts' => (clone $ticketQuery)
                    ->select('status', DB::raw('count(*) as total'))
                    ->groupBy('status')
                    ->pluck('total', 'status')
                    ->map(fn ($total) => (int) $total)
                    ->all(),
                'weeklyTickets' => $weeklyTickets,
                'ticketsByDepartment' => $ticketsByDepartment,
            ];
        }

        // Performa harian dari tiket, 7 hari terakhir menurut tanggal Jakarta.
        // Superuser: semua; manager: departemennya; user lain: tiketnya sendiri.
        $jakarta = 'Asia/Jakarta';
        $todayJakarta = now($jakarta)->startOfDay();
        $rangeStartUtc = $todayJakarta->copy()->subDays(6)->utc();

        $dailyQuery = Ticket::query();

        if (! $isSuperuser) {
            if ($user->role === User::ROLE_MANAGER) {
                $dailyQuery->where('department_id', $user->department_id);
            } else {
                $dailyQuery->where('assignee_id', $user->id);
            }
        }

        $dailyTicketsRaw = $dailyQuery
            ->where(fn ($query) => $query
                ->where('created_at', '>=', $rangeStartUtc)
                ->orWhere('done_at', '>=', $rangeStartUtc))
            ->get(['created_at', 'done_at']);

        $dailyTickets = collect(range(6, 0))
            ->map(function (int $daysAgo) use ($todayJakarta, $dailyTicketsRaw, $jakarta) {
                $date = $todayJakarta->copy()->subDays($daysAgo);
                $key = $date->toDateString();

                return [
                    'date' => $key,
                    'label' => $date->format('D'),
                    'day' => (int) $date->format('j'),
                    'created' => $dailyTicketsRaw
                        ->filter(fn (Ticket $ticket) => $ticket->created_at?->timezone($jakarta)->toDateString() === $key)
                        ->count(),
                    'done' => $dailyTicketsRaw
                        ->filter(fn (Ticket $ticket) => $ticket->done_at?->timezone($jakarta)->toDateString() === $key)
                        ->count(),
                ];
            })
            ->all();

        $dailyScope = $isSuperuser
            ? 'All departments'
            : ($user->role === User::ROLE_MANAGER
                ? ($user->department?->name ?? 'Your department')
                : 'Your tickets');

        $admin = $isSuperuser
            ? [
                'users' => User::count(),
                'pendingRegistrations' => Cache::remember(
                    'pending-registrations',
                    now()->addSeconds(30),
                    fn () => User::query()->where('status', User::STATUS_PENDING)->count(),
                ),
                // Daftar singkat untuk panel admin di dashboard superuser.
                'pendingRegistrationsList' => User::query()
                    ->where('status', User::STATUS_PENDING)
                    ->with('department:id,name')
                    ->orderBy('created_at')
                    ->limit(5)
                    ->get()
                    ->map(fn (User $pending) => [
                        'id' => $pending->id,
                        'name' => $pending->name,
                        'username' => $pending->username,
                        'department' => $pending->department?->name,
                        'requestedAt' => $pending->created_at?->toIso8601String(),
                    ])
                    ->values()
                    ->all(),
                'departments' => Department::count(),
                // Ringkasan antar departemen untuk superuser.
                'departmentsOverview' => Department::query()
                    ->withCount([
                        'projects',
                        'users as members_count' => fn ($query) => $query->where('status', User::STATUS_ACTIVE),
                    ])
                    ->orderBy('name')
                    ->get()
                    ->map(fn (Department $department) => [
                        'id' => $department->id,
                        'name' => $department->name,
                        'projects' => $department->projects_count,
                        'members' => $department->members_count,
                    ])
                    ->all(),
            ]
            : null;

        return Inertia::render('Home', [
            'performance' => $canViewDepartment ? $performance->summaryFor($user, 'monthly') : null,
            'summary' => [
                'personal' => $personal,
                'department' => $department,
                'admin' => $admin,
                'dailyTickets' => $dailyTickets,
                'dailyScope' => $dailyScope,
            ],
        ]);
    }
}
