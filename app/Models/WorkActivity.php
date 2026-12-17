<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Facades\Cache;

class WorkActivity extends Model
{
    protected $fillable = [
        'module',
        'subject_type',
        'subject_id',
        'actor_id',
        'assignee_id',
        'department_id',
        'event',
        'from_status',
        'to_status',
        'metadata',
        'occurred_at',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'metadata' => 'array',
            'occurred_at' => 'datetime',
        ];
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assignee_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function subject(): MorphTo
    {
        return $this->morphTo();
    }

    protected static function booted(): void
    {
        static::created(fn () => Cache::forever(
            'reports:version',
            ((int) Cache::get('reports:version', 1)) + 1,
        ));
    }

    /**
     * @param  array<string, mixed>  $metadata
     */
    public static function record(
        string $module,
        string $event,
        ?Model $subject = null,
        ?User $actor = null,
        ?User $assignee = null,
        ?int $departmentId = null,
        array $metadata = [],
    ): self {
        $actor ??= auth()->user();

        return self::create([
            'module' => $module,
            'event' => $event,
            'subject_type' => $subject?->getMorphClass(),
            'subject_id' => $subject?->getKey(),
            'actor_id' => $actor?->id,
            'assignee_id' => $assignee?->id,
            'department_id' => $departmentId ?? $actor?->department_id,
            'metadata' => $metadata ?: null,
            'occurred_at' => now(),
        ]);
    }
}
