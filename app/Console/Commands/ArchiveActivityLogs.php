<?php

namespace App\Console\Commands;

use App\Models\ActivityLog;
use Illuminate\Console\Command;

class ArchiveActivityLogs extends Command
{
    protected $signature = 'activity:archive';

    protected $description = 'Archive activity logs from previous months without deleting them';

    public function handle(): int
    {
        $count = ActivityLog::query()
            ->whereNull('archived_at')
            ->where('created_at', '<', now()->startOfMonth())
            ->update(['archived_at' => now()]);

        $this->info("Archived {$count} activity log(s).");

        return self::SUCCESS;
    }
}
