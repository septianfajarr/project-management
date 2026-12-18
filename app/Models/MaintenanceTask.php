<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MaintenanceTask extends Model
{
    public const STATUS_PENDING = 'pending';

    public const STATUS_DONE = 'done';

    /** @var list<string> */
    protected $fillable = [
        'maintenance_unit_id',
        'maintenance_schedule_id',
        'due_date',
        'status',
        'checked_by',
        'checked_at',
        'notes',
        'results',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'due_date' => 'date',
            'checked_at' => 'datetime',
            'results' => 'array',
        ];
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(MaintenanceUnit::class, 'maintenance_unit_id');
    }

    public function schedule(): BelongsTo
    {
        return $this->belongsTo(MaintenanceSchedule::class, 'maintenance_schedule_id');
    }

    public function checkedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'checked_by');
    }
}
