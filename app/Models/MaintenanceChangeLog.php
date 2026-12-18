<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MaintenanceChangeLog extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'maintenance_unit_id',
        'actor_id',
        'component',
        'old_value',
        'new_value',
        'reason',
    ];

    public function unit(): BelongsTo
    {
        return $this->belongsTo(MaintenanceUnit::class, 'maintenance_unit_id');
    }

    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
