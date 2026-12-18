<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MaintenanceUnit extends Model
{
    /** @var list<string> */
    protected $fillable = ['type', 'code', 'name', 'location', 'meta', 'active'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'meta' => 'array',
            'active' => 'boolean',
        ];
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(MaintenanceTask::class);
    }

    public function changeLogs(): HasMany
    {
        return $this->hasMany(MaintenanceChangeLog::class);
    }
}
