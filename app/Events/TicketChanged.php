<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;

class TicketChanged implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets;

    /**
     * Siarkan langsung (sinkron) supaya tidak bergantung pada queue worker.
     */
    public $connection = 'sync';

    public function __construct(
        public ?int $ticketId = null,
        public string $action = 'changed',
    ) {}

    /**
     * @return array<int, PrivateChannel>
     */
    public function broadcastOn(): array
    {
        return [new PrivateChannel('tickets')];
    }

    public function broadcastAs(): string
    {
        return 'ticket.changed';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'id' => $this->ticketId,
            'action' => $this->action,
        ];
    }
}
