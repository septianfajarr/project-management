<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MaintenanceSchedule extends Model
{
    /** @var list<string> */
    protected $fillable = ['type', 'name', 'frequency', 'checklist', 'active'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'checklist' => 'array',
            'active' => 'boolean',
        ];
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(MaintenanceTask::class);
    }
}
