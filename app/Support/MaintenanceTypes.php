<?php

namespace App\Support;

/**
 * Katalog jenis aset maintenance dan item ceklis bawaannya.
 */
final class MaintenanceTypes
{
    public const DOORLOCK = 'doorlock';

    public const CCTV = 'cctv';

    public const PC = 'pc';

    /**
     * @return array<string, array{label: string, items: array<string, string>}>
     */
    public static function all(): array
    {
        return [
            self::DOORLOCK => [
                'label' => 'Doorlock',
                'items' => [
                    'rfid' => 'RFID',
                    'fingerprint' => 'Fingerprint',
                    'battery' => 'Battery',
                    'magnetic_lock' => 'Magnetic lock',
                ],
            ],
            self::CCTV => [
                'label' => 'CCTV',
                'items' => [
                    'lens' => 'Lens',
                    'ir' => 'IR',
                    'recording' => 'Recording',
                    'uptime' => 'Uptime',
                ],
            ],
            self::PC => [
                'label' => 'PC physical',
                'items' => [
                    'temperature' => 'Temperature',
                    'fan' => 'Fan',
                    'dust' => 'Dust',
                    'cable' => 'Cable',
                    'storage' => 'Storage',
                ],
            ],
        ];
    }

    /**
     * @return list<string>
     */
    public static function keys(): array
    {
        return array_keys(self::all());
    }

    public static function has(string $type): bool
    {
        return array_key_exists($type, self::all());
    }

    public static function label(string $type): string
    {
        return self::all()[$type]['label'] ?? $type;
    }

    /**
     * @return array<string, string>
     */
    public static function items(string $type): array
    {
        return self::all()[$type]['items'] ?? [];
    }
}
