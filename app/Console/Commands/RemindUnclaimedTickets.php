<?php

namespace App\Console\Commands;

use App\Models\Ticket;
use App\Models\User;
use App\Notifications\TicketNotification;
use Illuminate\Console\Command;

class RemindUnclaimedTickets extends Command
{
    protected $signature = 'tickets:remind-unclaimed';

    protected $description = 'Kirim pengingat harian (maksimal 3 hari) untuk tiket yang belum diambil';

    public function handle(): int
    {
        $sent = 0;

        Ticket::query()
            ->where('status', Ticket::STATUS_REQUEST)
            ->where('reminder_count', '<', 3)
            ->where('created_at', '<=', now()->subDay())
            ->where(fn ($query) => $query
                ->whereNull('reminded_at')
                ->orWhere('reminded_at', '<', today()))
            ->with(['department:id,name', 'requester:id,name'])
            ->each(function (Ticket $ticket) use (&$sent): void {
                $recipients = User::query()
                    ->where('department_id', $ticket->department_id)
                    ->whereIn('role', [User::ROLE_STAFF, User::ROLE_MANAGER])
                    ->where('status', User::STATUS_ACTIVE)
                    ->when($ticket->requester_id, fn ($query) => $query->whereKeyNot($ticket->requester_id))
                    ->get();

                $day = $ticket->reminder_count + 1;

                foreach ($recipients as $recipient) {
                    $recipient->notify(new TicketNotification([
                        'title' => "Ticket #{$ticket->id} still unclaimed (reminder {$day}/3): {$ticket->subject}",
                        'href' => "/tickets/{$ticket->id}",
                    ]));

                    $sent++;
                }

                $ticket->forceFill([
                    'reminder_count' => $day,
                    'reminded_at' => now(),
                ])->save();
            });

        $this->info("Reminder sent to {$sent} user(s).");

        return self::SUCCESS;
    }
}
