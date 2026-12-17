<?php

namespace App\Http\Middleware;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user()
                    ? [
                        ...$request->user()->only(['id', 'name', 'username', 'role', 'status']),
                        'department' => $request->user()->department?->name,
                        'canHandleTickets' => $request->user()->isItSupport(),
                        'features' => $request->user()->featureKeys(),
                        'avatar' => $request->user()->avatarUrl(),
                    ]
                    : null,
            ],
            'flash' => [
                'status' => fn () => $request->session()->get('status'),
            ],
            'notificationSound' => function (): ?string {
                // Ambil nada notifikasi dari public/sounds (MP3/MPEG diprioritaskan).
                foreach (['mp3', 'mpeg', 'wav', 'ogg', 'm4a', 'aac', 'webm'] as $extension) {
                    $files = glob(public_path("sounds/*.{$extension}")) ?: [];

                    if ($files !== []) {
                        return '/sounds/'.basename($files[0]);
                    }
                }

                return null;
            },
            'navBadges' => function () use ($request): array {
                $user = $request->user();

                if (! $user) {
                    return ['tickets' => 0, 'projects' => 0];
                }

                // Hitung di PHP: kolom data notifikasi berupa text JSON,
                // sehingga operator ->> tidak tersedia di PostgreSQL.
                $badges = ['tickets' => 0, 'projects' => 0];

                $user->unreadNotifications()
                    ->select(['id', 'data'])
                    ->each(function ($notification) use (&$badges): void {
                        $href = (string) ($notification->data['href'] ?? '');

                        if (str_starts_with($href, '/tickets')) {
                            $badges['tickets']++;
                        } elseif (str_starts_with($href, '/projects')) {
                            $badges['projects']++;
                        }
                    });

                return $badges;
            },
            'notifications' => function () use ($request): array {
                $user = $request->user();

                if (! $user) {
                    return [];
                }

                $items = $user->unreadNotifications()
                    ->latest()
                    ->limit(10)
                    ->get()
                    ->map(fn ($notification) => [
                        'id' => $notification->id,
                        'title' => $notification->data['title'] ?? 'Notification',
                        'body' => $notification->data['body'] ?? null,
                        'avatar' => $notification->data['avatar'] ?? null,
                        'count' => 1,
                        'href' => "/notifications/{$notification->id}/open",
                    ])
                    ->all();

                if ($user->isSuperuser()) {
                    $pending = Cache::remember(
                        'pending-registrations',
                        now()->addSeconds(30),
                        fn () => User::query()->where('status', User::STATUS_PENDING)->count(),
                    );

                    if ($pending > 0) {
                        $items[] = [
                            'id' => 'registration-requests',
                            'title' => 'Registration requests awaiting review',
                            'count' => $pending,
                            'href' => '/registrations',
                        ];
                    }
                }

                return $items;
            },
            'authPhotos' => fn () => collect([1, 2, 3])
                ->map(function (int $index): ?string {
                    $matches = glob(public_path("images/auth/workspace-{$index}.*"));

                    return $matches[0] ?? null;
                })
                ->filter()
                ->map(function (string $path): array {
                    $size = getimagesize($path);

                    return [
                        'src' => '/images/auth/'.basename($path),
                        'width' => $size[0] ?? 1600,
                        'height' => $size[1] ?? 900,
                    ];
                })
                ->values()
                ->all(),
        ];
    }
}
