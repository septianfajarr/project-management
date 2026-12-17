<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\TriscoProfileSync;
use Illuminate\Console\Command;

class SyncUserProfiles extends Command
{
    protected $signature = 'users:sync-profiles
                            {--username= : Sinkronkan satu user saja berdasarkan username}';

    protected $description = 'Samakan data diri user lokal dengan API profile Trisco mobile (berdasarkan NIK)';

    public function handle(TriscoProfileSync $sync): int
    {
        $query = User::query()
            ->whereNotNull('nik')
            ->where('nik', '!=', '');

        $username = trim((string) $this->option('username'));

        if ($username !== '') {
            $query->where('username', $username);
        }

        $users = $query->orderBy('username')->get();

        if ($users->isEmpty()) {
            $this->warn('Tidak ada user dengan NIK untuk disinkronkan.');

            return self::SUCCESS;
        }

        $counts = ['updated' => 0, 'skipped' => 0, 'failed' => 0];

        foreach ($users as $user) {
            $result = $sync->sync($user);
            $counts[$result]++;
            $this->line("{$user->username}: {$result}");
        }

        $this->info("Updated {$counts['updated']}, skipped {$counts['skipped']}, failed {$counts['failed']}.");

        return self::SUCCESS;
    }
}
