<?php

namespace App\Support;

final class Features
{
    public const PROJECTS = 'projects';

    public const TICKETING = 'ticketing';

    public const QUEUE = 'queue';

    public const ASSETS = 'assets';

    public const MAINTENANCE = 'maintenance';

    public const REPORTS = 'reports';

    public const PERFORMANCE = 'performance';

    public const SETTINGS = 'settings';

    public const USER_MANAGEMENT = 'user_management';

    public const REGISTRATIONS = 'registrations';

    public const ANNOUNCEMENT = 'announcement';

    /**
     * Katalog fitur yang bisa diberikan per user.
     *
     * @return array<string, string>
     */
    public static function all(): array
    {
        return [
            self::PROJECTS => 'Projects',
            self::TICKETING => 'Ticketing',
            self::QUEUE => 'Queue display',
            self::ASSETS => 'Assets',
            self::MAINTENANCE => 'Maintenance',
            self::REPORTS => 'Reports',
            self::PERFORMANCE => 'Performance',
            self::SETTINGS => 'Settings',
            self::USER_MANAGEMENT => 'User management',
            self::REGISTRATIONS => 'Registrations',
            self::ANNOUNCEMENT => 'Announcement settings',
        ];
    }

    /**
     * @return array<string, list<string>>
     */
    public static function groups(): array
    {
        return [
            'Workspace' => [self::PROJECTS, self::TICKETING, self::QUEUE, self::ASSETS, self::MAINTENANCE],
            'Insights' => [self::REPORTS, self::PERFORMANCE],
            'Administration' => [self::SETTINGS, self::USER_MANAGEMENT, self::REGISTRATIONS, self::ANNOUNCEMENT],
        ];
    }

    /**
     * @return list<array{label: string, features: list<array{key: string, label: string}>}>
     */
    public static function grouped(): array
    {
        $all = self::all();

        return collect(self::groups())
            ->map(fn (array $keys, string $label) => [
                'label' => $label,
                'features' => collect($keys)
                    ->map(fn (string $key) => ['key' => $key, 'label' => $all[$key]])
                    ->values()
                    ->all(),
            ])
            ->values()
            ->all();
    }
}
