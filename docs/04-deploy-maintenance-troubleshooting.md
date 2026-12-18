# 4. Deploy, Maintenance, Troubleshooting, dan QA

## 4.1 Kebutuhan server

| Komponen | Kebutuhan |
|---|---|
| PHP | 8.2 atau lebih (disarankan 8.3) dengan `pdo_pgsql`, `zip`, `gd`, `mbstring`, `xml`, `dom`, `simplexml`, `fileinfo`, `openssl`, `curl` |
| Composer | 2.x |
| Node.js + npm | Untuk `npm ci` dan `npm run build` (disarankan Node 20+) |
| Database | PostgreSQL |
| Web server | Nginx atau Apache + PHP-FPM, HTTPS |
| WebSocket | Port Reverb (default 8080) terbuka, dengan upgrade WebSocket di reverse proxy |
| Storage | Ruang untuk log, bukti tiket, avatar, dan audio TTS |

## 4.2 Variabel `.env`

Jangan menaruh nilainya di dokumen ini. Yang perlu ada:

```
APP_NAME, APP_ENV, APP_KEY, APP_DEBUG, APP_URL
DB_CONNECTION, DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD
SESSION_DRIVER, SESSION_LIFETIME
CACHE_STORE
QUEUE_CONNECTION
BROADCAST_CONNECTION
REVERB_APP_ID, REVERB_APP_KEY, REVERB_APP_SECRET, REVERB_HOST, REVERB_PORT, REVERB_SCHEME
VITE_REVERB_APP_KEY, VITE_REVERB_HOST, VITE_REVERB_PORT, VITE_REVERB_SCHEME
TRISCO_API_URL, TRISCO_API_USER, TRISCO_API_DEPARTMENT, TRISCO_API_STATUSES,
TRISCO_AUTO_SYNC, TRISCO_API_LOCAL_DEPARTMENT, TRISCO_HOLD_REMINDER_MINUTES
PIPER atau konfigurasi TTS sesuai config/services.php
```

Nilai produksi yang direkomendasikan:

- `APP_ENV=production`, `APP_DEBUG=false`, `APP_URL=https://domain-anda`.
- `BROADCAST_CONNECTION=reverb`.
- `TRISCO_API_STATUSES=Request,OnProsess,Hold,Solved`.
- `TRISCO_AUTO_SYNC=true` jika ingin tarik otomatis.
- Cache/session/queue produksi bisa memakai database, Redis, atau file sesuai kebutuhan.

## 4.3 Langkah deploy

```powershell
# 1. Salin file proyek ke server
# 2. Dependency PHP (tanpa paket dev)
composer install --no-dev --optimize-autoloader

# 3. Siapkan .env produksi (jangan commit)
#    lalu
php artisan key:generate

# 4. Migrasi database
php artisan migrate --force

# 5. Aset frontend: WAJIB dengan nilai VITE produksi
npm ci
npm run build

# 6. Cache produksi
php artisan config:cache
php artisan route:cache
php artisan view:cache

# 7. Storage link bila memakai public/storage
php artisan storage:link

# 8. Restart worker setelah deploy
php artisan queue:restart
php artisan reverb:restart
```

Penting: nilai `VITE_*` dibakar ke aset saat `npm run build`. Jika build memakai key Reverb dev, websocket produksi akan gagal walau `.env` server benar.

## 4.4 Layanan yang harus berjalan

Gunakan Supervisor (Linux) atau NSSM/Task Scheduler (Windows) untuk:

```ini
[program:trisco-reverb]
command=php /path/app/artisan reverb:start --host=0.0.0.0 --port=8080
autostart=true
autorestart=true
numprocs=1

[program:trisco-scheduler]
command=php /path/app/artisan schedule:work
autostart=true
autorestart=true
numprocs=1

[program:trisco-queue]
command=php /path/app/artisan queue:work --sleep=3 --tries=3
autostart=true
autorestart=true
numprocs=1
```

Alternatif scheduler di cron: `* * * * * cd /path/app && php artisan schedule:run >> /dev/null 2>&1`.

Cek jadwal dengan `php artisan schedule:list`. Jadwal yang ada:

| Perintah | Jadwal |
|---|---|
| `activity:archive` | Tanggal 1 tiap bulan, 00:05 |
| `tickets:remind-unclaimed` | Harian 08:00 |
| `tickets:sync-trisco` | Tiap 5 detik (jika `TRISCO_AUTO_SYNC=true`) |
| `users:sync-profiles` | Harian 03:00 |

## 4.5 Maintenance rutin

### Harian

- Cek `storage/logs/laravel.log` untuk ERROR/WARNING baru.
- Pastikan Reverb, scheduler, dan queue worker hidup.
- Cek layar antrian: badge koneksi `Live`, panggilan suara berjalan.
- Cek sync tiket: tidak ada lonjakan `failed` di log.

### Mingguan

- Tinjau tiket yang statusnya tidak diperbarui dari Trisco (kemungkinan status API baru).
- Cek kapasitas disk dan ukuran log.
- Verifikasi backup database terakhir bisa dibaca.

### Bulanan

- Jalankan `composer audit` dan rencanakan update dependency di jendela maintenance, lalu ulangi tes.
- Arsip log aktivitas (otomatis tanggal 1) dan verifikasi tidak ada yang hilang.
- Uji restore backup di lingkungan terpisah.
- Rotasi kredensial API Trisco/Reverb bila kebijakan mengharuskan.

### Perintah yang sering dipakai

```powershell
php artisan test                  # semua tes
npm run typecheck                 # tsc --noEmit
npm run build                     # build aset
php artisan schedule:list         # daftar jadwal
php artisan tickets:sync-trisco   # sync manual
php artisan users:sync-profiles   # sync profil manual
php artisan tickets:remind-unclaimed
php artisan activity:archive
php artisan optimize:clear        # bersihkan cache config/route/view
php artisan reverb:restart
php artisan queue:restart
```

## 4.6 Backup dan restore

Backup minimal:

1. **Database**: `pg_dump -Fc -h <host> -U <user> pm_db > pm_db.dump`.
2. **File**: `storage/app` (avatar, bukti tiket, voice pack, audio), `public/storage` bila dipakai symlink.
3. **`.env`** disimpan aman terpisah (berisi kredensial).

Restore:

```powershell
pg_restore -c -h <host> -U <user> -d pm_db pm_db.dump
# lalu kembalikan storage/app dan .env
php artisan optimize:clear
```

Jadwalkan backup harian, simpan beberapa generasi, dan uji restore berkala.

## 4.7 Monitoring dan log

- Health check framework: `GET /up`.
- Log aplikasi: `storage/logs/laravel.log` (bisa dilihat dengan `php artisan pail` di dev).
- Log Reverb dan scheduler: output Supervisor atau file yang Anda tentukan.
- Pantau: error 500, kegagalan sync (`Trisco API request failed`), koneksi WebSocket ditolak, dan waktu respons query.

## 4.8 Troubleshooting

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| Kolom Site kosong | API Trisco tidak mengisi field `Site` | Sudah diperbaiki: aplikasi memecah `PIC_Issue`. Jika teksnya juga tidak memuat Site, memang datanya tidak ada. |
| Teknisi tampil Free padahal sudah ambil tiket | Tiket belum berstatus `Progress` | Pastikan status API `OnProsess` dikenali dan sync berjalan. Cek `Ticket.status` tiketnya. |
| Tiket yang diambil di Trisco tidak muncul | Nama status API tidak dikonfigurasi (mis. dulu `OnProses` vs `OnProsess`) | Cocokkan label status di Trisco mobile dengan `TRISCO_API_STATUSES` dan `status_map`. |
| Sync tidak jalan | Scheduler mati atau lock tumpang tindih | Cek proses `schedule:work`, `php artisan schedule:list`, dan jalankan sync manual. |
| Layar antrian tidak update otomatis | Reverb mati atau koneksi websocket gagal | Pastikan Reverb hidup di port yang benar. Halaman tetap punya polling 10 detik. |
| Badge `Reconnecting` terus | Key/port/host Reverb salah atau reverse proxy tidak meneruskan WebSocket | Cocokkan `VITE_REVERB_*` saat build dengan `.env`, buka port 8080, cek upgrade WS di proxy. |
| `broadcasting/auth` 403 untuk kiosk | Middleware membatasi | `RestrictAnnouncementUser` sudah mengizinkan; cek role akun dan sesi. |
| User announcement tidak bisa login | Status bukan active atau role salah | Aktifkan akun dan pastikan role `announcement`. Fitur queue otomatis. |
| Terkunci setelah reset password | Harus ganti sandi | Ganti di popup `/password/change`. Sesi diperbarui otomatis setelahnya. |
| Export Excel error | Ekstensi PHP kurang | Pastikan `zip`, `gd`, `xml`, `dom` aktif. |
| Halaman aset kosong/403 | Bukan superuser | Hanya superuser. |
| Aplikasi terasa lambat | Database berada di host lain dalam LAN | Kurangi jumlah query, tambah index, atau dekatkan DB ke server aplikasi. |
| Modal edit tiket scroll | Layar pendek / field banyak | Form sudah 3 kolom dan teks diperkecil. Jika masih tidak muat di layar sangat pendek, scroll adalah perilaku yang benar. |

## 4.9 Testing dan QA

### Otomatis

- `php artisan test`: saat dokumen ini dibuat **208 tes lolos, 1126 assertion**. Angka bisa bertambah.
- CI GitHub Actions (`.github/workflows/ci.yml`): PHP 8.3 + Node 22, memasang dependency, **membangun aset sebelum tes** (tes merender root Blade yang butuh Vite manifest), lalu `php artisan test`, `npm run typecheck`, dan `pint --test`.
- Test memakai SQLite in-memory (`phpunit.xml`), broadcast `null`, queue sync, session array, dan `TRISCO_API_URL=http://trisco.test` dengan HTTP fake.
- `npm run typecheck` (tsc) dan `npm run build`.

### Cakupan tes utama

`Auth`, `Ticketing`, `TicketQueue`, `TriscoSync`, `Project`, `Reports`, `Performance`, `Profile`, `UserManagement`, `RegistrationApproval`, `FeatureManagement`, `PasswordChange`, `AssetManagement`, `AssetMaster`, `AnnouncementSettings`, `TicketNotification`, `Dashboard`, `TicketReminder`, `UserProfileSync`, `UserDataPrivacy`, `Setting`.

### QA manual sebelum rilis

1. Login sebagai superuser, manager, staff IT, dan announcement.
2. Dashboard semua role tampil.
3. Buat tiket Trisco palsu / ubah status, cek daftar tiket, detail, dan layar antrian memperbarui tanpa refresh.
4. Panggil tiket dari antrian, cek Now calling, audio, nomor, dan status teknisi.
5. Hold tiket, cek pengingat Hold.
6. Selesaikan tiket, cek kartu Now calling keluar dan antrian bergeser.
7. Data asset: create, detail, edit, delete, filter, search, export Excel.
8. Master asset: category dan sub category CRUD, guard delete.
9. User control: buat user, reset password, login dengan sandi sementara, popup ganti sandi.
10. Cek light dan dark mode, serta lebar 390, 768, 1024, 1280, 1920.

## 4.10 Keamanan

- Autentikasi session, password bcrypt, kebijakan sandi minimal 8 karakter dengan huruf besar kecil dan simbol.
- Reset sandi oleh admin memaksa ganti sandi di login berikutnya dan mencabut remember token.
- Rate limit: login (5 percobaan), registrasi, preview suara, `client-error`.
- Middleware fitur, superuser, reports, dan kiosk.
- Policy tiket/proyek/tugas.
- Data pribadi tidak ikut serialisasi; field sensitif Trisco tidak disimpan.
- Kredensial hanya di `.env`.
- CSRF aktif untuk semua route web, kecuali endpoint diagnostik `client-error`.

Hasil `composer audit` saat dokumen dibuat: **26 advisory pada 7 package** (termasuk severity high di `guzzle` dan `symfony/http-foundation`). Lakukan `composer update` di jendela maintenance lalu jalankan seluruh tes. Jangan update di hari rilis tanpa uji.

## 4.11 Risiko dan batasan yang diketahui

| Risiko | Dampak | Mitigasi |
|---|---|---|
| APK kiosk di Android box + speaker fisik belum diuji | Bisa ada masalah autoplay suara atau WebView | Uji di perangkat nyata sebelum go-live. WebView lama (mis. Chrome 74) belum tentu mendukung semua CSS/JS modern Tailwind 4/React 19. |
| Advisory dependency composer | Risiko keamanan | Update terjadwal + tes. |
| Database remote dalam LAN | Latensi query, halaman terasa lambat | Monitor latency, index, atau pindahkan DB lebih dekat. |
| Nama status API Trisco tidak terdokumentasi | Tiket bisa tidak tersinkron | Minta daftar status resmi dari admin Trisco. |
| Tabel chat lama masih ada | Kebingungan maintenance | Abaikan atau hapus dengan migrasi khusus bila yakin. |
| Tidak ada repository git | Sulit rollback dan audit perubahan | Inisialisasi git atau backup versi file. |
| Reverb/scheduler adalah proses terpisah | Realtime/sync bisa berhenti | Jalankan lewat Supervisor dan monitor. |

## 4.12 Checklist go-live

- [ ] `.env` produksi lengkap, `APP_DEBUG=false`, `APP_ENV=production`.
- [ ] `php artisan key:generate` (jika server baru).
- [ ] `composer install --no-dev`.
- [ ] `php artisan migrate --force` tanpa migrasi pending.
- [ ] `npm ci` dan `npm run build` dengan nilai `VITE_REVERB_*` produksi.
- [ ] `config:cache`, `route:cache`, `view:cache`.
- [ ] Reverb, scheduler, queue worker berjalan dan auto-restart.
- [ ] Reverse proxy meneruskan WebSocket.
- [ ] HTTPS aktif.
- [ ] Backup pertama dibuat.
- [ ] Login semua role diuji.
- [ ] Layar antrian di kiosk diuji (audio + update).
- [ ] `.env` tidak ikut terkirim ke tempat publik.
- [ ] Advisory dependency dicatat untuk update berikutnya.

## 4.13 Pemulihan (recovery)

1. Hentikan worker (`queue:restart`, hentikan scheduler/Reverb sementara).
2. Cek log terakhir untuk penyebab.
3. Restore database/file dari backup bila data rusak.
4. `php artisan optimize:clear`.
5. Jalankan migrasi yang tertunda, lalu tes (`php artisan test`).
6. Nyalakan lagi Reverb, scheduler, queue.
7. Verifikasi login, sync tiket, dan layar antrian.
8. Catat kejadiannya untuk evaluasi.

## 4.14 Kontak dan kepemilikan

Isi bagian ini di server/instalasi Anda: pemilik aplikasi, admin Trisco, kontak jaringan, dan kontak developer. Dokumen ini tidak memuat data pribadi atau kredensial.
