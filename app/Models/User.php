<?php

namespace App\Models;

use App\Support\Features;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    public const ROLE_SUPERUSER = 'superuser';

    public const ROLE_MANAGER = 'manager';

    public const ROLE_STAFF = 'staff';

    public const ROLE_OPERATOR = 'operator';

    public const ROLE_ANNOUNCEMENT = 'announcement';

    /** @var list<string> */
    public const ROLES = [
        self::ROLE_SUPERUSER,
        self::ROLE_MANAGER,
        self::ROLE_STAFF,
        self::ROLE_OPERATOR,
        self::ROLE_ANNOUNCEMENT,
    ];

    public const STATUS_PENDING = 'pending';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_REJECTED = 'rejected';

    /** @var list<string> */
    public const GRADES = ['1A', '1B', '1C', '1D', '1E'];

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'username',
        'email',
        'password',
        'role',
        'status',
        'department_id',
        'division_id',
        'grade',
        'nik',
        'phone',
        'site',
        'position',
        'employee_status',
        'joined_at',
        'leader_nik',
        'avatar_path',
        'manage_ticket',
        'features',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
        // Data pribadi: jangan ikut serialisasi JSON/array secara default.
        // Halaman yang berhak mengambilnya lewat pemetaan eksplisit.
        'email',
        'nik',
        'phone',
        'site',
        'grade',
        'position',
        'employee_status',
        'joined_at',
        'leader_nik',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'reviewed_at' => 'datetime',
            'joined_at' => 'date',
            'manage_ticket' => 'boolean',
            'features' => 'array',
            'must_change_password' => 'boolean',
        ];
    }

    public function isSuperuser(): bool
    {
        return $this->role === self::ROLE_SUPERUSER;
    }

    public function isAnnouncement(): bool
    {
        return $this->role === self::ROLE_ANNOUNCEMENT;
    }

    /**
     * Unit penanganan tiket. IT dan EDP adalah unit yang sama.
     * Superuser selalu boleh memakai semua fitur.
     */
    public function isItSupport(): bool
    {
        if ($this->isSuperuser()) {
            return true;
        }

        return in_array(strtoupper(trim((string) $this->department?->name)), ['IT', 'EDP'], true);
    }

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    public function hasFeature(string $feature): bool
    {
        if ($this->isSuperuser()) {
            return true;
        }

        if ($this->isAnnouncement() && $feature === Features::QUEUE) {
            return true;
        }

        return in_array($feature, $this->features ?? [], true);
    }

    /**
     * @return list<string>
     */
    public function featureKeys(): array
    {
        if ($this->isSuperuser()) {
            return array_keys(Features::all());
        }

        $features = array_values($this->features ?? []);

        // Kiosk pengumuman selalu perlu akses ke layar antrian.
        if ($this->isAnnouncement() && ! in_array(Features::QUEUE, $features, true)) {
            $features[] = Features::QUEUE;
        }

        return $features;
    }

    protected static function booted(): void
    {
        static::saved(fn () => Cache::forget('pending-registrations'));
        static::deleted(fn () => Cache::forget('pending-registrations'));
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function division(): BelongsTo
    {
        return $this->belongsTo(Division::class);
    }

    public function assignedTickets(): HasMany
    {
        return $this->hasMany(Ticket::class, 'assignee_id');
    }

    public function avatarUrl(): ?string
    {
        return $this->avatar_path ? Storage::url($this->avatar_path) : null;
    }
}
