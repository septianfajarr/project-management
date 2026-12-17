<?php

namespace App\Services;

use App\Models\Task;
use App\Models\Ticket;
use App\Models\User;
use App\Models\WorkActivity;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class PerformanceService
{
    /**
     * @return array<string, mixed>
     */
    public function summaryFor(User $viewer, string $period = 'monthly'): array
    {
        [$start, $end] = $this->range($period);

        $rows = $this->scopeUsers($viewer)
            ->map(fn (User $user) => $this->forUser($user, $start, $end))
            ->values();

        $scored = $rows->filter(fn (array $row) => $row['score'] !== null && $row['sample'] > 0);
        $sample = $scored->sum('sample');

        $overall = $sample > 0
            ? (int) round($scored->sum(fn (array $row) => $row['score'] * $row['sample']) / $sample)
            : null;

        $projectRows = $scored->filter(fn (array $row) => $row['projectScore'] !== null && $row['completedTasks'] > 0);
        $ticketRows = $scored->filter(fn (array $row) => $row['ticketScore'] !== null && $row['doneTickets'] > 0);

        return [
            'period' => $period,
            'from' => $start->toDateString(),
            'to' => $end->toDateString(),
            'scope' => $viewer->isSuperuser()
                ? 'All departments'
                : ($viewer->department?->name ?? 'No department'),
            'score' => $overall,
            'sample' => $sample,
            'projectScore' => $projectRows->isNotEmpty()
                ? (int) round($projectRows->sum(fn (array $row) => $row['projectScore'] * $row['completedTasks']) / $projectRows->sum('completedTasks'))
                : null,
            'ticketScore' => $ticketRows->isNotEmpty()
                ? (int) round($ticketRows->sum(fn (array $row) => $row['ticketScore'] * $row['doneTickets']) / $ticketRows->sum('doneTickets'))
                : null,
            'users' => $rows->all(),
        ];
    }

    /**
     * Personal work activity for the staff and operator dashboard.
     *
     * Uses the same scoring inputs as the assessment but only returns this
     * user's own components, never a combined score or other users' data.
     *
     * @return array<string, mixed>
     */
    public function personalActivity(User $user): array
    {
        [$start, $end] = $this->range('monthly');
        $row = $this->forUser($user, $start, $end);

        $taskStatusCounts = Task::query()
            ->where('assignee_id', $user->id)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $ticketStatusCounts = Ticket::query()
            ->where('assignee_id', $user->id)
            ->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $throughputTarget = (float) config('performance.targets.ticket_throughput');
        $resolutionTarget = (float) config('performance.targets.ticket_resolution_hours');

        return [
            'range' => [
                'from' => $start->toDateString(),
                'to' => $end->toDateString(),
            ],
            'taskStatusCounts' => $this->countsFor(Task::STATUSES, $taskStatusCounts),
            'ticketStatusCounts' => $this->countsFor(Ticket::STATUSES, $ticketStatusCounts),
            'weekly' => $this->weeklyActivity($user),
            'checkpoints' => [
                [
                    'key' => 'on_time',
                    'label' => 'On-time tasks',
                    'value' => $row['onTimeRate'] !== null ? (int) round($row['onTimeRate']) : null,
                ],
                [
                    'key' => 'completion',
                    'label' => 'Task completion',
                    'value' => $row['completedTasks'] + $row['overdueTasks'] > 0
                        ? (int) round($row['completionRate'])
                        : null,
                ],
                [
                    'key' => 'resolution',
                    'label' => 'Ticket resolution',
                    'value' => $row['resolutionScore'] !== null ? (int) round($row['resolutionScore']) : null,
                ],
                [
                    'key' => 'throughput',
                    'label' => 'Ticket throughput',
                    'value' => min(100, (int) round(($row['doneTickets'] / max(1, $throughputTarget)) * 100)),
                ],
            ],
            'reopened' => [
                'tasks' => $row['reopenedTasks'],
                'tickets' => $row['reopenedTickets'],
            ],
            'completedTasks' => $row['completedTasks'],
            'doneTickets' => $row['doneTickets'],
            'averageResolutionHours' => $row['averageResolutionHours'],
            'resolutionTargetHours' => $resolutionTarget,
            'throughputTarget' => $throughputTarget,
        ];
    }

    /**
     * @param  list<string>  $keys
     * @param  Collection<string, int|string>  $counts
     * @return array<string, int>
     */
    private function countsFor(array $keys, Collection $counts): array
    {
        $result = [];

        foreach ($keys as $key) {
            $result[$key] = (int) ($counts[$key] ?? 0);
        }

        return $result;
    }

    /**
     * @return list<array{label: string, tasks: int, tickets: int}>
     */
    private function weeklyActivity(User $user, int $weeks = 8): array
    {
        $firstWeek = now()->subWeeks($weeks - 1)->startOfWeek();
        $lastWeek = now()->endOfWeek();

        $taskDates = Task::query()
            ->where('assignee_id', $user->id)
            ->whereNotNull('completed_at')
            ->whereBetween('completed_at', [$firstWeek, $lastWeek])
            ->get(['completed_at'])
            ->map(fn (Task $task) => $task->completed_at);

        $ticketDates = Ticket::query()
            ->where('assignee_id', $user->id)
            ->whereNotNull('done_at')
            ->whereBetween('done_at', [$firstWeek, $lastWeek])
            ->get(['done_at'])
            ->map(fn (Ticket $ticket) => $ticket->done_at);

        $activity = [];

        for ($offset = 0; $offset < $weeks; $offset++) {
            $weekStart = $firstWeek->copy()->addWeeks($offset);
            $weekEnd = $weekStart->copy()->endOfWeek();

            $activity[] = [
                'label' => $weekStart->format('M j'),
                'tasks' => $taskDates->filter(fn (Carbon $date) => $date->betweenIncluded($weekStart, $weekEnd))->count(),
                'tickets' => $ticketDates->filter(fn (Carbon $date) => $date->betweenIncluded($weekStart, $weekEnd))->count(),
            ];
        }

        return $activity;
    }

    /**
     * @return array{0: Carbon, 1: Carbon}
     */
    private function range(string $period): array
    {
        $end = now();

        $start = match ($period) {
            'yearly' => now()->startOfYear(),
            default => now()->startOfMonth(),
        };

        return [$start, $end];
    }

    /**
     * @return Collection<int, User>
     */
    private function scopeUsers(User $viewer): Collection
    {
        return User::query()
            ->with('department:id,name')
            ->whereIn('role', [User::ROLE_STAFF, User::ROLE_OPERATOR])
            ->where('status', User::STATUS_ACTIVE)
            ->when(
                ! $viewer->isSuperuser(),
                fn ($query) => $query->where('department_id', $viewer->department_id ?? 0),
            )
            ->orderBy('name')
            ->get();
    }

    /**
     * @return array<string, mixed>
     */
    private function forUser(User $user, Carbon $start, Carbon $end): array
    {
        $completedTasks = Task::query()
            ->where('assignee_id', $user->id)
            ->whereNotNull('completed_at')
            ->whereBetween('completed_at', [$start, $end])
            ->get(['id', 'due_date', 'completed_at']);

        $doneTickets = Ticket::query()
            ->where('assignee_id', $user->id)
            ->whereNotNull('done_at')
            ->whereBetween('done_at', [$start, $end])
            ->get(['id', 'created_at', 'done_at']);

        $overdueTasks = Task::query()
            ->where('assignee_id', $user->id)
            ->where('status', '!=', Task::STATUS_DONE)
            ->whereNotNull('due_date')
            ->whereDate('due_date', '<', today())
            ->count();

        $openTickets = Ticket::query()
            ->where('assignee_id', $user->id)
            ->where('status', '!=', Ticket::STATUS_DONE)
            ->count();

        $reopenedTasks = WorkActivity::query()
            ->where('module', 'project')
            ->where('event', 'task_status_changed')
            ->where('assignee_id', $user->id)
            ->whereBetween('occurred_at', [$start, $end])
            ->get()
            ->filter(fn (WorkActivity $activity) => ($activity->metadata['from'] ?? null) === Task::STATUS_DONE
                && ($activity->metadata['to'] ?? null) !== Task::STATUS_DONE)
            ->count();

        $reopenedTickets = WorkActivity::query()
            ->where('module', 'ticketing')
            ->where('event', 'ticket_status_changed')
            ->where('assignee_id', $user->id)
            ->whereBetween('occurred_at', [$start, $end])
            ->get()
            ->filter(fn (WorkActivity $activity) => ($activity->metadata['from'] ?? null) === Ticket::STATUS_DONE
                && ($activity->metadata['to'] ?? null) !== Ticket::STATUS_DONE)
            ->count();

        $withDueDate = $completedTasks->filter(fn (Task $task) => $task->due_date !== null);
        $onTimeTasks = $withDueDate->filter(
            fn (Task $task) => $task->completed_at->toDateString() <= $task->due_date->toDateString(),
        )->count();

        $onTimeRate = $withDueDate->isNotEmpty()
            ? ($onTimeTasks / $withDueDate->count()) * 100
            : null;

        $completionRate = $completedTasks->count() + $overdueTasks > 0
            ? ($completedTasks->count() / ($completedTasks->count() + $overdueTasks)) * 100
            : 100;

        $projectScore = $this->weighted([
            'on_time' => $onTimeRate,
            'completion' => $completionRate,
            'rework' => max(0, 100 - ($reopenedTasks * 20)),
        ], config('performance.project'));

        $averageResolutionHours = $doneTickets->isNotEmpty()
            ? $doneTickets->avg(fn (Ticket $ticket) => $ticket->created_at->diffInMinutes($ticket->done_at) / 60)
            : null;

        $resolutionTarget = (float) config('performance.targets.ticket_resolution_hours');
        $resolutionScore = $averageResolutionHours === null
            ? null
            : ($averageResolutionHours <= $resolutionTarget
                ? 100
                : max(0, 100 - (($averageResolutionHours - $resolutionTarget) / $resolutionTarget) * 100));

        $ticketScore = $this->weighted([
            'resolution' => $resolutionScore,
            'throughput' => min(100, ($doneTickets->count() / (float) config('performance.targets.ticket_throughput')) * 100),
            'rework' => max(0, 100 - ($reopenedTickets * 20)),
        ], config('performance.ticket'));

        $sample = $completedTasks->count() + $doneTickets->count();

        $score = $sample < (int) config('performance.minimum_sample')
            ? null
            : $this->weighted([
                'project' => $projectScore,
                'ticket' => $ticketScore,
            ], config('performance.weights'));

        return [
            'id' => $user->id,
            'name' => $user->name,
            'username' => $user->username,
            'department' => $user->department?->name,
            'score' => $score,
            'sample' => $sample,
            'projectScore' => $projectScore,
            'ticketScore' => $ticketScore,
            'onTimeRate' => $onTimeRate,
            'completionRate' => $completionRate,
            'resolutionScore' => $resolutionScore,
            'completedTasks' => $completedTasks->count(),
            'onTimeTasks' => $onTimeTasks,
            'overdueTasks' => $overdueTasks,
            'reopenedTasks' => $reopenedTasks,
            'doneTickets' => $doneTickets->count(),
            'averageResolutionHours' => $averageResolutionHours !== null ? round($averageResolutionHours, 1) : null,
            'openTickets' => $openTickets,
            'reopenedTickets' => $reopenedTickets,
        ];
    }

    /**
     * @param  array<string, float|null>  $components
     * @param  array<string, float>  $weights
     */
    private function weighted(array $components, array $weights): ?int
    {
        $sum = 0.0;
        $totalWeight = 0.0;

        foreach ($components as $key => $value) {
            if ($value === null) {
                continue;
            }

            $weight = (float) ($weights[$key] ?? 0);
            $sum += $value * $weight;
            $totalWeight += $weight;
        }

        return $totalWeight > 0 ? (int) round($sum / $totalWeight) : null;
    }
}
