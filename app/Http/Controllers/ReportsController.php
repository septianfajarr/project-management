<?php

namespace App\Http\Controllers;

use App\Models\ActivityLog;
use App\Models\WorkActivity;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class ReportsController extends Controller
{
    private const MODULES = ['project', 'ticketing', 'security'];

    private const PERIODS = ['daily', 'monthly', 'yearly'];

    public function index(Request $request): Response
    {
        $user = $request->user();
        $module = $request->string('module', 'security')->toString();
        $period = $request->string('period', 'monthly')->toString();

        if (! in_array($module, self::MODULES, true)) {
            $module = 'security';
        }

        if (! in_array($period, self::PERIODS, true)) {
            $period = 'monthly';
        }

        $start = match ($period) {
            'daily' => now()->startOfDay(),
            'monthly' => now()->startOfMonth(),
            'yearly' => now()->startOfYear(),
        };

        $departmentId = $user->isSuperuser() ? null : ($user->department_id ?? 0);
        $range = $request->validate([
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date'],
        ]);
        $from = isset($range['from']) ? Carbon::parse($range['from'])->startOfDay() : now()->startOfYear();
        $to = isset($range['to']) ? Carbon::parse($range['to'])->endOfDay() : now()->endOfDay();

        if ($from->greaterThan($to)) {
            [$from, $to] = [$to->copy()->startOfDay(), $from->copy()->endOfDay()];
        }

        $version = (int) Cache::get('reports:version', 1);
        $window = $module === 'project' ? $from->toDateString().'_'.$to->toDateString() : $period;
        $cacheKey = sprintf('reports:%d:%s:%s:%s', $version, $module, $window, $departmentId ?? 'all');

        $report = Cache::remember($cacheKey, now()->addSeconds(30), function () use ($module, $departmentId, $start, $from, $to): array {
            if ($module === 'security') {
                $query = ActivityLog::query()->where('created_at', '>=', $start);

                if ($departmentId !== null) {
                    $query->where('department_id', $departmentId);
                }

                $total = (clone $query)->count();

                $breakdown = (clone $query)
                    ->select('action as key', DB::raw('count(*) as total'))
                    ->groupBy('action')
                    ->orderByDesc('total')
                    ->get()
                    ->map(fn ($row) => ['key' => $row->key, 'total' => (int) $row->total])
                    ->all();

                $recent = (clone $query)
                    ->with('actor:id,name')
                    ->latest()
                    ->limit(30)
                    ->get()
                    ->map(fn (ActivityLog $log) => [
                        'id' => $log->id,
                        'time' => $log->created_at?->toIso8601String(),
                        'actor' => $log->actor?->name ?? 'System',
                        'event' => $log->action,
                        'detail' => $log->description,
                    ])
                    ->all();

                return ['total' => $total, 'breakdown' => $breakdown, 'recent' => $recent];
            }

            $query = WorkActivity::query()->where('module', $module);

            if ($module === 'project') {
                $query->whereBetween('occurred_at', [$from, $to]);
            } else {
                $query->where('occurred_at', '>=', $start);
            }

            if ($departmentId !== null) {
                $query->where('department_id', $departmentId);
            }

            $total = (clone $query)->count();

            $breakdown = (clone $query)
                ->select('event as key', DB::raw('count(*) as total'))
                ->groupBy('event')
                ->orderByDesc('total')
                ->get()
                ->map(fn ($row) => ['key' => $row->key, 'total' => (int) $row->total])
                ->all();

            $recent = (clone $query)
                ->with(['actor:id,name', 'assignee:id,name'])
                ->latest('occurred_at')
                ->limit(30)
                ->get()
                ->map(fn (WorkActivity $activity) => [
                    'id' => $activity->id,
                    'time' => $activity->occurred_at?->toIso8601String(),
                    'actor' => $activity->actor?->name ?? 'System',
                    'event' => $activity->event,
                    'detail' => collect([
                        $activity->to_status ? "Status: {$activity->to_status}" : null,
                        $activity->assignee ? "Assignee: {$activity->assignee->name}" : null,
                    ])->filter()->implode('. ') ?: 'No additional detail',
                ])
                ->all();

            return ['total' => $total, 'breakdown' => $breakdown, 'recent' => $recent];
        });

        return Inertia::render('Reports/Index', [
            'module' => $module,
            'period' => $period,
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'total' => $report['total'],
            'breakdown' => $report['breakdown'],
            'recent' => $report['recent'],
            'scope' => $user->isSuperuser()
                ? 'All departments'
                : ($user->department?->name ?? 'No department'),
        ]);
    }
}
