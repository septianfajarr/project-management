<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TicketQueueCall extends Model
{
    /** @var list<string> */
    protected $fillable = [
        'ticket_id',
        'called_by',
        'called_at',
        'status',
        'served_at',
        'notes',
    ];

    /** @var array<string, string> */
    protected function casts(): array
    {
        return [
            'called_at' => 'datetime',
            'served_at' => 'datetime',
        ];
    }

    public function ticket(): BelongsTo
    {
        return $this->belongsTo(Ticket::class);
    }

    public function calledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'called_by');
    }
}
