# PROD.md

Panduan rilis dan operasional **production** untuk monolith Inertia:
**Laravel 12 + Inertia.js + React 19 + TypeScript + Tailwind CSS + PostgreSQL** (single repository).

> Sumber kebenaran aturan produk adalah `AGENT.md`. Bila `docs/` atau `.opencode/skills/` memuat aturan yang lebih spesifik, aturan tersebut yang berlaku. Dokumen ini tidak menambah fitur dan tidak mengubah arsitektur.

## 1. Prinsip

1. **Non-destruktif** — jangan menghapus data production untuk "merapikan" keadaan.
2. **Backup sebelum migrasi** — tanpa backup terverifikasi, deployment tidak dilanjutkan.
3. **Deterministik** — urutan langkah selalu sama; tidak ada perintah yang ditebak.
4. **Kompatibel mundur** — migrasi dirancang expand → migrate → contract agar kode versi lama tetap berjalan selama rilis.
5. **Rahasia tetap rahasia** — `.env`, kredensial database, dan dump tidak masuk repository.

## 2. Baseline Environment Production

`APP_ENV=production` dan `APP_DEBUG=false` **wajib**. Debug mode yang terbuka di production membocorkan stack trace, query, dan konfigurasi.

| Variabel | Nilai production | Catatan |
| --- | --- | --- |
| `APP_ENV` | `production` | Wajib. |
| `APP_DEBUG` | `false` | Wajib. |
| `APP_URL` | `https://<domain-resmi>` | Selalu HTTPS. |
| `APP_KEY` | Hasil `php artisan key:generate` | Simpan di secret manager; jangan diganti tanpa rencana. |
| `DB_CONNECTION` | `pgsql` | PostgreSQL. |
| `DB_HOST` / `DB_PORT` | Host DB / `5432` | Jaringan privat bila memungkinkan. |
| `DB_DATABASE` / `DB_USERNAME` / `DB_PASSWORD` | Kredensial aplikasi | User aplikasi **bukan** superuser PostgreSQL. |
| `SESSION_DRIVER` | `database` atau `redis` | Jangan `file` untuk deployment multi-node. `database` membutuhkan tabel sesi. |
| `SESSION_SECURE_COOKIE` | `true` | Cookie hanya dikirim lewat HTTPS. |
| `SESSION_HTTP_ONLY` | `true` | Cookie tidak dapat dibaca JavaScript. |
| `SESSION_SAME_SITE` | `lax` (atau `strict` bila alur mengizinkan) | Sesuaikan dengan kebutuhan aplikasi. |
| `QUEUE_CONNECTION` | `database` atau `redis` | Sesuai infrastruktur yang tersedia. |
| `CACHE_STORE` | `database` atau `redis` | Hindari `file` untuk cache production multi-node. |
| `LOG_CHANNEL` | `stack` / `daily` | Pantau `storage/logs`. |

**Keamanan PostgreSQL**

- Gunakan user aplikasi dengan hak minimum pada database aplikasi; jangan pakai akun superuser PostgreSQL.
- Aktifkan TLS koneksi database bila server mendukung, batasi akses jaringan ke host aplikasi, dan gunakan password kuat.
- Pisahkan kredensial backup dari kredensial runtime bila memungkinkan.

**Cookie & HTTPS**

- Paksa redirect HTTP → HTTPS di web server, aktifkan HSTS setelah domain dipastikan stabil.
- Konfigurasikan trusted proxies bila aplikasi berada di balik load balancer agar skema HTTPS terdeteksi benar.
- Pastikan domain cookie sesuai domain resmi dan tidak memakai wildcard yang berlebihan.

## 3. Pre-flight Checklist

- [ ] Rilis sudah lolos CI, build frontend, dan review migrasi (tidak ada perintah destruktif).
- [ ] Backup database terbaru dibuat **dan diverifikasi** dapat dibaca.
- [ ] `.env` production terbaru tersimpan aman (di luar repository).
- [ ] Artefak rilis sebelumnya masih tersedia untuk rollback.
- [ ] Kapasitas disk, queue worker, scheduler, dan sertifikat HTTPS dalam keadaan sehat.
- [ ] Jendela rilis disepakati; tim tahu siapa yang memantau dan siapa yang bisa rollback.

## 4. Urutan Deployment Aman

```bash
# 1. Siapkan rilis baru (release directory / symlink)
git fetch --tags
git checkout <tag-rilis>

# 2. Dependency backend & aset frontend
composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction
npm ci
npm run build

# 3. Masuk maintenance mode
php artisan down --secret="<token-rilis>"

# 4. BACKUP DATABASE SEBELUM MIGRASI
export PGPASSWORD="<password-db>"
pg_dump -h "<host>" -p 5432 -U "<user>" -Fc \
  -f "backup-prod-$(date +%Y%m%d-%H%M%S).dump" "<database>"
pg_restore --list "backup-prod-<timestamp>.dump" > /dev/null && echo "Backup OK"

# 5. Migrasi (hanya migrasi additive yang sudah direview)
php artisan migrate --force

# 6. Bersihkan lalu rebuild cache
php artisan optimize:clear
php artisan config:cache
php artisan route:cache
php artisan view:cache

# 7. Penutup
php artisan storage:link   # hanya bila belum ada
php artisan queue:restart
php artisan up
```

Setelah itu: reload PHP-FPM/web server bila diperlukan, lalu jalankan verifikasi pasca-rilis.

**Catatan urutan**

- Build aset dilakukan sebelum maintenance mode agar downtime singkat.
- Cache di-rebuild **setelah** `.env` final dan migrasi selesai, supaya konfigurasi lama tidak tersimpan.
- `route:cache` gagal bila masih ada route closure; perbaiki di kode, jangan mematikan cache.

## 5. Perintah Terlarang di Production

- `php artisan migrate:fresh`
- `php artisan migrate:refresh`
- `php artisan db:wipe`
- `php artisan migrate:reset`
- `TRUNCATE`, `DROP TABLE/DATABASE`, atau `DELETE` massal tanpa backup dan persetujuan.
- `php artisan migrate:rollback` tanpa review + backup (lihat bagian rollback).
- Mengubah migration yang sudah pernah dijalankan di production.
- `npm run dev` atau `APP_DEBUG=true` di server production.

## 6. Verifikasi Pasca-Rilis

- [ ] Login `username` + `password` + *remember me* berhasil; logout mengakhiri sesi.
- [ ] Halaman utama terbuka tanpa error 500; log bersih dari exception baru.
- [ ] **Ticketing** berjalan sebagai model internal biasa: status `Request`, `Progress`, `Hold`, `Done`; riwayat aktivitas tercatat; tidak ada pembatasan role khas modul Project; tidak ada ketergantungan ke API mobile.
- [ ] **User Management** hanya dapat diakses `superuser`; role lain tidak melihat menu dan ditolak saat mengakses langsung.
- [ ] **Performa & Statistik Penilaian** `staff`/`operator` hanya dapat diakses `manager` (area/departemennya) dan `superuser`; `staff`/`operator` ditolak.
- [ ] **Project**: `manager` dapat tambah/edit/hapus/assign ke `staff` & `operator` departemennya; `staff` dapat tambah/edit tanpa hapus dan assign ke `operator` tanpa mengedit item orang lain; `operator` hanya tambah/edit miliknya sendiri tanpa hapus/assign/edit item orang lain.
- [ ] Dashboard muat dalam `100dvh` tanpa scroll ke bawah, sidebar dapat di-hide, tombol membulat (bukan siku).

Skenario rinci ada di `TESTING.md`.

## 7. Operasional Rutin

- **Queue:** jalankan worker di bawah supervisor/systemd; `php artisan queue:restart` setiap rilis.
- **Scheduler:** satu cron `php artisan schedule:run` per menit.
- **Backup:** harian + offsite, retensi sesuai kebijakan, dan **uji restore** berkala.
- **Monitoring:** error log, failed jobs, health endpoint, kapasitas disk/DB, dan sertifikat HTTPS.
- **Update keamanan:** uji di staging sebelum production; baca changelog Laravel/Composer/NPM.

## 8. Redis & Catatan Performa

**Topologi contoh dua VM**

- VM web, `192.168.50.18`: Laravel, PHP-FPM, dan web server.
- VM data, `192.168.50.21`: Docker berisi container PostgreSQL dan Redis.
- Port data dipublish hanya ke IP privat VM data, misalnya PostgreSQL `2121:5432` dan Redis `6379:6379`.
- Firewall VM data hanya mengizinkan port tersebut dari VM web.
- Jangan hanya mengandalkan UFW untuk port Docker. Bind ke IP privat atau atur rantai `DOCKER-USER`.

`.env` di VM web:
```dotenv
DB_HOST=192.168.50.21
DB_PORT=2121
REDIS_HOST=192.168.50.21
REDIS_PORT=6379
```

### 8.1 Redis untuk production

Pertimbangkan Redis bila: ada lebih dari satu node aplikasi, queue mulai ramai, session/cache membebani database, atau laporan mulai lambat.

**Prasyarat**
- Server Redis atau Valkey.
- Ekstensi PHP `redis` (phpredis), atau package `predis/predis` dengan `REDIS_CLIENT=predis`.
- Environment pengembangan saat ini belum memiliki keduanya. Server production harus menyiapkannya.

**Konfigurasi `.env` production**
```dotenv
CACHE_STORE=redis
SESSION_DRIVER=redis
QUEUE_CONNECTION=redis
REDIS_CLIENT=phpredis
REDIS_HOST=127.0.0.1
REDIS_PASSWORD=<password-kuat>
REDIS_PORT=6379
```

**Keamanan**
- Jangan pernah membuka port 6379 ke publik. Bind ke localhost atau IP privat, lalu batasi dengan firewall.
- Gunakan password atau ACL. Bila Redis di host terpisah, gunakan jaringan privat dan TLS bila tersedia.

**Durabilitas**
- Aktifkan AOF atau RDB untuk queue dan session agar job/session tidak hilang saat Redis restart.
- Cache boleh volatile karena bisa dihitung ulang.
- Jika Redis restart tanpa persistence: semua user logout dan job queue bisa hilang.

**Setelah mengubah konfigurasi**
```bash
php artisan config:clear
php artisan config:cache
php artisan queue:restart
```
Uji dengan `redis-cli ping`, lalu cek cache, session, dan satu job queue.

Kode aplikasi tidak perlu diubah. Cache laporan, cache notifikasi, session, dan queue sudah memakai driver Laravel.

### 8.2 Performance backlog [PINNED]

Aktifkan catatan ini bila terjadi: p95 response di atas 1 detik, query lambat di log PostgreSQL, payload Inertia di atas 1 MB, tabel user/log melewati sekitar 10.000 baris, atau laporan tahunan mulai timeout.

- [ ] Server-side cursor pagination untuk tabel user, activity log, dan reports. Filter di URL, scoping role di server, maksimal 50 baris per halaman.
- [ ] Redis untuk cache, session, dan queue.
- [ ] Queue untuk pembuatan Excel/PDF tahunan dan pengiriman notifikasi.
- [ ] Code splitting di `app.tsx` bila bundle membesar.
- [ ] Partisi `activity_logs` dan `work_activities` per bulan/tahun bila data besar.
- [ ] Load test sebelum menambah spesifikasi server.

Ukur query, payload, dan latency lebih dulu. Jangan optimasi tanpa bukti.

## 9. Rollback

**Pemicu:** error 500 massal, halaman utama tidak dapat dimuat, migrasi gagal/data anomaly, atau regresi kritis pada modul.

**Prinsip:** rollback kode jika skema masih kompatibel. Restore database hanya jika data/skema benar-benar rusak, karena restore menghilangkan data yang masuk setelah backup.

```bash
php artisan down

# 1. Arahkan rilis ke artefak sebelumnya (symlink/git checkout tag lama)
composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction
npm ci && npm run build

# 2. Pilihan database:
#    a. Skema kompatibel -> tanpa langkah database.
#    b. Migrasi terakhir reversible & sudah direview:
#       php artisan migrate:rollback --step=1 --force
#    c. Data/skema rusak -> restore backup pre-rilis (menghilangkan data setelah backup):
#       pg_restore -h <host> -U <user> -d <database> --clean --if-exists backup-prod-<timestamp>.dump

php artisan optimize:clear
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan queue:restart
php artisan up
```

Setelah rollback: ulangi smoke test, catat penyebab, dan komunikasikan status ke tim. Jangan menambal production secara manual tanpa catatan.

## 10. Referensi

- `AGENT.md` — konvensi proyek, role, guardrail, dan aturan UI.
- `TESTING.md` — pengujian fungsional & visual sebelum/sesudah perubahan.
