# 1. Arsitektur, Teknologi, dan Struktur Folder

## 1.1 Jenis aplikasi

Aplikasi ini adalah **monolith Laravel dengan frontend Inertia + React**. Tidak ada REST API terpisah untuk frontend: setiap halaman adalah response Inertia yang merender komponen React, dan navigasi halaman memakai protokol Inertia (XHR + partial reload). API yang ada hanya milik integrasi Trisco dan endpoint internal kecil seperti `client-error` dan `broadcasting/auth`.

Konsekuensinya:

- Satu deployment (PHP + aset hasil build), tidak ada service frontend terpisah.
- Autentikasi memakai session Laravel, bukan token.
- Realtime memakai Laravel Reverb (WebSocket) di samping HTTP.

## 1.2 Denah sistem

```
                        +-----------------------------------+
                        |   Browser / WebView kiosk         |
                        |   React + Inertia + Echo          |
                        +----------------+------------------+
                                         |
                   HTTP (session)        |        WebSocket (Reverb :8080)
                                         |
              +--------------------------v--------------------------+
              |                 Laravel 12 (:8000)                  |
              |                                                    |
              |  routes/web.php   -> Controller -> Inertia/React   |
              |  Policies + Middleware (fitur, role, kiosk)         |
              |  Events: TicketChanged -> broadcast "tickets"      |
              |                                                    |
              |  App\Services\TriscoTicketSync                     |
              |  App\Services\TriscoProfileSync                    |
              |  App\Services\TicketAnnouncementService (TTS)      |
              +----+------------------+------------------+---------+
                   |                  |                  |
                   v                  v                  v
            +-----------+     +-------------+     +-------------------+
            | PostgreSQL|     | Reverb      |     | Scheduler         |
            |  pm_db    |     | :8080       |     | schedule:work     |
            +-----------+     +-------------+     +---------+---------+
                                                          |
                                    +---------------------+---------------------+
                                    |                     |                     |
                            tickets:sync-trisco   users:sync-profiles   tickets:remind-unclaimed
                               tiap 5 detik          harian 03:00          harian 08:00
                                    |
                                    v
                            +-------------------+
                            | Trisco mobile API |
                            | HTTP JSON         |
                            +-------------------+

  Queue worker (database queue) dipakai untuk job antrian bila ada.
  Piper TTS dipanggil lewat TicketAnnouncementService untuk audio pengumuman.
```

## 1.3 Teknologi dan versi

### Backend (composer.json)

| Paket | Versi | Fungsi |
|---|---|---|
| php | ^8.2 (runtime dev 8.3.30) | Bahasa |
| laravel/framework | ^12.0 (12.77.0) | Framework |
| inertiajs/inertia-laravel | ^3.8 | Adapter Inertia |
| laravel/reverb | ^1.0 | WebSocket server |
| laravel/tinker | ^2.10.1 | Debug CLI |
| phpoffice/phpspreadsheet | ^5.13 | Export Excel (.xlsx) |
| phpunit/phpunit (dev) | ^11.5.3 | Tes |
| laravel/pint (dev) | ^1.13 | Formatter PHP |
| laravel/pail (dev) | ^1.2.2 | Log viewer |
| laravel/sail, collision, mockery, faker (dev) | sesuai composer | Alat pengembangan |

### Frontend (package.json)

| Paket | Versi | Fungsi |
|---|---|---|
| react / react-dom | ^19.3 | UI |
| @inertiajs/react | ^3.11 | Jembatan Inertia |
| @headlessui/react | ^2.2.10 | Dialog, Listbox, Menu |
| @tanstack/react-table | ^8.21.3 | Tabel tiket |
| @laravel/echo-react | ^2.6.3 | Hook Echo (useEcho, useConnectionStatus) |
| laravel-echo / pusher-js | ^2.6 / ^8.6 | Klien WebSocket |
| tailwindcss + @tailwindcss/vite | ^4.0 | Styling utility |
| class-variance-authority, clsx, tailwind-merge | sesuai package | Variasi komponen |
| sonner | ^2.0.8 | Toast |
| vite | ^6.0.11 | Build |
| typescript | ^7.0.2 | Type checking |
| laravel-vite-plugin | ^1.2 | Integrasi Vite |

### Layanan

| Layanan | Keterangan |
|---|---|
| PostgreSQL | Database utama. Di lingkungan dev berjalan di host lain dalam LAN, sehingga setiap query punya latensi jaringan. |
| Reverb | WebSocket untuk realtime, default port 8080. |
| Scheduler | `php artisan schedule:work` atau cron `schedule:run`. |
| Queue worker | Diperlukan bila job antrian dipakai. |
| Piper TTS | Audio pengumuman antrian, dikonfigurasi lewat `config/services.php` dan `.env`. |

## 1.4 Struktur folder

```
project-management/
├─ app/
│  ├─ Console/Commands/        ArchiveActivityLogs, GenerateTicketAnnouncement,
│  │                          RemindUnclaimedTickets, SyncTriscoTickets, SyncUserProfiles
│  ├─ Events/TicketChanged.php
│  ├─ Http/
│  │  ├─ Controllers/         Controller, Dashboard, Ticket, Project, Task, Reports,
│  │  │                       Performance, Profile, Notification, FeatureManagement,
│  │  │                       Setting, Asset, AssetMaster, ClientError
│  │  │  ├─ Auth/             AuthenticatedSession, RegisteredUser, PasswordChange
│  │  │  └─ UserManagement/    UserManagement, RegistrationApproval, AnnouncementSettings
│  │  ├─ Middleware/          EnsureFeatureAccess, EnsureUserIsSuperuser,
│  │  │                       EnsureUserCanViewReports, EnsurePasswordIsChanged,
│  │  │                       RestrictAnnouncementUser, HandleInertiaRequests, LogClientAgent
│  │  └─ Requests/            Form request (auth, user, asset, profile)
│  ├─ Models/                 User, Department, Division, Project, Task, Ticket,
│  │                          TicketComment, TicketQueueCall, WorkActivity, ActivityLog,
│  │                          Setting, Asset, AssetCategory, AssetSubCategory
│  ├─ Notifications/          TicketNotification
│  ├─ Policies/               TicketPolicy, ProjectPolicy, TaskPolicy
│  ├─ Providers/              AppServiceProvider
│  ├─ Services/               TriscoTicketSync, TriscoProfileSync,
│  │                          TicketAnnouncementService, PerformanceService
│  └─ Support/                Features, PasswordPolicy
├─ bootstrap/app.php          Routing, middleware web, channel
├─ config/                    app, auth, broadcasting, cache, database, filesystems,
│                             logging, mail, queue, services, session, trisco
├─ database/
│  ├─ factories/              UserFactory
│  ├─ migrations/             Skema lengkap (lihat bagian 3)
│  └─ seeders/
├─ docs/                      Dokumen ini
├─ public/                    Entry point, aset publik (gambar, suara), hasil build
├─ resources/
│  ├─ css/app.css             Tema Tailwind, token warna, dark mode, keyframes
│  ├─ js/
│  │  ├─ app.tsx              Bootstrap Inertia + Echo
│  │  ├─ components/          Komponen bersama (lihat 2.7)
│  │  ├─ hooks/               useTicketRealtime
│  │  ├─ layouts/             AppLayout (shell), AuthLayout
│  │  ├─ lib/                 styles, dates, labels, text, utils, chartColors, emojis
│  │  ├─ pages/               Halaman Inertia (lihat 2)
│  │  └─ types/
│  └─ views/app.blade.php     Root template (anti-flash dark mode)
├─ routes/
│  ├─ web.php                 Semua route halaman
│  ├─ channels.php            Otorisasi channel broadcast
│  └─ console.php            Jadwal scheduler dan command
├─ storage/                  Log, cache, sesi, file upload, audio TTS
├─ tests/                    PHPUnit feature + unit test
├─ composer.json / composer.lock
├─ package.json / package-lock.json
├─ phpunit.xml
├─ vite.config.js
└─ .env / .env.example
```

## 1.5 Alur satu request

1. Browser mengirim request HTTP dengan cookie sesi.
2. Middleware web berjalan berurutan: `AuthenticateSession`, `EnsurePasswordIsChanged`, `RestrictAnnouncementUser`, `HandleInertiaRequests`, `LogClientAgent`.
3. Middleware route: `auth`, `EnsureFeatureAccess`, dan bila perlu `superuser` atau `reports`.
4. Controller memuat data dari PostgreSQL, lalu memanggil `Inertia::render('Nama/Page', props)`.
5. Inertia mengembalikan JSON (kunjungan Inertia) atau HTML root (pertama kali). Komponen React di `resources/js/pages` dirender sesuai nama halaman.
6. Jika data berubah, `TicketChanged` dibroadcast ke Reverb, dan halaman yang mendengarkan channel `tickets` melakukan reload parsial.

## 1.6 Lingkungan pengembangan vs produksi

| Aspek | Dev (sekarang) | Produksi (disarankan) |
|---|---|---|
| Web server | `php artisan serve` port 8000 | Nginx/Apache + PHP-FPM, HTTPS |
| Aset | Vite dev server atau `npm run build` | `npm run build` di server dengan env produksi |
| Realtime | `php artisan reverb:start` | Reverb via Supervisor |
| Scheduler | `php artisan schedule:work` | Supervisor atau cron `schedule:run` tiap menit |
| Queue | database | Worker via Supervisor |
| Debug | APP_DEBUG true | APP_DEBUG false, `APP_ENV=production` |
| Database | PostgreSQL remote di LAN | PostgreSQL yang sama atau produksi |

## 1.7 Prinsip desain yang dipegang

- **Satu jalur sistem desain**: komponen bersama di `components/ui`, token warna di `app.css`, format tanggal di `lib/dates`, helper teks di `lib/text`.
- **Data Trisco adalah sumber tiket**, tetapi status lokal yang sedang dipanggil antrian tidak boleh ditimpa mundur oleh sync.
- **Realtime dengan cadangan**: Echo adalah jalur utama, polling adalah jaring pengaman.
- **Kiosk dibatasi**: akun announcement hanya bisa ke layar antrian.
- **Default terang**: tema terang dipakai secara default; mode gelap hanya aktif lewat toggle dan disimpan di `localStorage`.
- **Data pribadi tidak ikut serialisasi**, dan kredensial hanya di `.env`.
