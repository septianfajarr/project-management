<?php

namespace App\Console\Commands;

use App\Services\TriscoTicketSync;
use Illuminate\Console\Command;

class SyncTriscoTickets extends Command
{
    protected $signature = 'tickets:sync-trisco';

    protected $description = 'Tarik tiket dari API Trisco mobile dan sinkronkan ke aplikasi ticketing';

    public function handle(TriscoTicketSync $sync): int
    {
        $result = $sync->sync();

        $this->info(
            "Fetched {$result['fetched']}, created {$result['created']}, "
            ."updated {$result['updated']}, failed {$result['failed']}."
        );

        return self::SUCCESS;
    }
}
