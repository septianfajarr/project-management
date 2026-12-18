# 3. Model Data, Integrasi Trisco, Realtime, dan Antrian

## 3.1 Model dan tabel utama

| Model | Tabel | Fungsi |
|---|---|---|
| `User` | `users` | Akun, role, status, features, profil Trisco, `must_change_password`. |
| `Department` | `departments` | Unit kerja (IT, PPIC, Produksi, ...). |
| `Division` | `divisions` | Sub-unit di dalam department. |
| `Project` | `projects` | Proyek dengan status dan departemen. |
| `Task` | `tasks` | Tugas di dalam proyek, assignee, due date, status. |
| `Ticket` | `tickets` | Tiket dukungan, termasuk payload Trisco. |
| `TicketComment` | `ticket_comments` | Komentar tiket. |
| `TicketQueueCall` | `ticket_queue_calls` | Panggilan antrian (status `called`, `served`, dst). |
| `WorkActivity` | `work_activities` | Riwayat kejadian tiket/task (timeline). |
| `ActivityLog` | `activity_logs` | Log audit aplikasi, diarsipkan bulanan. |
| `Setting` | `settings` | Key-value pengaturan (template pengumuman, voice, dll). |
| `Notification` | `notifications` | Notifikasi database Laravel. |
| `DeletedTriscoTicket` | `deleted_trisco_tickets` | Penanda tiket Trisco yang dihapus lokal agar tidak masuk lagi. |
| `Asset` | `assets` | Inventaris aset IT. |
| `AssetCategory` | `asset_categories` | Master kategori aset. |
| `AssetSubCategory` | `asset_sub_categories` | Master sub kategori aset. |

Tabel infrastruktur Laravel: `sessions`, `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `password_reset_tokens`.

Tabel lama percakapan (`conversations`, `conversation_reads`, `messages`) masih ada di database tetapi fitur chat sudah dihapus dari aplikasi. Jangan dipakai untuk fitur baru tanpa dibangun ulang.

## 3.2 Field penting `tickets`

| Field | Isi |
|---|---|
| `subject`, `description` | Judul dan isi keluhan. |
| `status` | `Request`, `Progress`, `Hold`, `Done`. |
| `priority` | `Low`, `Medium`, `High`. |
| `difficulty` | `Low`, `Medium`, `High`. |
| `category` | Salah satu dari 9 kategori (Troubleshoot Hardware, Software, Jaringan, CCTV, Re Install OS, Application Support, Help Support, Repair Support, Hardware Maintenance). |
| `requester_id` | User pemohon (tiket hasil tarikan biasanya null). |
| `requester_department` | Bagian pemohon dari Trisco (dipisah dari `department_id`). |
| `assignee_id` | Teknisi penanggung jawab. |
| `department_id` | Unit penanganan, yaitu departemen IT/EDP. |
| `external_source`, `external_id`, `external_status`, `external_payload` | Data Trisco. `external_payload` menyimpan record API apa adanya. |
| `activity_log` | Salinan log aktivitas dari Trisco. |
| `csat`, `csat_source` | Skor kepuasan, otomatis dari Trisco (`trisco_auto`). |
| `hold_reason`, `closed_reason`, `done_at`, `first_response_at` | Field layanan. |

## 3.3 Field penting `assets`

`department_id`, `category`, `sub_category`, `plant`, `asset_id` (unik), `asset_no`, `rev_date`, `location`, `pic`, `pic_name`, `mac_address`, `ip_address`, `status`, `printed_at`, `notes`.

Status aset: `Active`, `Non Active`, `Maintenance`, `Retired`.

Master aset: category (`asset_categories.name` unik) dan sub category (`asset_sub_categories.code` unik, `name`, `asset_category_id`). Sub category tidak bisa dihapus jika induknya masih punya sub category.

## 3.4 Integrasi Trisco mobile

### Konfigurasi

Semua di `.env` dan `config/trisco.php`: `TRISCO_API_URL`, `TRISCO_API_USER`, `TRISCO_API_DEPARTMENT`, `TRISCO_API_STATUSES`, `TRISCO_AUTO_SYNC`, timeout, `TRISCO_HOLD_REMINDER_MINUTES`, `TRISCO_API_LOCAL_DEPARTMENT`.

Nilai dev saat dokumen dibuat: status `Request,OnProsess,Hold,Solved`, auto sync aktif.

### Endpoint

```
GET {TRISCO_API_URL}/api/troubleshoot/getTroubleshootIT/{status}/{department}/{user}
GET {TRISCO_API_URL}/api/profile/getProfile/{nik}
```

Profil hanya dipakai untuk data kepegawaian (identitas, jabatan, departemen, kontak, avatar). Endpoint profil tidak berisi informasi tiket yang sedang dikerjakan.

### Status API yang dikenal

| Status Trisco | Status lokal |
|---|---|
| Request | Request |
| OnProsess | Progress |
| Hold | Hold |
| Solved | Done |

`OnProsess` ditulis dengan **dua huruf s**. Nama lain seperti `OnProses` (satu s) mengembalikan 0 baris dari API dan pernah membuat tiket yang sedang dikerjakan tidak tersinkron. `config/trisco.php` juga memetakan variasi lain (`On Proses`, `On Progress`, `Progress`, `Process`, dll.) untuk berjaga-jaga.

### Cara sync bekerja (`App\Services\TriscoTicketSync`)

1. Scheduler menjalankan `tickets:sync-trisco` tiap 5 detik (tanpa tumpang tindih).
2. Semua status yang dikonfigurasi diambil, lalu dideduplikasi per `Activity_Id`. Status yang diproses belakangan menang, sehingga Solved menimpa status lain.
3. Data pendukung dimuat sekali per siklus: tiket Trisco yang ada, user lokal, tiket yang sudah dihapus, dan panggilan antrian aktif.
4. Tiap record di-upsert:
   - Tiket yang ada di `deleted_trisco_tickets` dilewati.
   - Status dipetakan. **Guard**: tiket lokal yang `Progress` karena dipanggil antrian tidak diturunkan kembali ke `Request` selama panggilan aktif dan Trisco belum mengubah status.
   - Payload, deskripsi, CSAT, subject, category, department IT, dan requester department diperbarui.
   - Assignee dipetakan dari PIC EDP/ID EDP ke user lokal.
   - Tiket baru dibuat dengan requester null.
   - Hanya perubahan nyata yang menulis ke database dan membroadcast.
5. `Ticket::saved` membroadcast `TicketChanged` bila ada perubahan; `Ticket::created` juga membroadcast, karena `wasChanged()` kosong untuk insert.

### Zona waktu tanggal Trisco

API Trisco mengirim jam lokal Asia/Jakarta dengan akhiran `Z` (contoh `2026-12-07T08:54:03.000Z` berarti 08:54 WIB). Bukti: jam Issue/Solved mentah terkumpul di 07:00-16:00, yaitu jam kerja lokal.

- `App\Support\TriscoDate` membaca nilai sebagai wall-clock Jakarta lalu menyimpannya sebagai UTC (konvensi Laravel).
- Tampilan memakai zona Asia/Jakarta dan format 24 jam lewat `resources/js/lib/dates.ts`.
- Nilai profil Trisco yang berupa tanggal saja tidak diubah zona waktunya.

### Batasan sync saat ini

- API tidak mengisi field `Site`; lokasi hanya ada di teks `PIC_Issue` untuk sebagian tiket. Aplikasi memecah teks itu (Nama, Bagian, Site, IP, Keluhan) dan memakai `Site` hasil pecahan dengan fallback ke field asli.
- API tidak menyediakan daftar status. Status yang dipakai harus dicocokkan manual dengan label di Trisco mobile.
- Tiket yang berpindah ke status yang tidak dikonfigurasi tidak akan diperbarui sampai statusnya ditambahkan.

### Sync profil user

`users:sync-profiles` berjalan harian 03:00. Hanya user yang punya NIK yang diproses. Data identitas diperbarui, avatar hanya diisi jika belum ada. Field sensitif Trisco (alamat, tanggal lahir, gender, rekening, sekolah) tidak disimpan.

## 3.5 Realtime

### Event

`App\Events\TicketChanged`:

- `ShouldBroadcast`, koneksi `sync` (langsung, tanpa queue worker).
- Channel privat `tickets`.
- Nama event `ticket.changed`.
- Payload `{ id, action }`.

Otorisasi channel di `routes/channels.php`: semua user terautentikasi boleh mendengar `tickets`. Akun kiosk diizinkan mengakses `broadcasting/auth` lewat `RestrictAnnouncementUser`.

Klien Echo dikonfigurasi di `resources/js/app.tsx`:

- Broadcaster Reverb.
- `wsHost` mengikuti hostname halaman, sehingga kiosk di perangkat lain dalam LAN tersambung ke server yang benar.
- Port dari `VITE_REVERB_PORT` (default 8080).

### Halaman yang mendengarkan

| Halaman | Listener | Cadangan |
|---|---|---|
| Dashboard | `useEcho('tickets', '.ticket.changed', refresh)` | Polling 5 menit, fokus, popstate, visibility |
| Ticketing Index | `useTicketRealtime({ only: ['tickets'] })` | Polling 15 detik, fokus, online, visibility |
| Ticket Show | `useTicketRealtime({ only: ['ticket','history','trisco'], ticketId })` | Sama, hanya untuk tiket yang dibuka |
| Queue display | Echo + reload | Polling 10 detik, fokus, online, visibility |

`useTicketRealtime` melakukan debounce 500ms agar sync yang mengubah banyak tiket sekaligus hanya memicu satu reload. Tab yang tersembunyi tidak di-reload sampai terlihat lagi.

Badge `Live` di layar antrian memakai `useConnectionStatus()` dari Echo, jadi menampilkan `Live`, `Connecting`, atau `Reconnecting` sesuai kondisi websocket yang sebenarnya.

## 3.6 Antrian (queue display)

- Tiket aktif dimuat berurutan status Request → Progress → Hold, lalu Done terbaru.
- **Nomor harian**: dimulai dari 1 setiap hari, tanggal Asia/Jakarta, dihitung dari ID tiket yang dibuat pada hari itu.
- **Kode kategori**: H, P, S, J (lihat bagian 2).
- **Now calling**: panggilan terakhir (`ticket_queue_calls.called_at`) tetap tampil sampai tiketnya `Done`.
- **Teknisi**: user aktif role staff/operator di departemen IT. Teknisi berstatus **Working hanya jika punya tiket assigned berstatus `Progress`**; selain itu Free.
- **Pengingat Hold**: audio diputar tiap `TRISCO_HOLD_REMINDER_MINUTES` (default 30 menit).
- **Pengumuman suara**: dibuat oleh `TicketAnnouncementService` (template dari tabel `settings` dan Piper TTS), dimainkan oleh `VoiceAnnouncer`.
- **Animasi**: baris antrian yang dipanggil terbang sebagai ghost ke kartu Now calling, baris lain memakai FLIP, kartu keluar seperti ditarik saat Done. Menghormati `prefers-reduced-motion`.

## 3.7 CSAT dan riwayat

- CSAT ditarik dari Trisco (`calculateCsat`) dan ditandai `trisco_auto`.
- History tiket berasal dari `work_activities` (aktor, assignee, status lama/baru, waktu) dan ditampilkan sebagai timeline di halaman detail.
- `activity:archive` mengarsipkan `activity_logs` lama secara bulanan, tetapi log tidak dihapus.
