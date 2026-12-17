<?php

namespace App\Console\Commands;

use App\Models\Ticket;
use App\Services\TicketAnnouncementService;
use Illuminate\Console\Command;

class GenerateTicketAnnouncement extends Command
{
    protected $signature = 'tts:announcement {ticket : ID tiket} {--reminder : Buat suara pengingat, bukan pemberitahuan tiket masuk}';

    protected $description = 'Buat file suara pengumuman antrian tiket (Piper TTS bahasa Indonesia)';

    public function handle(TicketAnnouncementService $announcements): int
    {
        $ticket = Ticket::query()->find($this->argument('ticket'));

        if (! $ticket) {
            $this->error('Ticket not found.');

            return self::FAILURE;
        }

        $kind = $this->option('reminder') ? 'reminder' : 'incoming';
        $path = $announcements->generate($ticket, null, $kind);

        if (! $path) {
            $this->error('Announcement could not be generated.');

            return self::FAILURE;
        }

        $this->info($path);

        return self::SUCCESS;
    }
}
