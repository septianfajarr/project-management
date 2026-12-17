<?php

namespace App\Models;

use App\Events\TicketChanged;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Ticket extends Model
{
    public const STATUS_REQUEST = 'Request';

    public const STATUS_PROGRESS = 'Progress';

    public const STATUS_HOLD = 'Hold';

    public const STATUS_DONE = 'Done';

    /** @var list<string> */
    public const STATUSES = [
        self::STATUS_REQUEST,
        self::STATUS_PROGRESS,
        self::STATUS_HOLD,
        self::STATUS_DONE,
    ];

    public const PRIORITY_LOW = 'Low';

    public const PRIORITY_MEDIUM = 'Medium';

    public const PRIORITY_HIGH = 'High';

    /** @var list<string> */
    public const PRIORITIES = [
        self::PRIORITY_LOW,
        self::PRIORITY_MEDIUM,
        self::PRIORITY_HIGH,
    ];

    public const DIFFICULTY_LOW = 'Low';

    public const DIFFICULTY_MEDIUM = 'Medium';

    public const DIFFICULTY_HIGH = 'High';

    /** @var list<string> */
    public const DIFFICULTIES = [
        self::DIFFICULTY_LOW,
        self::DIFFICULTY_MEDIUM,
        self::DIFFICULTY_HIGH,
    ];

    /** @var list<string> */
    public const CATEGORIES = [
        'Troubleshoot Hardware',
        'Troubleshoot Software',
        'Troubleshoot Jaringan',
        'Troubleshoot CCTV',
        'Re Install OS plus Application',
        'Application Support',
        'Help Support',
        'Repair Support',
        'Hardware Maintenance',
    ];

    protected $fillable = [
        'subject',
        'description',
        'status',
        'priority',
        'hold_reason',
        'difficulty',
        'category',
        'csat',
        'first_response_at',
        'closed_reason',
        'requester_id',
        'assignee_id',
        'department_id',
        'requester_department',
        'done_at',
        'external_source',
        'external_id',
        'external_status',
        'external_payload',
        'activity_log',
        'csat_source',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'done_at' => 'datetime',
            'first_response_at' => 'datetime',
            'csat' => 'integer',
            'external_payload' => 'array',
        ];
    }

    protected static function booted(): void
    {
        $notify = function (Ticket $ticket): void {
            try {
                TicketChanged::dispatch($ticket->id);
            } catch (\Throwable $exception) {
                // Jangan sampai kegagalan broadcast menggagalkan aksi tiket.
                report($exception);
            }
        };

        // Tiket baru: saved memicu wasChanged() kosong untuk insert, jadi
        // siarkan lewat event created agar kiosk langsung menerima tiket baru.
        static::created($notify);

        // update() tanpa perubahan tetap memicu event saved; jangan broadcast.
        static::saved(function (Ticket $ticket) use ($notify): void {
            if ($ticket->wasChanged()) {
                $notify($ticket);
            }
        });

        static::deleted($notify);
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requester_id');
    }

    public function assignee(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assignee_id');
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(TicketComment::class);
    }
}
