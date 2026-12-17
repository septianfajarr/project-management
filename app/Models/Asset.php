<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Asset extends Model
{
    use HasFactory;

    public const STATUS_ACTIVE = 'Active';

    public const STATUS_INACTIVE = 'Non Active';

    public const STATUS_MAINTENANCE = 'Maintenance';

    public const STATUS_RETIRED = 'Retired';

    /** @var list<string> */
    public const STATUSES = [
        self::STATUS_ACTIVE,
        self::STATUS_INACTIVE,
        self::STATUS_MAINTENANCE,
        self::STATUS_RETIRED,
    ];

    /** @var list<string> */
    protected $fillable = [
        'department_id',
        'category',
        'sub_category',
        'plant',
        'asset_id',
        'asset_no',
        'rev_date',
        'location',
        'pic',
        'pic_name',
        'mac_address',
        'ip_address',
        'status',
        'printed_at',
        'notes',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'rev_date' => 'date',
            'printed_at' => 'datetime',
        ];
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }
}
