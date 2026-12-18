<?php

namespace App\Http\Controllers;

use App\Models\MaintenanceChangeLog;
use App\Models\MaintenanceSchedule;
use App\Models\MaintenanceTask;
use App\Models\MaintenanceUnit;
use App\Models\User;
use App\Support\MaintenanceTypes;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MaintenanceController extends Controller
{
    public function index(Request $request): Response
    {
        $filterType = (string) $request->query('type', '');

        if ($filterType !== '' && ! MaintenanceTypes::has($filterType)) {
            $filterType = '';
        }

        $today = $this->today();
        $tasks = MaintenanceTask::query()
            ->whereDate('due_date', $today)
            ->when($filterType !== '', fn ($query) => $query->whereHas('unit', fn ($unit) => $unit->where('type', $filterType)))
            ->with(['unit:id,type,code,name,location', 'schedule:id,name,checklist', 'checkedBy:id,name'])
            ->orderBy('id')
            ->get();

        $summary = collect(MaintenanceTypes::all())
            ->map(function (array $meta, string $key) use ($tasks) {
                $group = $tasks->filter(fn (MaintenanceTask $task) => $task->unit?->type === $key);

                return [
                    'type' => $key,
                    'label' => $meta['label'],
                    'pending' => $group->where('status', MaintenanceTask::STATUS_PENDING)->count(),
                    'done' => $group->where('status', MaintenanceTask::STATUS_DONE)->count(),
                    'units' => MaintenanceUnit::query()->where('type', $key)->where('active', true)->count(),
                ];
            })
            ->values();

        return Inertia::render('Maintenance/Overview', [
            'types' => $this->typesPayload(),
            'filter' => ['type' => $filterType],
            'summary' => $summary,
            'todayTasks' => $tasks->map(fn (MaintenanceTask $task) => $this->taskPayload($task))->values(),
            'recentLogs' => MaintenanceChangeLog::query()
                ->with(['unit:id,code,name,type', 'actor:id,name'])
                ->latest()
                ->limit(8)
                ->get()
                ->map(fn (MaintenanceChangeLog $log) => $this->logPayload($log)),
            'todayLabel' => now('Asia/Jakarta')->format('d M Y'),
        ]);
    }

    public function typePage(Request $request, string $type): Response
    {
        abort_unless(MaintenanceTypes::has($type), 404);

        $today = $this->today();
        $units = MaintenanceUnit::query()
            ->where('type', $type)
            ->with([
                'tasks' => fn ($query) => $query
                    ->whereDate('due_date', $today)
                    ->with(['schedule:id,name,checklist', 'checkedBy:id,name']),
            ])
            ->orderBy('name')
            ->get()
            ->map(fn (MaintenanceUnit $unit) => [
                'id' => $unit->id,
                'code' => $unit->code,
                'name' => $unit->name,
                'location' => $unit->location,
                'meta' => $unit->meta,
                'active' => $unit->active,
                'tasks' => $unit->tasks->map(fn (MaintenanceTask $task) => $this->taskPayload($task))->values(),
            ]);

        return Inertia::render('Maintenance/Checklist', [
            'type' => $type,
            'label' => MaintenanceTypes::label($type),
            'items' => collect(MaintenanceTypes::items($type))
                ->map(fn (string $label, string $key) => ['key' => $key, 'label' => $label])
                ->values(),
            'units' => $units,
            'schedules' => MaintenanceSchedule::query()
                ->where('type', $type)
                ->where('active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'frequency', 'checklist']),
            'todayLabel' => now('Asia/Jakarta')->format('d M Y'),
            'canDelete' => $this->canDelete($request->user()),
            'focusUnit' => $request->query('unit') ? (int) $request->query('unit') : null,
        ]);
    }

    public function doorlock(Request $request): Response
    {
        return $this->typePage($request, MaintenanceTypes::DOORLOCK);
    }

    public function cctv(Request $request): Response
    {
        return $this->typePage($request, MaintenanceTypes::CCTV);
    }

    public function pc(Request $request): Response
    {
        return $this->typePage($request, MaintenanceTypes::PC);
    }

    public function changeLogs(Request $request): Response
    {
        $filterType = (string) $request->query('type', '');
        $search = trim((string) $request->query('search', ''));

        $logs = MaintenanceChangeLog::query()
            ->with(['unit:id,code,name,type', 'actor:id,name'])
            ->when($filterType !== '' && MaintenanceTypes::has($filterType), fn ($query) => $query->whereHas('unit', fn ($unit) => $unit->where('type', $filterType)))
            ->when($search !== '', fn ($query) => $query->where(function ($inner) use ($search): void {
                $inner->where('component', 'like', "%{$search}%")
                    ->orWhere('old_value', 'like', "%{$search}%")
                    ->orWhere('new_value', 'like', "%{$search}%")
                    ->orWhere('reason', 'like', "%{$search}%")
                    ->orWhereHas('unit', fn ($unit) => $unit->where('code', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%"));
            }))
            ->latest()
            ->limit(100)
            ->get()
            ->map(fn (MaintenanceChangeLog $log) => $this->logPayload($log));

        return Inertia::render('Maintenance/ChangeLogs', [
            'types' => $this->typesPayload(),
            'logs' => $logs,
            'filters' => ['type' => $filterType, 'search' => $search],
        ]);
    }

    public function schedules(Request $request): Response
    {
        return Inertia::render('Maintenance/Schedules', [
            'types' => $this->typesPayload(),
            'schedules' => MaintenanceSchedule::query()
                ->withCount('tasks')
                ->orderBy('type')
                ->orderBy('name')
                ->get()
                ->map(fn (MaintenanceSchedule $schedule) => [
                    'id' => $schedule->id,
                    'type' => $schedule->type,
                    'name' => $schedule->name,
                    'frequency' => $schedule->frequency,
                    'checklist' => $schedule->checklist,
                    'active' => $schedule->active,
                    'tasksCount' => $schedule->tasks_count,
                ]),
            'canDelete' => $this->canDelete($request->user()),
        ]);
    }

    public function generateDaily(): RedirectResponse
    {
        $today = $this->today();
        $created = 0;

        $units = MaintenanceUnit::query()->where('active', true)->get();

        foreach ($units as $unit) {
            $schedules = MaintenanceSchedule::query()
                ->where('type', $unit->type)
                ->where('active', true)
                ->get();

            foreach ($schedules as $schedule) {
                $exists = MaintenanceTask::query()
                    ->where('maintenance_unit_id', $unit->id)
                    ->where('maintenance_schedule_id', $schedule->id)
                    ->whereDate('due_date', $today)
                    ->exists();

                if ($exists) {
                    continue;
                }

                MaintenanceTask::create([
                    'maintenance_unit_id' => $unit->id,
                    'maintenance_schedule_id' => $schedule->id,
                    'due_date' => $today,
                    'status' => MaintenanceTask::STATUS_PENDING,
                ]);
                $created++;
            }
        }

        $hasSchedule = MaintenanceSchedule::query()->where('active', true)->exists();

        return back()->with(
            'status',
            $hasSchedule
                ? "Generated {$created} task(s) for {$today}."
                : 'No active schedule yet. Create one in Checklist templates first.',
        );
    }

    public function scanAsset(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:60'],
        ]);

        $unit = MaintenanceUnit::query()
            ->whereRaw('lower(code) = ?', [strtolower(trim($data['code']))])
            ->first();

        if (! $unit) {
            return back()->with('status', "Asset {$data['code']} not found.");
        }

        $route = match ($unit->type) {
            MaintenanceTypes::DOORLOCK => 'maintenance.doorlock',
            MaintenanceTypes::CCTV => 'maintenance.cctv',
            default => 'maintenance.pc',
        };

        return redirect()->route($route, ['unit' => $unit->id]);
    }

    public function storeUnit(Request $request): RedirectResponse
    {
        $data = $this->validateUnit($request);
        $unit = MaintenanceUnit::create($data);

        $this->log($request, $unit, 'Unit profile', null, $unit->code, 'Unit created');

        return back()->with('status', "Asset {$unit->code} created.");
    }

    public function updateUnit(Request $request, MaintenanceUnit $unit): RedirectResponse
    {
        $data = $this->validateUnit($request, $unit);

        foreach ($data as $key => $value) {
            $old = $unit->getAttribute($key);

            if ($key === 'meta') {
                $old = $old ? json_encode($old) : null;
                $value = $value ? json_encode($value) : null;
            }

            if ((string) $old !== (string) $value) {
                $this->log($request, $unit, $key, $old === null ? null : (string) $old, $value === null ? null : (string) $value, 'Unit updated');
            }
        }

        $unit->update($data);

        return back()->with('status', "Asset {$unit->code} updated.");
    }

    public function destroyUnit(Request $request, MaintenanceUnit $unit): RedirectResponse
    {
        abort_unless($this->canDelete($request->user()), 403);

        $code = $unit->code;
        $this->log($request, $unit, 'Unit profile', $code, 'deleted', 'Unit deleted');
        $unit->delete();

        return back()->with('status', "Asset {$code} deleted.");
    }

    public function storeSchedule(Request $request): RedirectResponse
    {
        $data = $this->validateSchedule($request);
        $schedule = MaintenanceSchedule::create($data);

        return back()->with('status', "Schedule {$schedule->name} created.");
    }

    public function updateSchedule(Request $request, MaintenanceSchedule $schedule): RedirectResponse
    {
        $schedule->update($this->validateSchedule($request, $schedule));

        return back()->with('status', "Schedule {$schedule->name} updated.");
    }

    public function destroySchedule(Request $request, MaintenanceSchedule $schedule): RedirectResponse
    {
        abort_unless($this->canDelete($request->user()), 403);

        $name = $schedule->name;
        $schedule->delete();

        return back()->with('status', "Schedule {$name} deleted.");
    }

    public function checkTask(Request $request, MaintenanceTask $task): RedirectResponse
    {
        $allowed = array_values((array) $task->schedule?->checklist);

        $data = $request->validate([
            'results' => ['required', 'array', 'min:1'],
            'results.*' => ['required', Rule::in(['ok', 'ng'])],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $results = collect($data['results'])
            ->filter(fn ($value, $key) => in_array($key, $allowed, true))
            ->all();

        abort_if($results === [], 422, 'No valid checklist item.');

        $previous = (array) ($task->results ?? []);
        $items = MaintenanceTypes::items($task->unit?->type ?? '');

        foreach ($results as $key => $value) {
            $this->log(
                $request,
                $task->unit,
                $items[$key] ?? $key,
                $previous[$key] ?? '-',
                $value,
                $data['notes'] ?? null,
            );
        }

        $task->update([
            'status' => MaintenanceTask::STATUS_DONE,
            'checked_by' => $request->user()->id,
            'checked_at' => now(),
            'notes' => $data['notes'] ?? null,
            'results' => array_merge($previous, $results),
        ]);

        return back()->with('status', 'Checklist saved.');
    }

    /**
     * @return array<string, mixed>
     */
    private function validateUnit(Request $request, ?MaintenanceUnit $unit = null): array
    {
        return $request->validate([
            'type' => ['required', Rule::in(MaintenanceTypes::keys())],
            'code' => ['required', 'string', 'max:60', Rule::unique('maintenance_units', 'code')->ignore($unit?->id)],
            'name' => ['required', 'string', 'max:150'],
            'location' => ['nullable', 'string', 'max:150'],
            'meta' => ['nullable', 'array'],
            'meta.*' => ['nullable', 'string', 'max:150'],
            'active' => ['boolean'],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function validateSchedule(Request $request, ?MaintenanceSchedule $schedule = null): array
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(MaintenanceTypes::keys())],
            'name' => ['required', 'string', 'max:150'],
            'frequency' => ['required', Rule::in(['daily', 'weekly', 'monthly'])],
            'checklist' => ['required', 'array', 'min:1'],
            'checklist.*' => ['string'],
            'active' => ['boolean'],
        ]);

        $allowed = array_keys(MaintenanceTypes::items($data['type']));
        $data['checklist'] = array_values(array_intersect($allowed, $data['checklist']));

        abort_if($data['checklist'] === [], 422, 'Choose at least one checklist item for this type.');

        return $data;
    }

    private function log(
        Request $request,
        ?MaintenanceUnit $unit,
        string $component,
        ?string $old,
        ?string $new,
        ?string $reason = null,
    ): void {
        MaintenanceChangeLog::create([
            'maintenance_unit_id' => $unit?->id,
            'actor_id' => $request->user()?->id,
            'component' => $component,
            'old_value' => $old !== null ? mb_substr($old, 0, 150) : null,
            'new_value' => $new !== null ? mb_substr($new, 0, 150) : null,
            'reason' => $reason,
        ]);
    }

    private function canDelete(?User $user): bool
    {
        return $user !== null && ($user->isSuperuser() || $user->role === User::ROLE_MANAGER);
    }

    private function today(): string
    {
        return now('Asia/Jakarta')->toDateString();
    }

    /**
     * @return array<int, array{key: string, label: string, items: array<int, array{key: string, label: string}>}>
     */
    private function typesPayload(): array
    {
        return collect(MaintenanceTypes::all())
            ->map(fn (array $meta, string $key) => [
                'key' => $key,
                'label' => $meta['label'],
                'items' => collect($meta['items'])
                    ->map(fn (string $label, string $itemKey) => ['key' => $itemKey, 'label' => $label])
                    ->values()
                    ->all(),
            ])
            ->values()
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function taskPayload(MaintenanceTask $task): array
    {
        return [
            'id' => $task->id,
            'unitId' => $task->maintenance_unit_id,
            'unitCode' => $task->unit?->code,
            'unitName' => $task->unit?->name,
            'unitLocation' => $task->unit?->location,
            'unitType' => $task->unit?->type,
            'schedule' => $task->schedule?->name,
            'checklist' => $task->schedule?->checklist ?? [],
            'status' => $task->status,
            'notes' => $task->notes,
            'results' => $task->results,
            'checkedBy' => $task->checkedBy?->name,
            'checkedAt' => $task->checked_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function logPayload(MaintenanceChangeLog $log): array
    {
        return [
            'id' => $log->id,
            'unit' => $log->unit?->code,
            'unitName' => $log->unit?->name,
            'unitType' => $log->unit?->type,
            'actor' => $log->actor?->name ?? 'System',
            'component' => $log->component,
            'oldValue' => $log->old_value,
            'newValue' => $log->new_value,
            'reason' => $log->reason,
            'createdAt' => $log->created_at?->toIso8601String(),
        ];
    }
}
